package tests

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/services"
	"github.com/divijg19/Verse/templ"
)

type shareSubmission struct {
	ID        string    `json:"id"`
	LinkID    string    `json:"linkID"`
	GuestName string    `json:"guestName"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"createdAt"`
}

type shareSubmissionsPayloadData struct {
	Submissions []shareSubmission `json:"submissions"`
	Total       int               `json:"total"`
	Unavailable bool              `json:"unavailable"`
	NextBefore  string            `json:"nextBefore"`
}

func shareSubmissionsPayload(t *testing.T, srvURL, poemID string) shareSubmissionsPayloadData {
	t.Helper()
	return shareSubmissionsPage(t, srvURL, poemID, "")
}

func shareSubmissionsPage(t *testing.T, srvURL, poemID, before string) shareSubmissionsPayloadData {
	t.Helper()
	status, body, _ := get(t, srvURL+"/share/work/"+poemID+"/submissions?before="+url.QueryEscape(before), nil)
	if status != http.StatusOK {
		t.Fatalf("GET /share/work/%s/submissions = %d; body: %s", poemID, status, truncate([]byte(body)))
	}
	var data shareSubmissionsPayloadData
	if err := json.Unmarshal([]byte(body), &data); err != nil {
		t.Fatal(err)
	}
	return data
}

func submitPublicSuggestion(t *testing.T, srv *httptest.Server, visitor *http.Client, token, name, content string) {
	t.Helper()
	status, page, _ := guestGet(t, visitor, srv.URL+"/p/"+token)
	if status != http.StatusOK {
		t.Fatalf("public page = %d", status)
	}
	status, body, _ := guestPost(t, visitor, srv.URL+"/p/"+token+"/submit", url.Values{
		"csrf": {csrfFromBody(t, page)}, "name": {name}, "content": {content},
	})
	if status != http.StatusOK {
		t.Fatalf("submit = %d; body: %s", status, truncate([]byte(body)))
	}
}

// TestShareSubmissionsAreScopedToTheSelectedWork proves the overlay's data cannot show another
// work's public suggestion: each work has one sentinel, and each payload contains only its own.
func TestShareSubmissionsAreScopedToTheSelectedWork(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	workA := insertPoem(t, "Work A\n\nBody of A.")
	workB := insertPoem(t, "Work B\n\nBody of B.")
	for _, id := range []string{workA, workB} {
		if err := services.PublishPoem(t.Context(), id); err != nil {
			t.Fatal(err)
		}
	}
	srv := newTestServer(t)
	defer srv.Close()
	tokenA := mintPublicLink(t, srv.URL, workA)
	tokenB := mintPublicLink(t, srv.URL, workB)
	visitor := guestClient(t, srv)

	submitPublicSuggestion(t, srv, visitor, tokenA, "Reader A", "ALPHA SENTINEL")
	submitPublicSuggestion(t, srv, visitor, tokenB, "Reader B", "BETA SENTINEL")

	payloadA := shareSubmissionsPayload(t, srv.URL, workA)
	submissions := payloadA.Submissions
	if payloadA.Unavailable || payloadA.Total != 1 {
		t.Errorf("payload state = %+v, want total 1 and available", payloadA)
	}
	if len(submissions) != 1 {
		t.Fatalf("got %d submissions for work A, want 1: %+v", len(submissions), submissions)
	}
	if submissions[0].Content != "ALPHA SENTINEL" {
		t.Errorf("content = %q, want ALPHA SENTINEL", submissions[0].Content)
	}
	if submissions[0].GuestName != "Reader A" {
		t.Errorf("guest name = %q, want Reader A", submissions[0].GuestName)
	}
	if submissions[0].LinkID == "" {
		t.Error("the submission carries no link attribution")
	}
	if submissions[0].CreatedAt.IsZero() {
		t.Error("the submission carries no timestamp")
	}
	if strings.Contains(submissions[0].Content, "BETA SENTINEL") {
		t.Error("work A's payload leaked work B's suggestion")
	}
	otherPayload := shareSubmissionsPayload(t, srv.URL, workB)
	other := otherPayload.Submissions
	if len(other) != 1 || other[0].Content != "BETA SENTINEL" ||
		strings.Contains(other[0].Content, "ALPHA SENTINEL") {
		t.Errorf("work B's payload = %+v, want only its own suggestion", other)
	}
}

// TestShareSubmissionsOrderEmptyAndRevoked pins the overlay's remaining data contracts: newest
// first, an empty array rather than null, and retained text after the link is revoked.
func TestShareSubmissionsOrderEmptyAndRevoked(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	work := insertPoem(t, "A Work\n\nIts body.")
	if err := services.PublishPoem(t.Context(), work); err != nil {
		t.Fatal(err)
	}
	empty := insertPoem(t, "An Empty Work\n\nIts body.")
	if err := services.PublishPoem(t.Context(), empty); err != nil {
		t.Fatal(err)
	}
	srv := newTestServer(t)
	defer srv.Close()
	visitor := guestClient(t, srv)

	status, body, _ := get(t, srv.URL+"/share/work/"+empty+"/submissions", nil)
	if status != http.StatusOK {
		t.Fatalf("GET empty submissions = %d", status)
	}
	if !strings.Contains(body, `"submissions":[]`) || strings.Contains(body, `"unavailable":true`) {
		t.Errorf("an empty overlay payload is not an available empty array: %s", truncate([]byte(body)))
	}
	status, body, _ = get(t, srv.URL+"/share/work/"+empty, nil)
	if status != http.StatusOK {
		t.Fatalf("GET empty share = %d", status)
	}
	if strings.Contains(body, `"publicSubmissions"`) || strings.Contains(body, `"submissions"`) {
		t.Error("the selected-work payload still carries overlay data")
	}

	token := mintPublicLink(t, srv.URL, work)
	submitPublicSuggestion(t, srv, visitor, token, "Reader", "FIRST")
	submitPublicSuggestion(t, srv, visitor, token, "Reader", "SECOND")

	payload := shareSubmissionsPayload(t, srv.URL, work)
	submissions := payload.Submissions
	if payload.Total != 2 {
		t.Errorf("total = %d, want 2", payload.Total)
	}
	if len(submissions) != 2 || submissions[0].Content != "SECOND" || submissions[1].Content != "FIRST" {
		t.Fatalf("submissions are not newest first: %+v", submissions)
	}

	links, err := services.ListPublicLinks(t.Context(), work)
	if err != nil || len(links) != 1 {
		t.Fatalf("links = %+v, err = %v", links, err)
	}
	if err := services.RevokePublicLink(t.Context(), work, links[0].ID); err != nil {
		t.Fatal(err)
	}
	after := shareSubmissionsPayload(t, srv.URL, work).Submissions
	if len(after) != 2 {
		t.Errorf("revocation removed retained submissions: %+v", after)
	}
}

// TestShareSubmissionsPayloadOnlyCarriesPageData keeps the work body out of the overlay response.
func TestShareSubmissionsPayloadOnlyCarriesPageData(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	id := insertPoem(t, "A Work\n\nA distinctive body sentinel.")
	if err := services.PublishPoem(t.Context(), id); err != nil {
		t.Fatal(err)
	}
	srv := newTestServer(t)
	defer srv.Close()

	status, body, _ := get(t, srv.URL+"/share/work/"+id+"/submissions", nil)
	if status != http.StatusOK {
		t.Fatalf("GET submissions = %d", status)
	}
	var raw map[string]json.RawMessage
	if err := json.Unmarshal([]byte(body), &raw); err != nil {
		t.Fatal(err)
	}
	want := []string{"submissions", "total", "unavailable", "nextBefore"}
	if len(raw) != len(want) {
		t.Errorf("payload has %d keys, want %d: %s", len(raw), len(want), truncate([]byte(body)))
	}
	for _, key := range want {
		if _, ok := raw[key]; !ok {
			t.Errorf("payload is missing %q", key)
		}
	}
	for _, key := range []string{"body", "title", "publicSubmissions", "links"} {
		if _, ok := raw[key]; ok {
			t.Errorf("payload carries unexpected field %q", key)
		}
	}
	if strings.Contains(body, "A distinctive body sentinel.") {
		t.Error("the submissions payload leaked the work body")
	}
}

// TestShareSubmissionsRefusesANonExistentWork mirrors the work endpoint's 404: the overlay must not
// answer a made-up work id with an empty payload that looks like a real one.
func TestShareSubmissionsRefusesANonExistentWork(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	srv := newTestServer(t)
	defer srv.Close()
	status, _, _ := get(t, srv.URL+"/share/work/11111111-2222-3333-4444-555555555555/submissions", nil)
	if status != http.StatusNotFound {
		t.Fatalf("GET /share/work/unknown/submissions = %d, want 404", status)
	}
}

// TestShareSubmissionsReadFailureDegradesHonestly exercises the one branch that closing the pool
// cannot reach: GetPoem would fail first. Renaming only the submissions table leaves the work read
// intact, so the endpoint must answer with an explicit unavailable flag and a logged reason.
func TestShareSubmissionsReadFailureDegradesHonestly(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	id := insertPoem(t, "A Work\n\nIts body.")
	if err := services.PublishPoem(t.Context(), id); err != nil {
		t.Fatal(err)
	}
	srv := newTestServer(t)
	defer srv.Close()
	mintPublicLink(t, srv.URL, id)
	logs := captureLogs(t)

	if _, err := database.Pool.Exec(t.Context(), `ALTER TABLE public_submissions RENAME TO public_submissions_unavailable`); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := database.Pool.Exec(context.Background(), `ALTER TABLE public_submissions_unavailable RENAME TO public_submissions`); err != nil {
			t.Errorf("restore public_submissions: %v", err)
		}
	})

	status, body, _ := get(t, srv.URL+"/share/work/"+id+"/submissions", nil)
	if status != http.StatusOK {
		t.Fatalf("degraded submissions read = %d; body: %s", status, truncate([]byte(body)))
	}
	var data shareSubmissionsPayloadData
	if err := json.Unmarshal([]byte(body), &data); err != nil {
		t.Fatal(err)
	}
	if !data.Unavailable || len(data.Submissions) != 0 || data.Total != 0 {
		t.Errorf("degraded payload = %+v, want unavailable with no submissions", data)
	}
	if !logs.contains("failed to list public submissions") {
		t.Error("the degraded list read was not logged")
	}
	if !logs.contains("failed to count public submissions") {
		t.Error("the degraded count read was not logged")
	}
	status, body, _ = get(t, srv.URL+"/share/work/"+id+"?view=public", nil)
	var work struct {
		PublicLinks []templ.PublicLinkView `json:"publicLinks"`
	}
	if err := json.Unmarshal([]byte(body), &work); err != nil {
		t.Fatal(err)
	}
	if status != http.StatusOK || len(work.PublicLinks) != 1 ||
		!work.PublicLinks[0].Copyable || work.PublicLinks[0].SubmissionCount != nil {
		t.Errorf("count failure should leave the public link usable with unknown count (status %d)", status)
	}
}

func TestShareSubmissionsPagesReachTheFullRecord(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	id := insertPoem(t, "A Work With Feedback\n\nIts body.")
	other := insertPoem(t, "A Different Work\n\nIts body.")
	if err := services.PublishPoem(t.Context(), id); err != nil {
		t.Fatal(err)
	}
	srv := newTestServer(t)
	defer srv.Close()
	mintPublicLink(t, srv.URL, id)
	const count = 205
	// Give every row the same timestamp so page boundaries rely on the UUID tiebreaker.
	if _, err := database.Pool.Exec(t.Context(), `
		INSERT INTO public_submissions (id, link_id, poem_id, guest_name, content, created_at)
		SELECT ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
		       link.id, link.poem_id, 'Reader', n::text, '2026-01-01T00:00:00Z'
		FROM public_links link CROSS JOIN generate_series(1, $2::int) n
		WHERE link.poem_id = $1`, id, count); err != nil {
		t.Fatal(err)
	}

	before := ""
	next := count
	for {
		page := shareSubmissionsPage(t, srv.URL, id, before)
		if page.Unavailable || len(page.Submissions) != min(20, next) || page.Total < count {
			t.Fatalf("unexpected page after %q: %+v", before, page)
		}
		for _, submission := range page.Submissions {
			if submission.Content != fmt.Sprint(next) {
				t.Fatalf("got %q, want %d", submission.Content, next)
			}
			next--
		}
		before = page.NextBefore
		if before == "" {
			break
		}
		if next == 185 {
			compact := strings.ReplaceAll(before, "-", "")
			normalized := shareSubmissionsPage(t, srv.URL, id, compact)
			if len(normalized.Submissions) != 20 || normalized.Submissions[0].Content != "185" {
				t.Fatal("the compact UUID cursor did not select the same page")
			}
			status, _, _ := get(t, srv.URL+"/share/work/"+other+"/submissions?before="+before, nil)
			if status != http.StatusBadRequest {
				t.Fatalf("cursor from a different work returned %d", status)
			}
			if _, err := database.Pool.Exec(t.Context(), `
				INSERT INTO public_submissions (id, link_id, poem_id, guest_name, content)
				SELECT gen_random_uuid(), id, poem_id, 'New reader', 'NEW'
				FROM public_links WHERE poem_id = $1`, id); err != nil {
				t.Fatal(err)
			}
		}
	}
	if next != 0 {
		t.Fatalf("cursor stopped before suggestion %d", next)
	}
	if newest := shareSubmissionsPayload(t, srv.URL, id).Submissions[0].Content; newest != "NEW" {
		t.Fatalf("fresh first page starts with %q, want the new arrival", newest)
	}
}

package tests

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/export"
	"github.com/divijg19/Verse/internal/services"
)

func TestPoemDeleteEndpointSoftDeletes(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	id := insertPoem(t, "A final ember")

	srv := newTestServer(t)
	defer srv.Close()

	status, _, headers := postForm(t, srv.URL+"/poem/delete", url.Values{"id": {id}}, map[string]string{"HX-Request": "true"})
	if status != 200 {
		t.Fatalf("POST /poem/delete status = %d, want 200", status)
	}
	if got := headers.Get("HX-Redirect"); got != "/library" {
		t.Fatalf("HX-Redirect = %q, want /library", got)
	}

	if !poemDeletedByID(t, id) {
		t.Fatalf("poem %s was not soft deleted", id)
	}
}

func TestRecycleRefreshesOnlyForAPublishedWork(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	published := insertPoem(t, "One published work")
	draft := insertPoem(t, "One draft")
	if err := services.PublishPoem(t.Context(), published); err != nil {
		t.Fatal(err)
	}

	writes := make(chan export.Document, 4)
	dispatches := make(chan string, 4)
	store := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodPut:
			var doc export.Document
			if err := json.NewDecoder(r.Body).Decode(&doc); err != nil {
				t.Error(err)
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			writes <- doc
			w.WriteHeader(http.StatusOK)
		case http.MethodPost:
			var dispatch struct {
				Payload struct{ Digest string } `json:"client_payload"`
			}
			if err := json.NewDecoder(r.Body).Decode(&dispatch); err != nil {
				t.Error(err)
			}
			dispatches <- dispatch.Payload.Digest
			// The artifact is already stored, so dispatch failure must not produce a withdrawal warning.
			w.WriteHeader(http.StatusServiceUnavailable)
		default:
			w.WriteHeader(http.StatusMethodNotAllowed)
		}
	}))
	defer store.Close()
	configureRecyclePublishTest(t, store.URL)

	srv := newTestServer(t)
	defer srv.Close()
	recycle := func(id string) {
		t.Helper()
		status, _, headers := postForm(t, srv.URL+"/poem/delete", url.Values{"id": {id}}, map[string]string{"HX-Request": "true"})
		if status != http.StatusOK || headers.Get("HX-Redirect") != "/library" {
			t.Fatalf("recycle = %d, %q; want normal Library redirect", status, headers.Get("HX-Redirect"))
		}
	}
	recycle(draft)
	select {
	case <-writes:
		t.Fatal("recycling a draft wrote a public artifact")
	default:
	}
	recycle(published)
	select {
	case doc := <-writes:
		if doc.Poems == nil || len(doc.Poems) != 0 || doc.Digest == "" {
			t.Fatalf("recycling the last published work should store an empty published set: %+v", doc)
		}
		select {
		case digest := <-dispatches:
			if digest != doc.Digest {
				t.Fatal("dispatch did not request the newly stored artifact")
			}
		case <-time.After(3 * time.Second):
			t.Fatal("no deploy dispatch followed the artifact write")
		}
	default:
		t.Fatal("recycle returned before storing the updated artifact")
	}
	var recycled, draftState bool
	if err := database.Pool.QueryRow(t.Context(), `
		SELECT deleted_at IS NOT NULL, published_at IS NULL FROM poems WHERE id = $1`, published).
		Scan(&recycled, &draftState); err != nil || !recycled || !draftState {
		t.Fatalf("recycled=%t draft=%t err=%v", recycled, draftState, err)
	}
}

func TestRecycleReportsUnconfirmedWithdrawalWhenArtifactWriteFails(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	id := insertPoem(t, "Published until recycled")
	if err := services.PublishPoem(t.Context(), id); err != nil {
		t.Fatal(err)
	}
	store := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPut {
			t.Errorf("unexpected dispatch after failed artifact write: %s", r.Method)
		}
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	defer store.Close()
	configureRecyclePublishTest(t, store.URL)

	srv := newTestServer(t)
	defer srv.Close()
	status, _, headers := postForm(t, srv.URL+"/poem/delete", url.Values{"id": {id}}, map[string]string{"HX-Request": "true"})
	location := headers.Get("HX-Redirect")
	if status != http.StatusOK || location != "/library?recycle=withdrawal-unconfirmed" {
		t.Fatalf("recycle = %d, %q; want a warning on Library", status, location)
	}
	if !poemDeletedByID(t, id) {
		t.Fatal("an artifact write failure rolled back the recycle")
	}
	status, body, _ := get(t, srv.URL+location, nil)
	if status != http.StatusOK || !strings.Contains(body, "the reader copy may still be live") ||
		!strings.Contains(body, "go run ./cmd/verse-publish") {
		t.Fatalf("Library did not explain the failed withdrawal or recovery command (status %d)", status)
	}
}

func configureRecyclePublishTest(t *testing.T, base string) {
	t.Helper()
	t.Setenv("VERSE_CLOUDFLARE_API_BASE", base)
	t.Setenv("VERSE_GITHUB_API_BASE", base)
	t.Setenv("CLOUDFLARE_ACCOUNT_ID", "test-account")
	t.Setenv("CLOUDFLARE_KV_NAMESPACE_ID", "test-namespace")
	t.Setenv("CLOUDFLARE_KV_WRITE_TOKEN", "test-token")
	t.Setenv("GITHUB_REPOSITORY", "test/verse")
	t.Setenv("GITHUB_DISPATCH_TOKEN", "test-token")
}

func TestBothRestoreRoutesRecoverLegacyRecycledWorksAsDrafts(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	srv := newTestServer(t)
	defer srv.Close()
	for _, restoreRoute := range []string{"/poem/undelete", "/poem/restore"} {
		t.Run(restoreRoute, func(t *testing.T) {
			id := insertPoem(t, "Original draft")
			if err := services.UpdatePoem(t.Context(), id, "Edited work"); err != nil {
				t.Fatal(err)
			}
			versions, err := services.ListPoemVersions(t.Context(), id)
			if err != nil || len(versions) != 1 {
				t.Fatalf("expected one retained version: %v, %v", versions, err)
			}
			if err := services.PublishPoem(t.Context(), id); err != nil {
				t.Fatal(err)
			}
			// Model a work recycled before the new recycle path started clearing publication.
			if _, err := database.Pool.Exec(t.Context(), `UPDATE poems SET deleted_at = now() WHERE id = $1`, id); err != nil {
				t.Fatal(err)
			}
			status, _, _ := postForm(t, srv.URL+restoreRoute, url.Values{"id": {id}, "version": {versions[0].ID}}, nil)
			if status != http.StatusOK {
				t.Fatalf("restore = %d", status)
			}
			state, err := services.PublicationState(t.Context(), id)
			if err != nil || state.Published || poemDeletedByID(t, id) {
				t.Fatalf("restore did not recover a live draft: %+v, %v", state, err)
			}
			if err := services.PublishPoem(t.Context(), id); err != nil {
				t.Fatalf("explicit publication after restoring: %v", err)
			}
			// History restore on an already-live work remains an edit, not a withdrawal.
			status, _, _ = postForm(t, srv.URL+"/poem/restore", url.Values{"id": {id}, "version": {versions[0].ID}}, nil)
			state, err = services.PublicationState(t.Context(), id)
			if status != http.StatusOK || err != nil || !state.Published {
				t.Fatalf("restoring a live version changed its publication: status=%d, %+v, %v", status, state, err)
			}
		})
	}
}

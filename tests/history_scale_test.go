package tests

import (
	"fmt"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/services"
)

func TestHistoryPagesAndFullDraft(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)
	ctx := t.Context()
	id := insertPoem(t, "oldest revision")
	for i := range 11 {
		if err := services.UpdatePoem(ctx, id, fmt.Sprintf("entry %d\n%sEND-%d", i, strings.Repeat("界", 600), i)); err != nil {
			t.Fatal(err)
		}
	}
	versions, err := services.ListPoemVersions(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	srv := newTestServer(t)
	path := srv.URL + "/poem/" + id + "/history"
	status, body, _ := get(t, path, nil)
	if status != 200 || strings.Contains(body, "oldest revision") || strings.Contains(body, "END-9") || !strings.Contains(body, "Older drafts") || strings.Count(body, "Read full draft") != 10 {
		t.Fatalf("unexpected first page: %d, %d bytes", status, len(body))
	}
	status, body, _ = get(t, path+"?draft="+versions[0].ID, nil)
	if status != 200 || !strings.Contains(body, "END-9") || strings.Contains(body, "END-8") {
		t.Fatal("expected one expanded body")
	}
	cursor := versions[9].ID
	if err := services.UpdatePoem(ctx, id, "new arrival"); err != nil {
		t.Fatal(err)
	}
	status, body, _ = get(t, path+"?drafts="+cursor, nil)
	if status != 200 || !strings.Contains(body, "oldest revision") || strings.Contains(body, "Older drafts") || strings.Count(body, "Restore this draft") != 1 {
		t.Fatal("page moved after a concurrent edit")
	}
	if status, _, _ := get(t, path+"?drafts=invalid", nil); status != 400 {
		t.Fatalf("malformed cursor: %d", status)
	}
	other := insertPoem(t, "other work")
	if status, body, _ := get(t, srv.URL+"/poem/"+other+"/history?draft="+versions[0].ID, nil); status != 200 || strings.Contains(body, "END-9") {
		t.Fatal("cross-work draft lookup")
	}
}

func TestHistoryFeedbackPages(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)
	ctx := t.Context()
	id := insertPoem(t, "body")
	if err := services.PublishPoem(ctx, id); err != nil {
		t.Fatal(err)
	}
	token, _, _, err := services.GetOrCreatePublicLink(ctx, testLinkKey(), id)
	if err != nil {
		t.Fatal(err)
	}
	link, err := services.ResolvePublicLink(ctx, token)
	if err != nil {
		t.Fatal(err)
	}
	for i := range 11 {
		if _, err := services.CreatePublicSubmission(ctx, link, "reader", fmt.Sprintf("feedback-%02d", i)); err != nil {
			t.Fatal(err)
		}
		privateToken, _, _, err := services.CreatePrivateLink(ctx, testLinkKey(), id)
		if err != nil {
			t.Fatal(err)
		}
		session, err := services.ResolvePrivateLink(ctx, privateToken)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := services.GetOrCreateGuestDraft(ctx, session, services.PrimaryBranch, "body"); err != nil {
			t.Fatal(err)
		}
		if _, _, err := services.SubmitGuestDraft(ctx, session, services.PrimaryBranch, "", fmt.Sprintf("suggestion-%02d", i), "guest", ""); err != nil {
			t.Fatal(err)
		}
	}
	proposals, err := services.ListWorkProposals(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	submissions, err := services.ListPublicSubmissions(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	path := newTestServer(t).URL + "/poem/" + id + "/history"
	status, body, _ := get(t, path, nil)
	if status != 200 || strings.Contains(body, "feedback-00") || strings.Contains(body, "suggestion-00") || !strings.Contains(body, "Older submissions") || !strings.Contains(body, "Older suggestions") {
		t.Fatal("unbounded feedback page")
	}
	status, body, _ = get(t, path+"?proposals="+proposals[9].ID+"&submissions="+submissions[9].ID, nil)
	if status != 200 || !strings.Contains(body, "feedback-00") || !strings.Contains(body, "suggestion-00") || strings.Contains(body, "Older submissions") || strings.Contains(body, "Older suggestions") {
		t.Fatal("feedback cursor skipped the oldest entries")
	}
}

func TestConcurrentGuestReceipts(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)
	ctx := t.Context()
	id := insertPoem(t, "shared")
	token, _, _, err := services.CreatePrivateLink(ctx, testLinkKey(), id)
	if err != nil {
		t.Fatal(err)
	}
	session, err := services.ResolvePrivateLink(ctx, token)
	if err != nil {
		t.Fatal(err)
	}
	const clients = 12
	done := make(chan error, clients)
	for i := range clients {
		go func() {
			body := fmt.Sprintf("save %d", i)
			draft, _, err := services.SaveGuestDraft(ctx, session, services.PrimaryBranch, body, "guest")
			if err == nil && draft.Content != body {
				err = fmt.Errorf("receipt for %s returned %s", body, draft.Content)
			}
			done <- err
		}()
	}
	for range clients {
		if err := <-done; err != nil {
			t.Error(err)
		}
	}
}

// Always check concurrent reads. Opt in to the larger fixture for timings.
func TestLibraryLoad(t *testing.T) {
	works, calls := 200, 10
	if os.Getenv("VERSE_LOAD_TEST") == "1" {
		works, calls = 10000, 100
	}
	connectTestDB(t)
	truncatePoems(t)
	ctx := t.Context()
	_, err := database.Pool.Exec(ctx, `INSERT INTO poems (id,content,created_at)
	SELECT gen_random_uuid(),repeat('September cloud ',64)||i,now()-i*interval '1 second'
	FROM generate_series(1,$1::int)i`, works)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = database.Pool.Exec(ctx, "ANALYZE poems"); err != nil {
		t.Fatal(err)
	}
	for _, clients := range []int{1, 5, 10} {
		before := database.Pool.Stat()
		start := time.Now()
		times := make([]time.Duration, calls)
		done := make(chan error, clients)
		for client := range clients {
			go func() {
				for i := client; i < calls; i += clients {
					at := time.Now()
					var err error
					var got, want int
					op := (client + i/clients) % 5
					if op == 0 {
						rows, readErr := services.SearchPoems(ctx, "absent", 100, 0)
						got, err = len(rows), readErr
					} else {
						offset := 0
						if op == 1 {
							offset = works * 9 / 10
						}
						rows, readErr := services.ListPoems(ctx, 100, offset)
						got, want, err = len(rows), min(100, works-offset), readErr
					}
					if err == nil && got != want {
						err = fmt.Errorf("library returned %d rows, want %d", got, want)
					}
					if err != nil {
						done <- err
						return
					}
					times[i] = time.Since(at)
				}
				done <- nil
			}()
		}
		for range clients {
			if err := <-done; err != nil {
				t.Error(err)
			}
		}
		after := database.Pool.Stat()
		slices.Sort(times)
		t.Logf("clients=%d ops/s=%.1f p50=%v p95=%v pool=%d empty acquisitions=%d cumulative acquire=%v canceled=%d", clients, float64(calls)/time.Since(start).Seconds(), times[calls/2-1], times[(95*calls+99)/100-1], after.MaxConns(), after.EmptyAcquireCount()-before.EmptyAcquireCount(), after.AcquireDuration()-before.AcquireDuration(), after.CanceledAcquireCount()-before.CanceledAcquireCount())
	}
}

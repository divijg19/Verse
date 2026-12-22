//go:build versepreview

package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/divijg19/Verse/internal/export"
	"github.com/divijg19/Verse/internal/publish"
)

func TestPreviewPublication(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	if err := os.WriteFile(path, []byte(`{"format":"verse-export","version":2,"poems":[]}`), 0600); err != nil {
		t.Fatal(err)
	}
	preview := Preview(path)
	for _, page := range []string{"/", "/editor", "/library", "/share", "/recycle", "/caelum"} {
		w := httptest.NewRecorder()
		preview.ServeHTTP(w, httptest.NewRequestWithContext(t.Context(), http.MethodGet, page, nil))
		if w.Code != 200 || !strings.Contains(w.Body.String(), "<html") {
			t.Fatalf("%s returned %d", page, w.Code)
		}
		if w.Header().Get("Cache-Control") != "no-store" || w.Header().Get("X-Frame-Options") != "DENY" {
			t.Fatalf("missing preview privacy headers for %s", page)
		}
	}
	foreign := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/poem", strings.NewReader("content=example"))
	foreign.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	foreign.Header.Set("Sec-Fetch-Site", "cross-site")
	response := httptest.NewRecorder()
	preview.ServeHTTP(response, foreign)
	if response.Code != http.StatusForbidden {
		t.Fatalf("cross-site preview submission returned %d", response.Code)
	}
	post := func(route string, values url.Values) string {
		t.Helper()
		req := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/poem"+route, strings.NewReader(values.Encode()))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		w := httptest.NewRecorder()
		preview.ServeHTTP(w, req)
		if w.Code != 200 {
			t.Fatalf("%s: %d %s", route, w.Code, w.Body.String())
		}
		return w.Header().Get("HX-Redirect")
	}
	check := func(want string) {
		t.Helper()
		works, _, err := publish.LoadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		if want == "" && len(works) == 0 {
			return
		}
		if len(works) != 1 || works[0].Content != want {
			t.Fatalf("unexpected public works: %v", works)
		}
	}
	id := strings.TrimPrefix(post("", url.Values{"content": {"One\nFirst"}}), "/editor/")
	check("")
	form := url.Values{"id": {id}, "publish": {"1"}}
	post("/publish", form)
	check("One\nFirst")
	form.Set("content", "Two\nNext")
	post("/update", form)
	check("Two\nNext")
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var doc export.Document
	if err = json.Unmarshal(data, &doc); err != nil {
		t.Fatal(err)
	}
	form.Set("version", doc.Poems[0].Versions[0].ID)
	post("/restore", form)
	check("")
	post("/publish", form)
	check("One\nFirst")
	post("/delete", form)
	check("")
	post("/undelete", form)
	check("")
}

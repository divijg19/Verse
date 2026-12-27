//go:build versepreview

package handlers

import (
	"encoding/json/v2"
	"net/http"
	"os"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/divijg19/Verse/internal/export"
	"github.com/divijg19/Verse/internal/models"
	"github.com/divijg19/Verse/internal/presenters"
	"github.com/divijg19/Verse/internal/services"
	views "github.com/divijg19/Verse/templ"
	"github.com/google/uuid"
)

// Preview uses the normal authoring views. Only the disposable copy is writable;
// the publisher reads the same file atomically across author server rebuilds.
func Preview(path string) http.Handler {
	var mu sync.Mutex
	mux := http.NewServeMux()
	mux.HandleFunc("GET /prompt", PromptHandler)
	mux.HandleFunc("GET /caelum", CaelumHandler)
	mux.HandleFunc("GET /editor", EditorHandler)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		data, err := os.ReadFile(path) // #nosec G304 -- private session path supplied only by the runner.
		var doc export.Document
		if err != nil || json.Unmarshal(data, &doc) != nil {
			http.Error(w, "Cannot read sample collection", 500)
			return
		}
		if r.Method == http.MethodPost {
			if r.URL.Path == "/logout" {
				http.Redirect(w, r, "/", http.StatusSeeOther)
				return
			}
			r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
			next, ok := changeSample(&doc, r)
			if !ok {
				http.Error(w, "Unavailable in sample mode. Use --db for the full authoring service.", 400)
				return
			}
			doc.Digest = export.PublishedDigest(doc.Poems)
			body, err := json.Marshal(doc)
			if err != nil || os.WriteFile(path+".new", body, 0600) != nil || os.Rename(path+".new", path) != nil {
				http.Error(w, "Cannot save sample", 500)
				return
			}
			if next != "" {
				w.Header().Set("HX-Redirect", next)
			} else {
				writeHTML(w, []byte("Saved for this session."))
			}
			return
		}
		if r.Method != http.MethodGet {
			http.NotFound(w, r)
			return
		}
		ctx := r.Context()
		q := r.URL.Query().Get("q")
		var poems []models.Poem
		var dates []time.Time
		var options []views.ShareWorkOption
		var trash views.PoemTrash
		for _, p := range doc.Poems {
			poem := models.Poem{ID: p.ID, Content: p.Content, CreatedAt: p.CreatedAt, PublishedAt: p.PublishedAt}
			v := toPoemView(poem)
			v.PublishedAt = p.PublishedAt
			v.Published = p.PublishedAt != nil
			if r.URL.Path == "/poem/"+p.ID+"/history" {
				history := views.PoemHistory{PoemID: p.ID, Title: v.Title, Current: p.Content, DeletedAt: p.DeletedAt}
				for _, old := range p.Versions {
					history.Versions = append(history.Versions, views.PoemVersionView{ID: old.ID, PoemID: p.ID, Content: old.Content, Title: presenters.DisplayTitle(old.Content), RecordedAt: old.RecordedAt})
				}
				renderSurface(w, r, "library", views.PoemHistoryScreen(ctx, history))
				return
			}
			if p.DeletedAt != nil {
				trash.Poems = append(trash.Poems, views.TrashEntry{ID: p.ID, Title: v.Title, Snippet: v.Snippet})
				continue
			}
			switch r.URL.Path {
			case "/poem/" + p.ID:
				renderSurface(w, r, "library", views.PoemViewScreen(ctx, v))
				return
			case "/editor/" + p.ID:
				renderSurface(w, r, "editor", views.EditorWithPoem(ctx, p.ID, p.Content))
				return
			case "/share/work/" + p.ID:
				address, date := "", ""
				if v.Published {
					address = "http://localhost:4000/w/" + p.ID
					date = p.PublishedAt.Format(time.DateOnly)
				}
				writeJSONNoStore(w, map[string]any{"title": presenters.DisplayTitle(p.Content), "body": presenters.BodyWithoutTitle(p.Content), "address": address, "published": date, "isPublished": v.Published, "publicAddressConfigured": true, "links": []string{}, "publicLinks": []string{}})
				return
			}
			if (r.URL.Path == "/library" || r.URL.Path == "/poems") && !strings.Contains(strings.ToLower(p.Content), strings.ToLower(q)) {
				continue
			}
			poems = append(poems, poem)
			dates = append(dates, p.CreatedAt)
			options = append(options, views.ShareWorkOption{ID: p.ID, Title: v.Title, Published: v.Published})
		}
		switch r.URL.Path {
		case "/", "/dashboard":
			month := parseDashboardMonth(r.URL.Query().Get("month"))
			days := buildHeatmapDays(month, dates)
			if isHeatmapRequest(r) {
				if err := views.Heatmap(month, days).Render(ctx, w); err != nil {
					fail500(w, r, "render heatmap", err)
				}
				return
			}
			var last *views.LastPoemSummary
			if len(poems) > 0 {
				last, err = lastPoemSummary(poems[0])
				if err != nil {
					fail500(w, r, "render latest work", err)
					return
				}
			}
			renderSurface(w, r, "dashboard", views.Dashboard(len(poems), services.StreakFromDays(dates, time.Now().UTC()), last, month, days))
		case "/library":
			renderSurface(w, r, "library", views.Library(q, groupPoems(poems), false))
		case "/poems":
			if err := views.LibraryResults(q, groupPoems(poems)).Render(ctx, w); err != nil {
				fail500(w, r, "render library", err)
			}
		case "/recycle":
			trash.Total = len(trash.Poems)
			renderSurface(w, r, "library", views.PoemTrashScreen(ctx, trash))
		case "/share":
			renderSurface(w, r, "share", views.Share(options, true))
		case "/export":
			w.Header().Set("Content-Disposition", `attachment; filename="samples.json"`)
			writeJSONNoStore(w, doc)
		default:
			http.NotFound(w, r)
		}
	})
	protected := http.NewCrossOriginProtection().Handler(mux)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		protected.ServeHTTP(w, r)
	})
}

func changeSample(doc *export.Document, r *http.Request) (string, bool) {
	now := time.Now().UTC()
	content, err := validateContent(r.PostFormValue("content"))
	if r.URL.Path == "/poem" && err == nil {
		id := uuid.NewString()
		doc.Poems = append([]export.Poem{{ID: id, Content: content, CreatedAt: now}}, doc.Poems...)
		return "/editor/" + id, true
	}
	for i := range doc.Poems {
		p := &doc.Poems[i]
		if p.ID != r.PostFormValue("id") {
			continue
		}
		switch r.URL.Path {
		case "/poem/publish":
			if p.DeletedAt != nil {
				return "", false
			}
			if r.PostFormValue("publish") != "0" && r.PostFormValue("publish") != "1" {
				return "", false
			}
			p.PublishedAt = nil
			if r.PostFormValue("publish") == "1" {
				p.PublishedAt = &now
			}
		case "/poem/delete":
			p.DeletedAt = &now
			p.PublishedAt = nil
			return "/library", true
		case "/poem/undelete":
			p.DeletedAt = nil
			p.PublishedAt = nil
		case "/poem/update", "/poem/restore":
			if r.URL.Path == "/poem/restore" {
				version := r.PostFormValue("version")
				index := slices.IndexFunc(p.Versions, func(old export.Version) bool { return old.ID == version })
				if index < 0 {
					return "", false
				}
				content, err = p.Versions[index].Content, nil
			}
			if err != nil {
				return "", false
			}
			if content != p.Content {
				p.Versions = append([]export.Version{{ID: uuid.NewString(), Content: p.Content, RecordedAt: now}}, p.Versions...)
				p.Content = content
			}
			if r.URL.Path == "/poem/update" {
				return "", true
			}
			p.DeletedAt = nil
			p.PublishedAt = nil
		default:
			return "", false
		}
		return "/poem/" + p.ID, true
	}
	return "", false
}

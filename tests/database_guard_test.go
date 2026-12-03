package tests

import (
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/export"
	"github.com/divijg19/Verse/internal/services"
)

// publishedAtWrite matches a single-line assignment of the publication instant. The INSERT spelling
// matters: creating an already-published work is publication by another path.
var publishedAtWrite = regexp.MustCompile(`(?i)(\bSET\s+"?published_at"?\s*=|INSERT\s+INTO\s+(?:public\.)?poems\s*\([^)]*\bpublished_at\b)`)

// publishedAtWriteAnywhere spans statements whose column list or SET clause is split over lines, and
// catches a trigger-side assignment. The line-based guard above is the fast, located check; this one
// exists because a multi-line query would otherwise be invisible to it.
var publishedAtWriteAnywhere = regexp.MustCompile(`(?is)(\bUPDATE\s+(?:public\.)?poems\s+SET\b[^;]*?\b"?published_at"?\s*=|\bINSERT\s+INTO\s+(?:public\.)?poems\s*\([^)]*\bpublished_at\b[^)]*\)|\bNEW\."?published_at"?\s*:=)`)

func TestPublishedAtWriteAnywhereSpellings(t *testing.T) {
	for _, statement := range []string{
		"UPDATE poems SET\npublished_at = now()",
		`UPDATE public.poems SET
"published_at" = now()`,
		"INSERT INTO poems (\npublished_at, content) VALUES (now(), 'x')",
		`INSERT INTO public.poems ("published_at", content) VALUES (now(), 'x')`,
		"NEW.published_at := now()",
	} {
		if !publishedAtWriteAnywhere.MatchString(statement) {
			t.Errorf("publication write escaped the guard: %s", statement)
		}
	}
}

// publicationWriters names the only files allowed to write the column. The seed is a local operator
// tool behind RequireLocalDSN, not a path the serving process can reach.
var publicationWriters = map[string]int{
	"internal/services/publication.go": 5,
	"internal/seed/seed.go":            1,
}

// TestOnlyPublicationGoWritesPublishedAt pins the boundary that replaces a dedicated writer role.
// The serving grant is table-level, so Postgres cannot distinguish an edit from a publication; the
// rule lives in code and this guard fails on any new writer.
func TestOnlyPublicationGoWritesPublishedAt(t *testing.T) {
	matches, lines, files, err := grepSourceLinesCounted("published_at")
	if err != nil {
		t.Fatalf("walk the source tree: %v", err)
	}
	if lines == 0 || files < 20 {
		t.Fatalf("the walk examined %d lines in %d files; so little that a negative result would prove nothing", lines, files)
	}
	counts := make(map[string]int)
	for _, match := range matches {
		if !publishedAtWrite.MatchString(match.line) {
			continue
		}
		if _, allowed := publicationWriters[match.file]; !allowed {
			t.Errorf("%s:%d writes published_at:\n  %s\n"+
				"  Publication is a deliberate act. Put the write in internal/services/publication.go\n"+
				"  and have the review record the decision against R24; do not widen the serving grant.",
				match.file, match.lineNo, strings.TrimSpace(match.line))
		}
		counts[match.file]++
	}
	for file, want := range publicationWriters {
		if counts[file] != want {
			t.Errorf("%s has %d publication writes, want %d", file, counts[file], want)
		}
	}
	t.Logf("walked %d lines across %d files; found publication writes in %v", lines, files, counts)
}

// TestNoMultiLinePublicationWrites closes the line-based guard's blind spot: an INSERT column list
// or UPDATE clause split over lines, or a trigger assigning NEW.published_at, is still a write.
func TestNoMultiLinePublicationWrites(t *testing.T) {
	_, thisFile, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot determine the calling file's path")
	}
	root := filepath.Join(filepath.Dir(thisFile), "..")
	self, _ := filepath.Abs(thisFile)
	scanned := 0
	err := filepath.Walk(root, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if info.IsDir() {
			switch info.Name() {
			case ".git", "node_modules", ".opencode", "vendor", "static", "dist":
				return filepath.SkipDir
			}
			return nil
		}
		if abs, err := filepath.Abs(path); err == nil && abs == self {
			return nil
		}
		ext := filepath.Ext(path)
		if (ext != ".go" && ext != ".sql") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		body, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		scanned++
		var code []string
		for _, line := range strings.Split(string(body), "\n") {
			trimmed := strings.TrimSpace(line)
			if strings.HasPrefix(trimmed, "//") || strings.HasPrefix(trimmed, "--") {
				continue
			}
			code = append(code, line)
		}
		if !publishedAtWriteAnywhere.MatchString(strings.Join(code, "\n")) {
			return nil
		}
		rel, _ := filepath.Rel(root, path)
		if _, allowed := publicationWriters[rel]; !allowed {
			t.Errorf("%s contains a multi-line publication write outside the allowed files", rel)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("walk the source tree: %v", err)
	}
	if scanned < 20 {
		t.Fatalf("scanned only %d files; a negative result would prove nothing", scanned)
	}
}

// TestEveryQueryPathFailsCleanlyWithoutAPool is the test for database.Require.
//
// The nil pool is reachable in a process that is running rather than merely misconfigured: /health is
// registered before Connect has finished, and the pool-footprint test replaces the global to count
// acquisitions. Every query path therefore has to survive a nil Pool. Dereferencing it panics, and a
// panic in a health handler takes the process down, which is the opposite of what a not-yet-ready
// check should do.
//
// One function per exported query path, because the guard is a line written eighteen times and this
// is what holds those eighteen in place. If a new query path is added without one, this fails only
// if it is listed here -- so the list is the specification, and a new path that panics will be found
// by the panic itself rather than by this test.
func TestEveryQueryPathFailsCleanlyWithoutAPool(t *testing.T) {
	previous := database.Pool
	database.Pool = nil
	t.Cleanup(func() { database.Pool = previous })

	if err := database.Require(); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("Require() = %v, want ErrNotInitialized", err)
	}
	if err := database.Ping(t.Context()); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("Ping() = %v, want ErrNotInitialized", err)
	}
	if err := database.RequireSchema(t.Context()); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("RequireSchema() = %v, want ErrNotInitialized", err)
	}

	if _, err := services.ListPoems(t.Context(), 10, 0); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("ListPoems() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.SearchPoems(t.Context(), "anything", 10, 0); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("SearchPoems() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.GetPoem(t.Context(), "id"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("GetPoem() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.GetPoemIncludingDeleted(t.Context(), "id"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("GetPoemIncludingDeleted() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.CreatePoem(t.Context(), "text"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("CreatePoem() = %v, want ErrNotInitialized", err)
	}
	if err := services.UpdatePoem(t.Context(), "id", "text"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("UpdatePoem() = %v, want ErrNotInitialized", err)
	}
	if err := services.SoftDeletePoem(t.Context(), "id"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("SoftDeletePoem() = %v, want ErrNotInitialized", err)
	}
	if err := services.RestorePoem(t.Context(), "id"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("RestorePoem() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.ListDeletedPoems(t.Context(), 10, 0); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("ListDeletedPoems() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.ListPoemVersions(t.Context(), "id"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("ListPoemVersions() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.GetPoemVersion(t.Context(), "id", "vid"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("GetPoemVersion() = %v, want ErrNotInitialized", err)
	}
	if err := services.RestorePoemVersion(t.Context(), "id", "vid"); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("RestorePoemVersion() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.CountDeletedPoems(t.Context()); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("CountDeletedPoems() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.DashboardSummary(t.Context()); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("DashboardSummary() = %v, want ErrNotInitialized", err)
	}
	if _, err := services.ActivityDays(t.Context(), time.Now()); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("ActivityDays() = %v, want ErrNotInitialized", err)
	}
	if _, err := export.Build(t.Context(), export.Options{IncludeDeleted: true}); !errors.Is(err, database.ErrNotInitialized) {
		t.Errorf("export.Build() = %v, want ErrNotInitialized", err)
	}
}

package tests

import (
	"errors"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/export"
	"github.com/divijg19/Verse/internal/services"
)

// publishedAtWrite matches a statement that assigns the publication instant. The INSERT spelling
// matters: creating an already-published work is publication by another path.
var publishedAtWrite = regexp.MustCompile(`(?i)(SET\s+published_at\s*=|INSERT\s+INTO\s+poems\s*\([^)]*\bpublished_at\b)`)

// publicationWriters names the only files allowed to write the column. The seed is a local operator
// tool behind RequireLocalDSN, not a path the serving process can reach.
var publicationWriters = map[string]int{
	"internal/services/publication.go": 2,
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
	if lines == 0 {
		t.Fatal("the walk examined no lines; a negative result would prove nothing")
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

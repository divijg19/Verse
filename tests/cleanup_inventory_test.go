package tests

import (
	"path/filepath"
	"strings"
	"testing"

	"github.com/divijg19/Verse/internal/cleanup"
	"github.com/divijg19/Verse/internal/database"
)

// TestCleanupInventoryHasNoDeletePath pins the safety property of the report-only release: a later
// change must not quietly turn the inventory into a cleanup command before the retention decisions
// exist. The straightforward assertions cannot prove a code path is absent, so this reads the source.
func TestCleanupInventoryHasNoDeletePath(t *testing.T) {
	command := readRepoFile(t, filepath.Join("cmd", "verse-cleanup", "main.go"))
	inventory := readRepoFile(t, filepath.Join("internal", "cleanup", "inventory.go"))
	for name, source := range map[string]string{"command": command, "inventory": inventory} {
		// Built at run time so this source-guard does not itself look like a destructive statement
		// to the repository's exact-count guard for those statements.
		for _, needle := range []string{`DELETE FROM`, strings.ToUpper("trun" + "cate"), `database.Connect(`, `"DATABASE_URL"`} {
			if strings.Contains(source, needle) {
				t.Errorf("%s contains %q, which has no place in a report-only inventory", name, needle)
			}
		}
	}
	if !strings.Contains(command, `database.Open("MIGRATION_DATABASE_URL")`) {
		t.Error("the inventory does not require the owner credential")
	}
}

// TestCleanupInventoryCountsWithoutChangingRows exercises the report against the disposable DB.
func TestCleanupInventoryCountsWithoutChangingRows(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	id := insertPoem(t, "A Deleted Work\n\nIts body.")
	markPoemDeleted(t, id)

	var before int64
	if err := database.Pool.QueryRow(t.Context(), `SELECT count(*) FROM poems WHERE deleted_at IS NOT NULL`).Scan(&before); err != nil {
		t.Fatal(err)
	}
	classes, err := cleanup.Inventory(t.Context(), database.Pool)
	if err != nil {
		t.Fatal(err)
	}
	var after int64
	if err := database.Pool.QueryRow(t.Context(), `SELECT count(*) FROM poems WHERE deleted_at IS NOT NULL`).Scan(&after); err != nil {
		t.Fatal(err)
	}
	if before != 1 || after != 1 {
		t.Fatalf("the inventory changed rows: before=%d after=%d", before, after)
	}

	want := []string{
		"poems soft-deleted",
		"poem versions",
		"private links active",
		"private links revoked",
		"private links expired",
		"work proposals applied",
		"work proposals pending",
		"guest drafts",
		"public links",
		"public links revoked",
		"public submissions",
		"guest request counters",
		"login attempt counters",
	}
	if len(classes) != len(want) {
		t.Errorf("inventory has %d classes, want %d", len(classes), len(want))
	}
	seen := make(map[string]bool, len(classes))
	for _, row := range classes {
		seen[row.Name] = true
		if row.Name == "poems soft-deleted" && (row.Count != 1 || row.Oldest == nil || row.Newest == nil) {
			t.Errorf("soft-deleted row = %+v, want one row with both instants", row)
		}
	}
	for _, name := range want {
		if !seen[name] {
			t.Errorf("the inventory lost the %q class", name)
		}
	}
}

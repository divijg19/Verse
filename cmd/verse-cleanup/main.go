// Command verse-cleanup reports the retained rows an owner-credential cleanup would have to consider.
//
// It is a one-shot operator tool, not a server command and not a migration. It opens
// MIGRATION_DATABASE_URL and refuses to run when only DATABASE_URL is set: the serving role has no
// DELETE grant on any work or history table, so a report produced under it would be misleading.
//
// There is no -apply flag and no delete path. Which classes may ever be removed, the grace window
// and its anchor, how dependent rows are treated, and what audit record survives are author
// decisions that have not been made. This command supplies the measurements those decisions need.
package main

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/divijg19/Verse/internal/cleanup"
	"github.com/divijg19/Verse/internal/database"
)

const inventoryBudget = 30 * time.Second

func main() {
	if err := run(); err != nil {
		log.Fatalf("verse cleanup: %v", err)
	}
}

func run() error {
	pool, err := database.Open("MIGRATION_DATABASE_URL")
	if err != nil {
		return fmt.Errorf("cleanup inventory needs the owner credential: %w", err)
	}
	defer pool.Close()

	// Host only, never the DSN: the credential may be a production owner.
	database.LogDatabaseLocation("MIGRATION_DATABASE_URL")

	ctx, cancel := context.WithTimeout(context.Background(), inventoryBudget)
	defer cancel()
	classes, err := cleanup.Inventory(ctx, pool)
	if err != nil {
		return err
	}

	fmt.Println("owner credential inventory; report only, no rows were deleted")
	fmt.Println("class\tcount\toldest\tnewest")
	for _, row := range classes {
		fmt.Printf("%s\t%d\t%s\t%s\n", row.Name, row.Count, instant(row.Oldest), instant(row.Newest))
	}
	return nil
}

func instant(value *time.Time) string {
	if value == nil {
		return "-"
	}
	return value.UTC().Format(time.RFC3339)
}

package tests

import (
	"net/http"
	"net/url"
	"testing"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/testsupport"
	"github.com/jackc/pgx/v5/pgxpool"
)

// TestThePublishRouteUsesTheDistinctWriterPool makes the pool choice observable by giving the writer
// its own schema. The usual test setup aliases both globals to the same owner connection, which is
// why a router regression to database.Pool passes every other test.
func TestThePublishRouteUsesTheDistinctWriterPool(t *testing.T) {
	connectTestDB(t)
	truncatePoems(t)

	const writerSchema = "verse_t_publication_writer"
	dsn := requireTestDSN(t)
	writerDSN, err := testsupport.EnsurePackageSchema(t.Context(), dsn, writerSchema)
	if err != nil {
		t.Fatal(err)
	}
	admin, err := pgxpool.New(t.Context(), dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(admin.Close)

	// A minimal poems table is enough: the publish route reads only these four columns and writes
	// only published_at. The real schema and grants are asserted by the least-privilege CI job.
	if _, err := admin.Exec(t.Context(), `CREATE TABLE IF NOT EXISTS `+writerSchema+`.poems (
		id uuid PRIMARY KEY, content text, deleted_at timestamptz, published_at timestamptz
	)`); err != nil {
		t.Fatal(err)
	}

	t.Setenv("PUBLICATION_DATABASE_URL", writerDSN)
	if err := database.ConnectPublication(); err != nil {
		t.Fatal(err)
	}

	id := insertPoem(t, "A Routed Work\n\nIts body.")
	if _, err := admin.Exec(t.Context(),
		`INSERT INTO `+writerSchema+`.poems (id, content) VALUES ($1, $2)`, id, "writer copy"); err != nil {
		t.Fatal(err)
	}

	srv := newTestServer(t)
	defer srv.Close()
	status, body, _ := postForm(t, srv.URL+"/poem/publish", url.Values{
		"id": {id}, "publish": {"1"},
	}, nil)
	if status != http.StatusOK {
		t.Fatalf("POST /poem/publish = %d; body: %s", status, truncate([]byte(body)))
	}

	var writerPublished, servingPublished bool
	if err := admin.QueryRow(t.Context(),
		`SELECT published_at IS NOT NULL FROM `+writerSchema+`.poems WHERE id = $1`, id).Scan(&writerPublished); err != nil {
		t.Fatal(err)
	}
	if err := database.Pool.QueryRow(t.Context(),
		`SELECT published_at IS NOT NULL FROM poems WHERE id = $1`, id).Scan(&servingPublished); err != nil {
		t.Fatal(err)
	}
	if !writerPublished {
		t.Error("writer schema was not updated; the route did not use the publication pool")
	}
	if servingPublished {
		t.Error("serving schema was updated; the route used the global pool")
	}
}

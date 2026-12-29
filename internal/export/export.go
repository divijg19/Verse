// Package export produces a complete, lossless copy of the work outside the database.
//
// The database is the only copy of the author's writing, so extraction is a correctness property.
// An export is byte-identical to the source: text is stored verbatim, with no trimming, newline
// translation or truncation. Anything that altered a poem on the way out would make the
// export a lossy summary of the thing it claims to preserve.
package export

import (
	"context"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/models"
)

// Format is the version tag written into every export.
//
// A consumer that does not recognize the version can refuse rather than silently misreading a
// future layout. It is an integer rather than a date so that a reader can compare it with an
// ordinary less-than.
const Format = "verse-export"

// FormatVersion is the current layout version.
//
// It was 1 until v0.5.0, when the publication instant was added to the work record. Version 1 files
// are still readable: the publication instant is simply absent from them, and a reader that wants it
// has to know that a work in a version 1 file was published by some other means.
const FormatVersion = 2

// Document is the whole export.
//
// Field order here is the field order in the file, which is deliberate: a human reading a backup
// should not have to hunt through it.
type Document struct {
	Format     string    `json:"format"`
	Version    int       `json:"version"`
	ExportedAt time.Time `json:"exported_at"`
	Digest     string    `json:"digest"`
	Poems      []Poem    `json:"poems"`
}

// Poem is one work, with its retained history.
//
// Versions are included rather than left behind, because after v0.4.4 they are the only record of
// superseded drafts. An export that carried current content alone would be a partial backup of the
// work, and would silently drop the thing v0.4.4 was written to preserve.
type Poem struct {
	ID        string     `json:"id"`
	Content   string     `json:"content"`
	CreatedAt time.Time  `json:"created_at"`
	DeletedAt *time.Time `json:"deleted_at"`
	Versions  []Version  `json:"versions"`

	// PublishedAt is when the work was published, or nil when it is a draft.
	//
	// This was missing until v0.5.0, and it made the export lossy in the one respect that
	// mattered: the file could not say which works were public, so a consumer of the export could
	// not rebuild the public site from it. The instant was in the database the whole time; the
	// export simply did not carry it.
	PublishedAt *time.Time `json:"published_at"`
}

// Version is one retained revision.
type Version struct {
	ID         string    `json:"id"`
	Content    string    `json:"content"`
	RecordedAt time.Time `json:"recorded_at"`
}

// Writer serializes a Document.
type Writer interface {
	Write(Document) ([]byte, error)
	ContentType() string
	FileExtension() string
}

// ByName resolves a format name, and reports whether it is known.
func ByName(name string) (Writer, bool) {
	switch name {
	case "json", "":
		return JSON{}, true
	case "md", "markdown":
		return Markdown{}, true
	default:
		return nil, false
	}
}

// JSON writes the canonical, lossless format.
type JSON struct{}

// Write encodes the document.
//
// Preserve literal HTML, escaped JS separators, two-space indentation and null nil slices.
//
// Every instant is rendered in UTC, and the reason is specific to migration 006. Before it,
// created_at was a zone-less timestamp, which pgx decodes as UTC, so the file always carried a "Z".
// A timestamptz is decoded into Go's *local* zone instead -- the Postgres session's zone is not
// consulted, and SET TIME ZONE on the connection does not change it -- so on a host that is not UTC
// the same work would come back as "2024-03-11T05:00:00+05:30". Same instant, different bytes.
//
// For a backup that is a real hazard: two exports of one library taken on two machines would differ,
// and a diff between them would be full of timestamps that have not actually changed. Normalising
// here rather than in Build keeps the guarantee with the format, so it holds for a Document assembled
// anywhere rather than only for the one Build happens to produce. The Markdown writer already called
// .UTC() at every site, and this is the same rule applied to the writer that had not.
func (JSON) Write(d Document) ([]byte, error) {
	normalised := d.normalisedToUTC()

	return json.Marshal(normalised, jsontext.WithIndent("  "), jsontext.EscapeForJS(true), json.FormatNilSliceAsNull(true))
}

// normalisedToUTC returns a copy of the document with every timestamp expressed in UTC.
//
// A copy rather than an in-place fix, because the caller may still want the document it passed in and
// mutating an argument is a poor default. Shallow on the slices: the poem and version values are
// copied by value on the way through, so the caller's backing arrays are not written to.
func (d Document) normalisedToUTC() Document {
	out := d
	out.ExportedAt = d.ExportedAt.UTC()

	out.Poems = make([]Poem, len(d.Poems))
	for i, p := range d.Poems {
		p.CreatedAt = p.CreatedAt.UTC()
		if p.DeletedAt != nil {
			utc := p.DeletedAt.UTC()
			p.DeletedAt = &utc
		}
		if len(p.Versions) > 0 {
			// Built into a fresh slice and only then assigned. Assigning the new slice first and then
			// ranging over p.Versions would range over the zeroed replacement rather than the source,
			// silently discarding every version's content -- which is the one thing an export exists
			// to preserve. The range reads p.Versions, the original, throughout.
			versions := make([]Version, len(p.Versions))
			for j, v := range p.Versions {
				v.RecordedAt = v.RecordedAt.UTC()
				versions[j] = v
			}
			p.Versions = versions
		}
		out.Poems[i] = p
	}
	return out
}

func (JSON) ContentType() string   { return "application/json" }
func (JSON) FileExtension() string { return "json" }

// Markdown writes a human-readable rendering, for reading rather than restoring.
//
// Explicitly not lossless and not intended to be: it cannot represent the difference between a poem
// and a deleted one, nor the retained history, without becoming something other than prose. JSON is
// the archival format; this is for a person who wants to read their own work in a text editor.
type Markdown struct{}

// Write renders the document as Markdown.
func (Markdown) Write(d Document) ([]byte, error) {
	var out []byte
	appendLine := func(format string, args ...any) {
		out = append(out, []byte(fmt.Sprintf(format, args...))...)
		out = append(out, '\n')
	}

	appendLine("# Verse export")
	appendLine("")
	appendLine("Exported %s.", d.ExportedAt.UTC().Format("2006-01-02 15:04 UTC"))
	appendLine("")
	appendLine("%d work(s), %d retained revision(s).", len(d.Poems), countVersions(d))
	appendLine("")

	for _, p := range d.Poems {
		appendLine("---")
		appendLine("")
		title := firstLine(p.Content)
		if title == "" {
			title = "Untitled"
		}
		appendLine("## %s", title)
		appendLine("")
		appendLine("*Written %s. id `%s`.*",
			p.CreatedAt.UTC().Format("2006-01-02 15:04 UTC"), p.ID)
		if p.DeletedAt != nil {
			appendLine("")
			appendLine("**Deleted %s.**", p.DeletedAt.UTC().Format("2006-01-02 15:04 UTC"))
		}
		appendLine("")
		// The content is emitted verbatim between fences. A poem containing a fence would break
		// the block, so the fence is lengthened until it cannot appear in the content.
		appendLine("%s", fenceFor(p.Content))
		out = append(out, p.Content...)
		out = append(out, '\n')
		appendLine("%s", fenceFor(p.Content))
		appendLine("")

		if len(p.Versions) > 0 {
			appendLine("### Retained revisions")
			appendLine("")
			for _, v := range p.Versions {
				appendLine("#### %s", v.RecordedAt.UTC().Format("2006-01-02 15:04 UTC"))
				appendLine("")
				appendLine("%s", fenceFor(v.Content))
				out = append(out, v.Content...)
				out = append(out, '\n')
				appendLine("%s", fenceFor(v.Content))
				appendLine("")
			}
		}
	}

	return out, nil
}

func (Markdown) ContentType() string   { return "text/markdown; charset=utf-8" }
func (Markdown) FileExtension() string { return "md" }

// fenceFor returns a code fence long enough that it cannot occur inside content.
func fenceFor(content string) string {
	longest := 0
	current := 0
	for _, r := range content {
		if r == '`' {
			current++
			if current > longest {
				longest = current
			}
			continue
		}
		current = 0
	}
	n := 3
	if longest >= n {
		n = longest + 1
	}
	return repeat("`", n)
}

func repeat(s string, n int) string {
	out := make([]byte, 0, n*len(s))
	for i := 0; i < n; i++ {
		out = append(out, s...)
	}
	return string(out)
}

func firstLine(content string) string {
	for i, r := range content {
		if r == '\n' {
			return content[:i]
		}
	}
	return content
}

func countVersions(d Document) int {
	n := 0
	for _, p := range d.Poems {
		n += len(p.Versions)
	}
	return n
}

// Options control what an export contains.
type Options struct {
	// IncludeDeleted includes soft-deleted works.
	//
	// They are excluded by default because a routine export should be the current body of work;
	// -include-deleted exists for the archival case, and is documented as the lossless one.
	IncludeDeleted bool

	// PublishedOnly restricts the export to works that are published and live, and to the current
	// text of those works.
	//
	// This is a different artifact from the archival export rather than a flag on it. It holds only
	// what a reader can see, so it can be handed to a build system or uploaded to a store without
	// a second thought about what it leaks. A work that is published and then soft-deleted is
	// excluded: the publisher's own filter excludes it, and an export that included it would be
	// publishing a work the site does not.
	//
	// The retained revisions are excluded too, and that is the part that is easy to get wrong. A
	// revision is a superseded draft: it is the text a work used to say, and a reader has never
	// seen it. Carrying them would make the published export hold more than the published set, and
	// the published set is the whole claim this mode makes -- the artifact crosses a trust
	// boundary into a build environment, so anything in it is in the hands of that environment.
	//
	// The archival export is the one that keeps them. Losing superseded text is what an archive
	// must never do; the published export is not an archive.
	PublishedOnly bool
}

// The original read error takes precedence; after Commit the transaction is already closed.
func discardRollback(error) {}

// Build assembles a Document from the database.
func Build(ctx context.Context, opts Options) (Document, error) {
	doc := Document{
		Format:     Format,
		Version:    FormatVersion,
		ExportedAt: time.Now().UTC(),
		Poems:      []Poem{},
	}

	if err := database.Require(); err != nil {
		return doc, err
	}
	// Both scans must see the same edit, including its displaced revision.
	// Published-only exports have a single scan and need no extra round trips.
	queryRows := database.Pool.Query
	var tx pgx.Tx
	if !opts.PublishedOnly {
		var err error
		tx, err = database.Pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
		if err != nil {
			return doc, fmt.Errorf("open export snapshot: %w", err)
		}
		defer func() { discardRollback(tx.Rollback(ctx)) }()
		queryRows = tx.Query
	}

	// The published filter lives in the query, not in a Go loop: it keeps drafts' text out of memory
	// and keeps one spelling of models.PublishedFilter, which source-level tests can see.
	//
	// The published filter is models.PublishedFilter rather than a second literal, for the reason
	// that constant exists: this predicate is the boundary of the author/viewer split.
	query := `
        SELECT ` + models.ExportPoemColumns + `
        FROM poems`

	switch {
	case opts.PublishedOnly:
		query += ` WHERE ` + models.PublishedFilter
	case !opts.IncludeDeleted:
		query += ` WHERE deleted_at IS NULL`
	}

	query += ` ORDER BY created_at, id`

	rows, err := queryRows(ctx, query)
	if err != nil {
		return doc, fmt.Errorf("read poems: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var p Poem
		if err := rows.Scan(&p.ID, &p.Content, &p.CreatedAt, &p.DeletedAt, &p.PublishedAt); err != nil {
			return doc, fmt.Errorf("read poem: %w", err)
		}
		doc.Poems = append(doc.Poems, p)
	}
	if err := rows.Err(); err != nil {
		return doc, fmt.Errorf("read poems: %w", err)
	}

	// Versions are read in one scan of poem_versions and grouped below. A join would re-read every
	// poem body for no benefit.
	if opts.PublishedOnly {
		// The published export carries no history; see PublishedOnly for why.
		for i := range doc.Poems {
			doc.Poems[i].Versions = []Version{}
		}
	} else {
		versionQuery := `
        SELECT pv.poem_id, pv.id, pv.content, pv.recorded_at
        FROM poem_versions pv`
		if !opts.IncludeDeleted {
			versionQuery += ` JOIN poems p ON p.id=pv.poem_id WHERE p.deleted_at IS NULL`
		}
		versionRows, err := queryRows(ctx, versionQuery+` ORDER BY pv.poem_id, pv.seq`)
		if err != nil {
			return doc, fmt.Errorf("read retained revisions: %w", err)
		}
		defer versionRows.Close()

		byPoem := make(map[string]*Poem, len(doc.Poems))
		for i := range doc.Poems {
			poem := &doc.Poems[i]
			poem.Versions = []Version{}
			byPoem[poem.ID] = poem
		}
		for versionRows.Next() {
			var poemID string
			var v Version
			if err := versionRows.Scan(&poemID, &v.ID, &v.Content, &v.RecordedAt); err != nil {
				return doc, fmt.Errorf("read retained revision: %w", err)
			}
			poem := byPoem[poemID]
			if poem == nil {
				return doc, fmt.Errorf("revision outside export snapshot: %s", poemID)
			}
			poem.Versions = append(poem.Versions, v)
		}
		if err := versionRows.Err(); err != nil {
			return doc, fmt.Errorf("read retained revisions: %w", err)
		}

		if err := tx.Commit(ctx); err != nil {
			return doc, fmt.Errorf("finish export snapshot: %w", err)
		}
	}

	// The digest covers the published set whichever way this export was filtered, so that a
	// consumer can compare a full export with a public one and get the same answer about whether
	// anything a reader can see has changed.
	doc.Digest = PublishedDigest(doc.Poems)

	return doc, nil
}

package templ

import (
	"cmp"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/divijg19/Verse/internal/presenters"
)

// PublicWork is one published work as the public site sees it.
//
// It is deliberately its own type rather than models.Poem. The public build is a different surface
// with a different contract: it carries only what a reader may see, and it has no field for a draft,
// a soft-delete instant, or revision history. A build cannot accidentally render a private column it
// was never handed.
type PublicWork struct {
	// ID is the stable identifier from the database.
	ID string

	// Path is the public route, always rooted and never ending in a slash.
	Path string

	// Title is the first non-blank line of the work, or "Untitled" when the work has no such line.
	Title string

	// Content is the work verbatim. It is escaped by templ at render time and is never interpreted
	// as HTML or Markdown.
	Content string

	// Excerpt is a plain-text, bounded summary for the search index and feed.
	Excerpt string

	// PublishedAt is when the author published the work. It is never zero for a published work.
	PublishedAt time.Time
}

// DisplayDate returns the human-readable publication date.
func (w PublicWork) DisplayDate() string {
	return w.PublishedAt.UTC().Format("January 2, 2006")
}

// ISODate returns the machine-readable publication date for a datetime attribute.
func (w PublicWork) ISODate() string {
	return w.PublishedAt.UTC().Format("2006-01-02")
}

// SharePath opens the studio with this work selected.
func (w PublicWork) SharePath() string {
	return "/share?work=" + url.QueryEscape(w.ID)
}

// Body returns the work without its title line.
//
// The title is the work's first non-blank line, so a page that shows the title as a heading and the
// work as a body has to take that line out of the body once. The body drops that line, and the title
// and the body together are still the work verbatim.
//
// The derivation lives in the presenters package, which is where the title comes from in the first
// place. Two implementations of "the body without the title" would be two places for them to
// disagree, and a disagreement here is a work whose first line is shown twice.
func (w PublicWork) Body() string {
	return presenters.BodyWithoutTitle(w.Content)
}

// PublicLink is a configured portfolio switcher destination.
type PublicLink struct {
	// Label is the text on the menu entry.
	Label string

	// URL is where the entry goes. It is always absolute, and always http or https.
	URL string
}

// PublicPage names one of the reader's screens.
//
// The page is passed to the layout rather than inferred, because the layout's job is to place the
// navigation pill that flanks it, and which pill that is follows from the page.
type PublicPage string

const (
	// PublicPageHome is the front screen: the site's line and the most recent work.
	PublicPageHome PublicPage = "home"

	// PublicPageArchive is the complete index.
	PublicPageArchive PublicPage = "archive"

	// PublicPageWork is a single published work.
	PublicPageWork PublicPage = "work"

	// PublicPageShare lets readers share a published work.
	PublicPageShare PublicPage = "share"

	// PublicPageMissing is the page served for an address that does not exist.
	PublicPageMissing PublicPage = "missing"
)

// PublicRail is one navigation pill beside the content.
//
// The reader has two screens -- home and the archive -- so each carries one pill pointing at the
// other. A work and the not-found page carry a single onward pill as well. The pill's arrow points
// the way its destination lies: left for the page behind, right for the page ahead.
//
// The side is not a field, because the renderer already knows it -- it asks for the left rail or
// the right rail, and a rail that knew its own side would be a second place for that to be true.
type PublicRail struct {
	// Label is the text on the pill.
	Label string

	// Path is where the pill goes.
	Path string
}

// publicRails returns the two pills that flank a page.
//
// The two reader screens point at each other. Work and not-found pages carry a single onward pill.
func publicRails(page PublicPage) (left *PublicRail, right *PublicRail) {
	switch page {
	case PublicPageHome:
		return nil, &PublicRail{Label: "Archive", Path: "/archive"}
	case PublicPageArchive:
		return &PublicRail{Label: "Home", Path: "/"}, nil
	case PublicPageWork:
		return nil, &PublicRail{Label: "Archive", Path: "/archive"}
	case PublicPageShare:
		return &PublicRail{Label: "Archive", Path: "/archive"}, nil
	case PublicPageMissing:
		return nil, &PublicRail{Label: "Home", Path: "/"}
	default:
		return nil, nil
	}
}

// PublicSite is the complete input to the public renderer.
//
// It contains no build timestamp. Output is therefore a pure function of the published set, the
// configuration in this struct, and the static asset bytes -- which is what makes two builds from the
// same input byte-identical.
type PublicSite struct {
	Title       string
	Description string
	Tagline     string
	BaseURL     string
	BasePath    string
	AssetPath   string
	ScriptPath  string
	Works       []PublicWork

	// Digest identifies the published set this site was built from.
	//
	// It is in the page because the deployed site is then the record of what was last deployed:
	// a build can fetch the live index, read the digest out of it, and learn whether anything a
	// reader can see has changed without keeping a list of its own.
	Digest string

	// Links are the destinations shown in the brand pill's menu.
	Links []PublicLink
}

// Address returns the canonical URL of an application-relative path.
func (s PublicSite) Address(path string) string {
	parsed, err := url.Parse(s.BaseURL)
	if err != nil || parsed.Scheme == "" || parsed.Host == "" {
		return s.Path(path)
	}
	parsed.Path = s.Path(path)
	parsed.RawQuery = ""
	parsed.Fragment = ""
	return parsed.String()
}

// Path mounts an application-relative path without changing its artifact location.
//
// The mount root itself has no trailing slash: the reader's home is /verse, not /verse/. A
// directory-backed artifact serves it, but the public URL is the slashless form.
func (s PublicSite) Path(path string) string {
	if path == "/" {
		if s.BasePath == "" {
			return "/"
		}
		return s.BasePath
	}
	return s.BasePath + path
}

func (s PublicSite) IsCurrentLink(link PublicLink) bool {
	return strings.TrimRight(link.URL, "/") == strings.TrimRight(s.BaseURL, "/")
}

// PublishedOrder compares two works by the order a reader met them in.
//
// It returns a negative number when a comes first, so it is what slices.SortFunc wants.
//
// Newest first, with the identifier as the tiebreak. The tiebreak is not decoration:
// published_at can tie -- every row written by one transaction carries the same instant -- and an
// order that is not total produces different output for the same input between two builds, which
// defeats the byte-identical output this project relies on.
//
// It is one function because it is one rule, and it was written out three times: once in the
// publisher's database path, once in its file path, and once here. The first two were held together
// by a test that compares the two paths byte for byte. This third copy was not covered by anything,
// and it decides which works the front page shows -- so a change to the rule in one place could have
// reordered the front page while every test still passed.
//
// The publisher's paths use it to order the works they produce, and the front page uses it to find
// the most recent three.
func PublishedOrder(a, b PublicWork) int {
	if !a.PublishedAt.Equal(b.PublishedAt) {
		if a.PublishedAt.After(b.PublishedAt) {
			return -1
		}
		return 1
	}
	return cmp.Compare(b.ID, a.ID)
}

// RecentWorks returns the most recently published works, up to a limit.
//
// The works are chosen by publication date rather than taken from the front of the slice, so the
// answer does not depend on the caller having sorted the set first. The publisher does sort it, and
// it sorts it by PublishedOrder, which is the same rule.
//
// The input slice is not modified.
func (s PublicSite) RecentWorks(limit int) []PublicWork {
	if limit <= 0 || len(s.Works) == 0 {
		return nil
	}

	ordered := make([]PublicWork, len(s.Works))
	copy(ordered, s.Works)

	slices.SortFunc(ordered, PublishedOrder)

	if len(ordered) < limit {
		return ordered
	}
	return ordered[:limit]
}

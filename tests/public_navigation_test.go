package tests

import (
	"strings"
	"testing"
	"time"

	page "github.com/a-h/templ"
	views "github.com/divijg19/Verse/templ"
)

// TestAuthorNavigationButtonsArePills locks in the shape of the authoring navigation.
//
// The buttons were a column of a rounded rectangle, which reads as a panel. They are now pills:
// one row, the chevron and the label side by side, with a full radius. The assertions are on the
// properties rather than on the class name, because the class name is not what makes a pill.
func TestAuthorNavigationButtonsArePills(t *testing.T) {
	body := renderComponent(t, views.Layout("editor", views.Editor(renderContext())))

	assertContainsAll(t, body,
		`border-radius: 999px;`,
		`flex-direction: row;`,
		`gap: 0.45rem;`,
		`min-height: 2.5rem;`,
		`padding: 0.4rem 1rem;`,
		`transform: translateY(-1px);`,
		`box-shadow: 0 0 0 2px rgb(168 85 247);`,
	)
}

// TestAuthorNavigationArrowsPointTheRightWay is the regression for the arrows.
//
// The chevron is a square with two of its borders drawn, so its corner points south-east and
// turning it costs a rotation. The base was -45 degrees, which points east, so the top button
// pointed at the right-hand rail; and the right button was set to -135 degrees, which points north,
// so it pointed at the top. The two were the wrong way round.
//
// The rotations below are the measured ones: -135 is north, -45 is east, 45 is south, 135 is west.
func TestAuthorNavigationArrowsPointTheRightWay(t *testing.T) {
	body := renderComponent(t, views.Layout("editor", views.Editor(renderContext())))

	assertContainsAll(t, body,
		`.verse-nav-icon {`,
		`transform: rotate(-135deg);`,
		`#nav-left .verse-nav-icon {`,
		`transform: rotate(135deg);`,
		`#nav-right .verse-nav-icon {`,
		`transform: rotate(-45deg);`,
		`#nav-bottom .verse-nav-icon {`,
		`transform: rotate(45deg);`,
	)

	// The base rotation is the top button's, so the top slot must not override it. An override
	// there would mean the arrow and the slot disagree.
	if strings.Contains(body, `#nav-top .verse-nav-icon`) {
		t.Fatalf("the top slot overrides the base rotation; the two must agree")
	}
}

// TestAuthorSignOutHasItsOwnSlotAndAQuietStyle locks in the sign-out's treatment.
//
// The session lasts eight hours and this is the only control that ends it, so it stays. What
// changed is that it has a grid slot of its own instead of an auto-placed position, and that it is
// a ghost pill -- no fill, muted ink -- rather than a button that competes with the navigation.
func TestAuthorSignOutHasItsOwnSlotAndAQuietStyle(t *testing.T) {
	body := renderComponent(t, views.Layout("editor", views.Editor(renderContext())))

	assertContainsAll(t, body,
		`id="nav-signout"`,
		`class="verse-signout-form"`,
		`class="verse-signout-button">Sign out</button>`,
		`grid-area: signout;`,
		`.verse-signout-button {`,
		`border-radius: 999px;`,
		`background: transparent;`,
		`color: rgb(115 115 115);`,
		`letter-spacing: 0.18em;`,
	)

	// The grid has to name the slot, or the area is declared and never filled.
	assertContainsAll(t, body,
		`". nav-top signout"`,
		`"nav-left screen nav-right"`,
		`". nav-bottom ."`,
	)
}

// TestAuthorMobileNavigationIsStyled guards the mobile sheet.
//
// The desktop rails are a grid, and the grid does not fit a phone, so below 1024px the navigation
// moves into a sheet behind a pill toggle. The styles for that sheet were removed at the same time
// as the masthead they used to sit under, which left the toggle unstyled and the sheet invisible.
func TestAuthorMobileNavigationIsStyled(t *testing.T) {
	body := renderComponent(t, views.Layout("editor", views.Editor(renderContext())))

	assertContainsAll(t, body,
		`#mobile-nav {`,
		`.verse-mobile-nav-bar {`,
		`.verse-mobile-nav-bar-inner {`,
		`.verse-mobile-nav-toggle {`,
		`.verse-mobile-nav-sheet {`,
		`.verse-mobile-nav-backdrop {`,
		`.verse-mobile-nav-panel {`,
		`.verse-mobile-nav-link {`,
		`.verse-mobile-nav-actions {`,
		`border-radius: 999px;`,
	)
}

// TestAuthorNavigationRenderedForEverySurface checks that each surface's rails carry the buttons
// the navigation matrix promises, and that each one carries a chevron.
//
// A surface with an empty rail renders a gap where a destination should be, and a button with no
// chevron is a button with no direction.
func TestAuthorNavigationRenderedForEverySurface(t *testing.T) {
	for _, surface := range []string{"dashboard", "editor", "library", "caelum", "share"} {
		t.Run(surface, func(t *testing.T) {
			body := renderNavOOB(t, surface)

			buttons := strings.Count(body, `class="verse-desktop-nav-button"`)
			if buttons == 0 {
				t.Fatalf("the %s surface renders no navigation buttons", surface)
			}

			chevrons := strings.Count(body, `class="verse-nav-icon"`)
			if chevrons != buttons {
				t.Fatalf("the %s surface renders %d buttons and %d chevrons; every button needs one",
					surface, buttons, chevrons)
			}
		})
	}
}

// TestPublicShellNavigatesOnScreen checks that each reader screen carries its side rail and Share.
func TestPublicShellNavigatesOnScreen(t *testing.T) {
	for _, page := range []views.PublicPage{
		views.PublicPageHome,
		views.PublicPageArchive,
	} {
		t.Run(string(page), func(t *testing.T) {
			body := renderComponent(t, views.PublicLayout(
				views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"},
				page,
				"/",
				"/share",
				"Verse",
				"A selection of published work.",
				"",
				views.PublicIndexBody(views.PublicSite{}),
			))

			assertContainsAll(t, body,
				`class="public-shell"`,
				`class="rail-pill"`,
				`class="rail-chevron"`,
				`class="public-rail public-rail--bottom"`,
				`aria-label="Share"`,
			)
			if strings.Count(body, `<a class="rail-pill"`) != 2 {
				t.Errorf("page %s does not carry its side rail and Share", page)
			}
		})
	}
}

// TestPublicRailsPointAtEachOther checks the floating destinations on each reader page.
func TestPublicRailsPointAtEachOther(t *testing.T) {
	cases := []struct {
		page        views.PublicPage
		left, right string
	}{
		{page: views.PublicPageHome, right: "Archive"},
		{page: views.PublicPageArchive, left: "Home"},
		{page: views.PublicPageWork, left: "Home", right: "Archive"},
		{page: views.PublicPageMissing, left: "Home", right: "Archive"},
		{page: views.PublicPageShare, left: "Home"},
	}

	for _, tc := range cases {
		t.Run(string(tc.page), func(t *testing.T) {
			body := renderComponent(t, views.PublicLayout(
				views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"},
				tc.page,
				"/",
				"/share",
				"Verse",
				"A selection of published work.",
				"",
				views.PublicIndexBody(views.PublicSite{}),
			))

			left := railLabelIn(body, "public-rail--left")
			right := railLabelIn(body, "public-rail--right")
			bottom := railLabelIn(body, "public-rail--bottom")
			wantBottom := "Share"
			if tc.page == views.PublicPageShare {
				wantBottom = "Archive"
			}
			if bottom != wantBottom {
				t.Errorf("bottom rail reads %q, want %q", bottom, wantBottom)
			}
			if left != tc.left {
				t.Errorf("the left rail reads %q, want %q", left, tc.left)
			}
			if right != tc.right {
				t.Errorf("the right rail reads %q, want %q", right, tc.right)
			}
		})
	}
}

// TestPublicBrandPillHoldsExternalSitesOnly checks the pill's contents.
//
// The pill is the only thing on the reader's site that opens a menu, and the menu points outward:
// at the author's other portfolio sites. The site's own pages are in the rails, so putting them in
// the menu too would hide the navigation the reader can already see.
func TestPublicBrandPillHoldsExternalSitesOnly(t *testing.T) {
	site := views.PublicSite{
		Title:   "Verse",
		BaseURL: "https://verse.test",
		Links: []views.PublicLink{
			{Label: "Studio", URL: "https://studio.example/"},
			{Label: "Notes", URL: "https://notes.example/"},
		},
	}

	body := renderComponent(t, views.PublicLayout(
		site,
		views.PublicPageHome,
		"/",
		"/share",
		"Verse",
		"A selection of published work.",
		"",
		views.PublicIndexBody(site),
	))

	assertContainsAll(t, body,
		`popovertarget="portfolio-switcher"`,
		`popover="auto"`,
		`class="brand-menu-item" href="https://studio.example/"`,
		`class="brand-menu-item" href="https://notes.example/"`,
		`>Studio</a>`,
		`>Notes</a>`,
	)

	// The site's own pages are not in the menu.
	for _, internal := range []string{`href="/archive"`} {
		if menu := between(body, `<nav class="brand-menu"`, `</nav>`); strings.Contains(menu, internal) {
			t.Errorf("the brand menu links to the site's own page %q; the rails carry those", internal)
		}
	}
}

// TestPublicBrandPillIsAHomeLinkWithoutExternalSites checks the empty case.
//
// A pill that opens a menu with nothing in it is a button that does nothing. With no external
// destinations configured, the pill is a plain link home.
func TestPublicBrandPillIsAHomeLinkWithoutExternalSites(t *testing.T) {
	site := views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"}

	body := renderComponent(t, views.PublicLayout(
		site,
		views.PublicPageHome,
		"/",
		"/share",
		"Verse",
		"A selection of published work.",
		"",
		views.PublicIndexBody(site),
	))

	assertContainsAll(t, body,
		`<a class="brand-pill" href="/">`,
		`<span class="brand-pill-name">Verse</span>`,
	)

	if strings.Contains(body, "brand-menu") {
		t.Error("the brand menu renders with no external sites configured")
	}
	if strings.Contains(body, "<details") {
		t.Error("the brand pill opens a menu with no external sites configured")
	}
}

// TestPublicPagesCarryNoAuthoringClassNames checks that no authoring marker reaches a public page.
func TestPublicPagesCarryNoAuthoringClassNames(t *testing.T) {
	site := views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"}

	for name, component := range map[string]page.Component{
		"index":   views.PublicIndex(site),
		"archive": views.PublicArchive(site),
		"404":     views.PublicNotFound(site),
	} {
		t.Run(name, func(t *testing.T) {
			body := renderComponent(t, component)
			for _, forbidden := range []string{
				"verse-button", "verse-desktop-nav", "verse-panel", "verse-surface",
				"verse-eyebrow", "hx-get", "hx-swap", "hx-target",
			} {
				if strings.Contains(body, forbidden) {
					t.Errorf("the public %s page carries the authoring marker %q", name, forbidden)
				}
			}
		})
	}
}

func TestPublicReaderNavigationAndSharingActions(t *testing.T) {
	site := views.PublicSite{
		Title:   "Verse",
		BaseURL: "https://verse.test",
		Works: []views.PublicWork{
			{ID: "a", Path: "/w/a", Title: "The First Work", PublishedAt: fixedPublicTime(3)},
		},
	}

	archive := renderComponent(t, views.PublicArchive(site))
	assertContainsAll(t, archive, `class="archive-entry"`, `class="work-title" href="/w/a"`, `href="/share"`, `<a href="/feed.xml">RSS feed</a>`)
	assertContainsAll(t, archive, `id="archive-results"`, `aria-controls="archive-results" hidden`, `Show more results`)
	if strings.Contains(archive, `data-share-action=`) {
		t.Error("archive rows must not have share buttons")
	}

	// The Follow footer sits outside the work list's scroll region, so it stays in view.
	results := strings.Index(archive, `class="results"`)
	feed := strings.Index(archive, `class="archive-feed"`)
	resultsEnd := results + strings.Index(archive[results:], "</section>")
	if results < 0 || feed < resultsEnd {
		t.Errorf("the archive feed must follow the scrolling results: results=%d end=%d feed=%d", results, resultsEnd, feed)
	}

	body := renderComponent(t, views.PublicWorkPage(site, site.Works[0]))
	assertContainsAll(t, body,
		`data-share-address="https://verse.test/w/a"`,
		`href="/share?work=a"`,
		`data-share-action="text"`,
		`data-share-action="link"`,
		`data-share-action="card"`,
		`>Copy Text</button>`,
		`>Copy Link</button>`,
		`>Card Export</button>`,
	)
	share := renderComponent(t, views.PublicShare(site))
	assertContainsAll(t, share, `data-work-path="/w/a"`, `data-studio-preview`, `<noscript>`, `href="/archive"`)
}

func TestReaderEnhancementsUsePublishedMountedLinks(t *testing.T) {
	site := views.PublicSite{Title: "Verse", BasePath: "/verse", BaseURL: "https://verse.test/verse", Works: []views.PublicWork{{ID: "a", Path: "/w/a", Title: "River", Content: "River\n夜", PublishedAt: fixedPublicTime(1)}}}
	home := renderComponent(t, views.PublicIndex(site))
	assertContainsAll(t, home, `data-index="/verse/search.json"`, `id="discovery"`, `href="/verse/w/a"`, `class="passage"`, `class="cover"`)
	archive := renderComponent(t, views.PublicArchive(site))
	assertContainsAll(t, archive, `id="calendar" popover="auto"`, `class="results"`, `id="shelf"`, `id="order"`, `data-length="7"`, `class="eyebrow month-label"`)
	body := renderComponent(t, views.PublicWorkPage(site, site.Works[0]))
	assertContainsAll(t, body, `id="preferences"`, `id="remember"`, `class="reading"`, `class="work-colophon"`, `id="save"`, `href="/verse/share?work=a"`)
	if strings.Contains(body, `id="another"`) {
		t.Error("single work offers an unavailable second poem")
	}
	share := renderComponent(t, views.PublicShare(site))
	assertContainsAll(t, share, `data-work-path="/verse/w/a"`, `class="card-options" hidden`, `name="shape"`, `popovertarget="export-card"`, `id="first"`, `id="last"`)
	site.Works = nil
	if strings.Contains(renderComponent(t, views.PublicIndex(site)), `data-saved`) {
		t.Error("empty collection offers a saved shelf")
	}
}

// TestPublicHomeShowsATeaserAndTheArchiveShowsEverything checks that the front page stays a teaser
// while the archive is the complete server-rendered index.
func TestPublicHomeShowsATeaserAndTheArchiveShowsEverything(t *testing.T) {
	// The dates decide the teaser: Work Four is newest and Work One oldest.
	works := []views.PublicWork{
		{ID: "a", Path: "/w/a", Title: "Work One", PublishedAt: fixedPublicTime(1)},
		{ID: "b", Path: "/w/b", Title: "Work Two", PublishedAt: fixedPublicTime(2)},
		{ID: "c", Path: "/w/c", Title: "Work Three", PublishedAt: fixedPublicTime(3)},
		{ID: "d", Path: "/w/d", Title: "Work Four", PublishedAt: fixedPublicTime(4)},
	}
	site := views.PublicSite{Title: "Verse", BaseURL: "https://verse.test", Works: works}

	home := renderComponent(t, views.PublicIndex(site))
	assertContainsAll(t, home, "Work Four", "Work Three", "Work Two", `id="welcome"`, `id="return-home"`, `id="wander" data-activity="wander" hidden`, `popovertarget="directions"`, `id="draft-body"`, `id="inkling" data-activity="words" hidden`, `id="wordplay" data-activity="games" hidden`, `>Inkling<`, `>Wordplay<`, `class="inkling-hint"`)
	// Each activity's radio value is also the id of the stage it opens.
	for _, mode := range []string{"inkling", "wander", "write", "wordplay"} {
		if !strings.Contains(home, `value="`+mode+`"`) || !strings.Contains(home, `id="`+mode+`"`) {
			t.Errorf("activity %q has no matching stage", mode)
		}
	}
	if strings.Count(home, `class="work-card"`) != 3 {
		t.Error("expected three recent work cards")
	}
	work := renderComponent(t, views.PublicWorkPage(site, works[0]))
	assertContainsAll(t, between(work, `<section class="work-colophon"`, `</section>`), `id="another"`, `id="save"`, `popovertarget="copy"`)
	if strings.Contains(home, "Work One") {
		t.Error("home shows more than three recent works")
	}

	archive := renderComponent(t, views.PublicArchive(site))
	for _, want := range []string{"Work One", "Work Two", "Work Three", "Work Four"} {
		if !strings.Contains(archive, want) {
			t.Errorf("the archive does not show %q", want)
		}
	}
	if strings.Count(archive, `class="archive-entry"`) != len(works) {
		t.Errorf("the archive rendered %d rows, want %d", strings.Count(archive, `class="archive-entry"`), len(works))
	}
}

// TestPublicPagesDoNotBlatantlyTitleThemselves checks that no visible heading repeats the page name.
func TestPublicPagesDoNotBlatantlyTitleThemselves(t *testing.T) {
	site := views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"}

	home := renderComponent(t, views.PublicIndex(site))
	if strings.Contains(home, `<h1>Verse</h1>`) {
		t.Error("the front page renders the brand as a heading")
	}
	if !strings.Contains(home, `<h1 class="visually-hidden" itemprop="name">Verse</h1>`) {
		t.Error("the front page has no heading at all")
	}

	archive := renderComponent(t, views.PublicArchive(site))
	if strings.Contains(archive, `<h1>Archive</h1>`) {
		t.Error("the archive renders its name as a visible heading")
	}
	if !strings.Contains(archive, `<h1 class="visually-hidden" itemprop="name">Archive</h1>`) {
		t.Error("the archive has no heading at all")
	}
}

func TestEmptyHomeRetainsSiteMetadata(t *testing.T) {
	site := views.PublicSite{
		Title:       "Verse",
		Tagline:     "Poems, and the literary devices they are built from.",
		Description: "A selection of published work.",
		BaseURL:     "https://verse.test",
	}

	body := renderComponent(t, views.PublicIndex(site))

	assertContainsAll(t, body,
		`Nothing published yet.`,
		`itemprop="slogan" content="Poems, and the literary devices they are built from."`,
		`itemprop="description" content="A selection of published work."`,
	)
}

// TestPublicShellHasNoFooter checks that the footer is absent from every reader page.
func TestPublicShellHasNoFooter(t *testing.T) {
	site := views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"}
	for name, component := range map[string]page.Component{
		"index":   views.PublicIndex(site),
		"archive": views.PublicArchive(site),
		"404":     views.PublicNotFound(site),
	} {
		t.Run(name, func(t *testing.T) {
			body := renderComponent(t, component)
			for _, footer := range []string{"public-footer", "<footer"} {
				if strings.Contains(body, footer) {
					t.Errorf("the public %s page still renders a footer", name)
				}
			}
		})
	}
}

// TestPublicRailArrowsPointOutward checks the arrows' order within their pills.
//
// The left rail's arrow leads its label and points back at where the reader came from; the right
// rail's trails its label and points forward at what comes next. An arrow that led its label on
// the right would point into the word it is supposed to be pointing away from.
func TestPublicRailArrowsPointOutward(t *testing.T) {
	site := views.PublicSite{Title: "Verse", BaseURL: "https://verse.test"}

	renderComponent(t, views.PublicLayout(
		site,
		views.PublicPageHome,
		"/",
		"/share",
		"Verse",
		"A selection of published work.",
		"",
		views.PublicIndexBody(site),
	))

	styles := readRepoFile(t, "../internal/publish/assets/public.css")
	if !strings.Contains(styles, ".public-rail--right .rail-chevron {\n  order: 2;") {
		t.Error("the right rail's arrow does not trail its label")
	}
	if strings.Contains(styles, ".public-rail--left .rail-chevron {\n  order:") {
		t.Error("the left rail's arrow should lead its label, not be ordered after it")
	}
}

// railLabelIn returns the text of the first rail label in the given rail class.
func railLabelIn(body string, railClass string) string {
	start := strings.Index(body, railClass)
	if start < 0 {
		return ""
	}

	rest := between(body[start:], railClass, "</nav>")
	labelAt := strings.Index(rest, `class="rail-label">`)
	if labelAt < 0 {
		return ""
	}

	rest = rest[labelAt+len(`class="rail-label">`):]
	end := strings.Index(rest, "</span>")
	if end < 0 {
		return ""
	}
	return rest[:end]
}

// between returns the text between two markers, or an empty string when the first is absent.
func between(body string, start, end string) string {
	from := strings.Index(body, start)
	if from < 0 {
		return ""
	}
	body = body[from+len(start):]

	to := strings.Index(body, end)
	if to < 0 {
		return ""
	}
	return body[:to]
}

// fixedPublicTime is a publication instant, so the rendered dates do not depend on the clock.
func fixedPublicTime(day int) time.Time {
	return time.Date(2026, time.March, day, 12, 0, 0, 0, time.UTC)
}

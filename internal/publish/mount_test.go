package publish_test

import (
	"bytes"
	"strings"
	"testing"

	"github.com/divijg19/Verse/internal/publish"
	publictempl "github.com/divijg19/Verse/templ"
)

func TestMountedReaderUsesCanonicalURLsAndRootArtifacts(t *testing.T) {
	const base = "https://divijganjoo.me/verse"
	works := sampleWorks()
	work := works[0]
	opts := testOptions()
	opts.BaseURL = base + "/"
	opts.Links = []publictempl.PublicLink{
		{Label: "Lys", URL: "https://divijganjoo.me/"},
		{Label: "Arcadia", URL: "https://divijganjoo.me/arcadia"},
	}
	files, err := publish.Render(works, opts)
	if err != nil {
		t.Fatal(err)
	}
	if err := publish.Validate(files, base); err != nil {
		t.Fatal(err)
	}
	for name, needles := range map[string][]string{
		"index.html":         {`href="/verse/archive"`, `href="/verse/cosmos"`, `href="/verse/assets/`, `rel="canonical" href="` + base + `"`, `href="https://divijganjoo.me/arcadia"`},
		"cosmos/index.html":  {`href="/verse"`, `src="/verse/assets/cosmos.`, `href="/verse/assets/cosmos.`, `The Universe`, `rel="canonical" href="` + base + `/cosmos"`},
		"404.html":           {`href="/verse"`, `href="/verse/assets/`},
		"archive/index.html": {`href="/verse` + work.Path + `"`, `href="/verse/share"`, `href="/verse/feed.xml"`, `src="/verse/assets/`},
		"share/index.html":   {`data-work-path="/verse` + work.Path + `"`, `href="/verse/archive"`, `rel="canonical" href="` + base + `/share"`},
		"search.json":        {`"path": "/verse` + work.Path + `"`},
		"sitemap.xml":        {`<loc>` + base + work.Path + `</loc>`},
		"feed.xml":           {`<link>` + base + work.Path + `</link>`},
		strings.TrimPrefix(work.Path, "/") + "/index.html": {
			`href="/verse` + work.SharePath() + `"`,
			`data-share-address="` + base + work.Path + `"`,
			`property="og:url" content="` + base + work.Path + `"`,
			`itemtype="https://schema.org/CreativeWork"`,
		},
	} {
		for _, needle := range needles {
			if !bytes.Contains(files[name], []byte(needle)) {
				t.Errorf("%s missing %q", name, needle)
			}
		}
	}
	if bytes.Contains(files["404.html"], []byte(`rel="canonical"`)) || bytes.Contains(files["index.html"], []byte(`target="_blank"`)) {
		t.Error("404 must have no canonical; portfolio links must stay in the same tab")
	}
	const source = `href="https://github.com/divijg19/Verse"`
	if !bytes.Contains(files["index.html"], []byte(source)) {
		t.Fatal("missing project source link")
	}
	changedSource := copyFiles(files)
	changedSource["index.html"] = bytes.ReplaceAll(files["index.html"], []byte(source), []byte(`href="https://github.com/divijg19/Other"`))
	if err := publish.Validate(changedSource, base); err == nil {
		t.Error("the source link exception allowed a different repository")
	}
	for name := range files {
		if strings.HasPrefix(name, "verse/") {
			t.Errorf("unexpected physical mount in %s", name)
		}
	}
	for _, broken := range []string{"/archive", "/verse/archive/", "/verse/verse/archive", "/verse/../archive"} {
		changed := copyFiles(files)
		changed["index.html"] = bytes.ReplaceAll(files["index.html"], []byte(`href="/verse/archive"`), []byte(`href="`+broken+`"`))
		if err := publish.Validate(changed, base); err == nil {
			t.Errorf("validation accepted %q", broken)
		}
	}

	slashedHome := copyFiles(files)
	slashedHome["404.html"] = bytes.ReplaceAll(files["404.html"], []byte(`href="/verse"`), []byte(`href="/verse/"`))
	if err := publish.Validate(slashedHome, base); err == nil {
		t.Error("validation accepted a trailing slash on the mount root")
	}
}

func TestMountedReaderRejectsNoncanonicalConfiguration(t *testing.T) {
	opts := testOptions()
	for _, base := range []string{
		"https://divijganjoo.me/Verse", "https://divijganjoo.me/verse/verse",
		"https://divijganjoo.me/%76erse", "https://divijganjoo.me/verse?q=1",
		"https://divijganjoo.me/verse#archive", "https://user@divijganjoo.me/verse",
	} {
		opts.BaseURL = base
		if _, err := publish.Render(nil, opts); err == nil {
			t.Errorf("accepted base URL %q", base)
		}
	}
	opts.BaseURL = "https://divijganjoo.me/verse"
	opts.Links = []publictempl.PublicLink{{Label: "Iris", URL: "https://divijganjoo.me/iris"}}
	if _, err := publish.Render(nil, opts); err == nil {
		t.Error("accepted a deferred portfolio destination")
	}
}

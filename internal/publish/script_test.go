package publish_test

import (
	"bytes"
	"strings"
	"testing"

	"github.com/divijg19/Verse/internal/publish"
)

func TestOnlyPublishedAssetsAreImmutable(t *testing.T) {
	for _, mount := range []string{"", "/verse"} {
		opts := testOptions()
		opts.BaseURL += mount
		files, err := publish.Render(sampleWorks(), opts)
		if err != nil {
			t.Fatal(err)
		}
		headers := string(files["_headers"])
		if strings.Count(headers, "immutable") != 5 || !strings.Contains(headers, "frame-ancestors 'none'") {
			t.Fatalf("unexpected delivery rules: %s", headers)
		}
		for name := range files {
			if strings.HasPrefix(name, "assets/") && !strings.Contains(headers, "\n"+mount+"/"+name+"\n  Cache-Control: public, max-age=31536000, immutable\n") {
				t.Errorf("missing cache rule for %s/%s", mount, name)
			}
		}
	}
}

func TestReaderAssetIntegrity(t *testing.T) {
	base, err := publish.Render(sampleWorks(), testOptions())
	if err != nil {
		t.Fatal(err)
	}
	var style string
	for name := range base {
		if strings.HasPrefix(name, "assets/public.") && strings.HasSuffix(name, ".css") {
			style = name
		}
	}
	if style == "" {
		t.Fatal("missing reader stylesheet")
	}
	for _, change := range []string{"removed", "changed", "remote", "duplicate", "missing reference", "unexpected executable", "missing headers"} {
		t.Run(change, func(t *testing.T) {
			files := copyFiles(base)
			const page = "archive/index.html"
			switch change {
			case "removed":
				delete(files, style)
			case "changed":
				files[style] = []byte("body{}")
			case "remote":
				files[page] = bytes.ReplaceAll(files[page], []byte("/"+style), []byte("https://example.org/other.css"))
			case "duplicate":
				files[page] = append(files[page], []byte(`<link rel="alternate Stylesheet" href="/`+style+`">`)...)
			case "missing reference":
				files[page] = bytes.ReplaceAll(files[page], []byte(`rel="stylesheet"`), []byte(`rel="preload"`))
			case "unexpected executable":
				files["extra.mjs"] = []byte("export default 1")
			case "missing headers":
				delete(files, "_headers")
			}
			if err := publish.Validate(files, "https://verse.test"); err == nil {
				t.Fatal("validation accepted altered reader assets")
			}
		})
	}
}

func TestCosmosAssetsAreIsolated(t *testing.T) {
	base, err := publish.Render(nil, testOptions())
	if err != nil {
		t.Fatal(err)
	}
	for name := range base {
		if !strings.HasPrefix(name, "assets/cosmos.") {
			continue
		}
		if bytes.Contains(base["index.html"], []byte(name)) || !bytes.Contains(base["cosmos/index.html"], []byte(name)) {
			t.Fatalf("wrong page for %s", name)
		}
		files := copyFiles(base)
		files[name] = []byte("changed")
		if publish.Validate(files, "https://verse.test") == nil {
			t.Fatalf("accepted altered %s", name)
		}
	}
}

func TestHomeActivitiesAreBoundToThePublishedModule(t *testing.T) {
	for _, change := range []string{"removed", "changed", "remote"} {
		t.Run(change, func(t *testing.T) {
			files, err := publish.Render(sampleWorks(), testOptions())
			if err != nil {
				t.Fatal(err)
			}
			for name := range files {
				if !strings.HasPrefix(name, "assets/activities.") {
					continue
				}
				switch change {
				case "removed":
					delete(files, name)
				case "changed":
					files[name] = []byte("console.log('changed')")
				case "remote":
					files["index.html"] = bytes.ReplaceAll(files["index.html"], []byte("/"+name), []byte("https://example.org/other.js"))
				}
			}
			if publish.Validate(files, "https://verse.test") == nil {
				t.Fatal("accepted a mismatched activity module")
			}
		})
	}
}

func TestReaderLoadsOneScriptPerPage(t *testing.T) {
	files, err := publish.Render(sampleWorks(), testOptions())
	if err != nil {
		t.Fatalf("render: %v", err)
	}

	for _, page := range []struct {
		name string
		want int
	}{
		{"index.html", 1}, {"404.html", 1}, {"archive/index.html", 1}, {"share/index.html", 1}, {"cosmos/index.html", 1},
		{strings.TrimPrefix(sampleWorks()[0].Path, "/") + "/index.html", 1},
	} {
		if body, ok := files[page.name]; !ok || strings.Count(string(body), "<script") != page.want {
			t.Errorf("%s must exist and carry %d scripts", page.name, page.want)
		}
	}
	if err := publish.Validate(files, "https://verse.test"); err != nil {
		t.Fatal(err)
	}
}

// TestTheValidatorRefusesAScriptItDidNotWrite is the other half of the rule.
//
// The validator allows the one script the build wrote and refuses everything else: an inline script,
// and a script pointing anywhere but at this build's own bundle. The second is what stops a stray
// third-party script from being added to a page and passing because scripts are allowed now.
func TestTheValidatorRefusesAScriptItDidNotWrite(t *testing.T) {
	base, err := publish.Render(sampleWorks(), testOptions())
	if err != nil {
		t.Fatalf("render: %v", err)
	}

	t.Run("an inline script", func(t *testing.T) {
		files := copyFiles(base)
		files["index.html"] = append(files["index.html"], []byte(`<script>alert(1)</script>`)...)
		if err := publish.Validate(files, "https://verse.test"); err == nil {
			t.Fatal("validation accepted an inline script")
		}
	})

	t.Run("a script from somewhere else", func(t *testing.T) {
		files := copyFiles(base)
		files["index.html"] = append(files["index.html"],
			[]byte(`<script src="https://example.com/thing.js"></script>`)...)
		if err := publish.Validate(files, "https://verse.test"); err == nil {
			t.Fatal("validation accepted a script from another origin")
		}
	})

	t.Run("a second copy of the allowed script", func(t *testing.T) {
		files := copyFiles(base)
		for name := range files {
			if strings.HasPrefix(name, "assets/public.") && strings.HasSuffix(name, ".js") {
				files["archive/index.html"] = append(files["archive/index.html"], []byte(`<script src="/`+name+`"></script>`)...)
				if err := publish.Validate(files, "https://verse.test"); err == nil {
					t.Error("validation accepted a second copy of the same script")
				}
				return
			}
		}
		t.Fatal("no reader bundle found")
	})
}

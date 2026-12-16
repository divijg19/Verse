package publish_test

import (
	"strings"
	"testing"

	"github.com/divijg19/Verse/internal/publish"
)

func TestReaderOnlyLoadsScriptOnInteractivePages(t *testing.T) {
	files, err := publish.Render(sampleWorks(), testOptions())
	if err != nil {
		t.Fatalf("render: %v", err)
	}

	for _, page := range []struct {
		name string
		want int
	}{
		{"index.html", 0}, {"404.html", 0}, {"archive/index.html", 1}, {"share/index.html", 1},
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

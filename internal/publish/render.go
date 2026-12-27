package publish

import (
	"bytes"
	"context"
	"fmt"
	"strings"

	"github.com/a-h/templ"

	publictempl "github.com/divijg19/Verse/templ"
)

// Render turns a published set into a complete map of output paths to bytes.
//
// This function is pure: no filesystem, no clock, no database. That is what makes determinism
// testable and what lets the validation run before anything is written. Paths are always slash-
// separated keys relative to the output root; WriteDir is the only place that knows about a disk.
func Render(works []publictempl.PublicWork, opts Options) (map[string][]byte, error) {
	opts, err := opts.normalized()
	if err != nil {
		return nil, err
	}

	assetPath, assetBytes, err := publicStylesheet()
	if err != nil {
		return nil, err
	}

	scriptPath, scriptBytes, err := publicScript()
	if err != nil {
		return nil, err
	}

	activitiesPath, activities, err := publicAsset("activities.js")
	if err != nil {
		return nil, err
	}
	cosmosJS, js, err := publicAsset("cosmos.js")
	if err != nil {
		return nil, err
	}
	cosmosCSS, css, err := publicAsset("cosmos.css")
	if err != nil {
		return nil, err
	}
	site := publictempl.PublicSite{
		ActivitiesPath: activitiesPath,
		Title:          opts.Title,
		Description:    opts.Description,
		Tagline:        opts.Tagline,
		BaseURL:        opts.BaseURL,
		BasePath:       opts.basePath,
		AssetPath:      assetPath,
		ScriptPath:     scriptPath,
		Digest:         opts.Digest,
		Works:          works,
		Links:          opts.Links,
	}

	files := make(map[string][]byte, len(works)+12)
	add := func(name string, component templ.Component) error {
		if _, exists := files[name]; exists {
			return fmt.Errorf("two outputs would be written to %q", name)
		}
		var buf bytes.Buffer
		if err := component.Render(context.Background(), &buf); err != nil {
			return fmt.Errorf("render %s: %w", name, err)
		}
		files[name] = buf.Bytes()
		return nil
	}

	if err := add("index.html", publictempl.PublicIndex(site)); err != nil {
		return nil, err
	}
	cosmos := site
	cosmos.ScriptPath, cosmos.AssetPath = cosmosJS, cosmosCSS
	if err := add("cosmos/index.html", publictempl.PublicCosmos(cosmos)); err != nil {
		return nil, err
	}
	if err := add("archive/index.html", publictempl.PublicArchive(site)); err != nil {
		return nil, err
	}
	if err := add("share/index.html", publictempl.PublicShare(site)); err != nil {
		return nil, err
	}
	if err := add("404.html", publictempl.PublicNotFound(site)); err != nil {
		return nil, err
	}

	for _, work := range works {
		// The public path is slashless; the artifact stays directory-backed.
		name := strings.TrimPrefix(work.Path, "/") + "/index.html"
		if err := add(name, publictempl.PublicWorkPage(site, work)); err != nil {
			return nil, err
		}
	}

	files[strings.TrimPrefix(assetPath, "/")] = assetBytes
	files[strings.TrimPrefix(scriptPath, "/")] = scriptBytes
	files[strings.TrimPrefix(activitiesPath, "/")] = activities
	files[strings.TrimPrefix(cosmosJS, "/")] = js
	files[strings.TrimPrefix(cosmosCSS, "/")] = css
	files["_headers"] = readerHeaders(opts.basePath, assetPath, scriptPath, activitiesPath, cosmosJS, cosmosCSS)
	files["robots.txt"] = robotsTXT()

	if files["search.json"], err = searchJSON(site); err != nil {
		return nil, fmt.Errorf("build search.json: %w", err)
	}
	if files["sitemap.xml"], err = sitemapXML(works, opts.BaseURL); err != nil {
		return nil, fmt.Errorf("build sitemap.xml: %w", err)
	}
	if files["feed.xml"], err = feedXML(works, opts.BaseURL, opts.Title, opts.Description); err != nil {
		return nil, fmt.Errorf("build feed.xml: %w", err)
	}

	return files, nil
}

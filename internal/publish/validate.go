package publish

import (
	"bytes"
	"encoding/json/v2"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"maps"
	"net/url"
	"path"
	"slices"
	"strings"

	"golang.org/x/net/html"
)

// requiredOutputs are the files whose absence would make the deployed site obviously incomplete.
// Work pages are not listed because the set is data-dependent; Render constructs one per work.
var requiredOutputs = []string{
	"index.html",
	"archive/index.html",
	"cosmos/index.html",
	"share/index.html",
	"404.html",
	"search.json",
	"sitemap.xml",
	"feed.xml",
	"robots.txt",
}

// forbiddenSecretSubstrings are values that must never reach a public file. They are scanned as raw
// bytes because a leaked credential name is a defect wherever it appears, including in a title.
var forbiddenSecretSubstrings = []string{
	"npg_",
	"onrender",
	"verse_authorization",
	"verse_auth_secret",
	"database_url",
	"migration_database_url",
}

// forbiddenAuthoringPaths are checked only where they can act as a route: href, src, and the URL
// elements of the sitemap and feed. Scanning prose for these would reject a poem that happens to
// mention one of these words, which is not a leak.
//
// The list is checked against this site's own addresses only. An absolute address names another
// site; the portfolio menu links outward, and a link to https://example.com/library/ is not a leak
// of anything. The authoring host is a separate check, and it applies to every address.
var forbiddenAuthoringPaths = []string{
	"/login",
	"/logout",
	"/library",
	"/poem/",
	"/s/", // private submission capability — never a public-site route
	"/p/", // public submission capability — never a public-site route
	"/static/js/",
	"/static/css/",
}

// Validate is the build gate that runs after rendering and before anything reaches the filesystem.
//
// It answers four questions the renderer cannot answer by construction:
//   - are the files a deployed site needs present?
//   - is any authoring route, asset, or secret name present?
//   - does every internal link resolve to a file in this build?
//   - does the public HTML contain an executable script element or an event-handler attribute?
//
// The base URL is the site's own origin. It is what tells an address that points at this site
// apart from one that points at somewhere else, and the two are held to different rules.
func Validate(files map[string][]byte, baseURL string) error {
	opts, err := (Options{BaseURL: baseURL}).normalized()
	if err != nil {
		return err
	}
	ownHost := hostOf(baseURL)

	// Verify the actual bytes as well as the content-addressed references.
	stylePath, style, err := publicStylesheet()
	if err != nil {
		return err
	}
	if !bytes.Equal(files[strings.TrimPrefix(stylePath, "/")], style) {
		return errors.New("missing or changed reader stylesheet")
	}
	scriptPath, script, err := publicScript()
	if err != nil {
		return err
	}
	if !bytes.Equal(files[strings.TrimPrefix(scriptPath, "/")], script) {
		return errors.New("missing or changed reader script")
	}

	modulePath, module, err := publicAsset("activities.js")
	if err != nil {
		return err
	}
	if !bytes.Equal(files[strings.TrimPrefix(modulePath, "/")], module) {
		return errors.New("missing or changed reader activities module")
	}
	cosmosJS, js, err := publicAsset("cosmos.js")
	if err != nil {
		return err
	}
	cosmosCSS, css, err := publicAsset("cosmos.css")
	if err != nil {
		return err
	}
	if !bytes.Equal(files[strings.TrimPrefix(cosmosJS, "/")], js) || !bytes.Equal(files[strings.TrimPrefix(cosmosCSS, "/")], css) {
		return errors.New("missing or changed Cosmos assets")
	}
	if !bytes.Equal(files["_headers"], readerHeaders(opts.basePath, stylePath, scriptPath, modulePath, cosmosJS, cosmosCSS)) {
		return errors.New("missing or changed reader headers")
	}
	for _, required := range requiredOutputs {
		if _, ok := files[required]; !ok {
			return fmt.Errorf("the build is missing required output %q", required)
		}
	}

	// The names are collected and sorted because the report and the walk both read better in a
	// fixed order: a map's iteration order is random, and a validator whose findings arrive in a
	// different order each run is harder to read and harder to compare.
	names := slices.Sorted(maps.Keys(files))

	for _, name := range names {
		body := files[name]
		if err := scanForSecrets(name, body); err != nil {
			return err
		}

		switch {
		case strings.HasSuffix(name, ".html"):
			doc, err := html.Parse(bytes.NewReader(body))
			if err != nil {
				return fmt.Errorf("parse %s: %w", name, err)
			}
			script, style := scriptPath, stylePath
			if name == "cosmos/index.html" {
				script, style = cosmosJS, cosmosCSS
			}
			if err := scanHTML(name, doc, ownHost, opts.basePath+script, opts.basePath+modulePath, opts.basePath+style); err != nil {
				return err
			}
			if err := validateLinks(name, doc, files, opts); err != nil {
				return err
			}
		case "/"+name == scriptPath, "/"+name == modulePath, "/"+name == stylePath, "/"+name == cosmosJS, "/"+name == cosmosCSS:
			// Exact bytes checked above.
		case strings.HasSuffix(name, ".json"):
			if err := scanJSON(name, body, ownHost, opts, files); err != nil {
				return err
			}
		case strings.HasSuffix(name, ".xml"):
			if err := scanXML(name, body, ownHost, opts, files); err != nil {
				return err
			}
		default:
			if name != "_headers" && name != "robots.txt" && name != "verse-build.txt" {
				return fmt.Errorf("unexpected reader asset %q", name)
			}
		}
	}

	return nil
}

func scanForSecrets(name string, body []byte) error {
	lower := strings.ToLower(string(body))
	for _, needle := range forbiddenSecretSubstrings {
		if strings.Contains(lower, needle) {
			return fmt.Errorf("%s contains %q, which must never reach a public file", name, needle)
		}
	}
	return nil
}

// scanHTML inspects structure, not text. A poem may contain any sequence of characters; what it
// cannot do is create an attribute, a script element, or a link, because templ escapes text nodes.
func scanHTML(name string, doc *html.Node, ownHost, scriptPath, modulePath, stylePath string) error {

	var walk func(*html.Node) error
	scriptSeen, moduleSeen, styleSeen := false, false, false
	walk = func(node *html.Node) error {
		if node.Type == html.ElementNode {
			if node.Data == "link" {
				for _, rel := range strings.Fields(htmlAttr(node, "rel")) {
					if strings.EqualFold(rel, "stylesheet") {
						if styleSeen || htmlAttr(node, "href") != stylePath {
							return fmt.Errorf("%s references an unexpected stylesheet", name)
						}
						styleSeen = true
					}
				}
			}
			if node.Data == "script" {
				// Interactive pages may load the publisher's content-addressed reader bundle.
				//
				// The permission is narrow on purpose. A script element with no src is an inline
				// script, and an inline script is the thing the policy this site was built around
				// forbids; a script element pointing anywhere but at this build's own bundle is a
				// third-party request, which is the other thing it forbids. So both are refused,
				// and the only thing allowed is the file this build wrote.
				src, hasSrc := scriptSource(node)
				if !hasSrc {
					return fmt.Errorf("%s contains an inline script element; the public site ships no inline JavaScript", name)
				}
				if src != scriptPath {
					return fmt.Errorf("%s contains a script element pointing at %q, which is not this build's own bundle", name, src)
				}
				if scriptSeen {
					return fmt.Errorf("%s contains a reader script outside the page's script budget", name)
				}
				scriptSeen = true
			}

			for _, attr := range node.Attr {
				key := strings.ToLower(attr.Key)
				if key == "data-activities" {
					if name != "index.html" || attr.Val != modulePath || moduleSeen {
						return fmt.Errorf("%s references an unexpected activities module", name)
					}
					moduleSeen = true
				}
				if strings.HasPrefix(key, "hx-") || strings.HasPrefix(key, "hx:") {
					return fmt.Errorf("%s contains the htmx attribute %q", name, attr.Key)
				}
				if len(key) > 2 && strings.HasPrefix(key, "on") {
					return fmt.Errorf("%s contains the event-handler attribute %q", name, attr.Key)
				}
				if key == "href" || key == "src" {
					if err := checkPublicURL(name, attr.Val, ownHost); err != nil {
						return err
					}
				}
			}
		}

		for child := node.FirstChild; child != nil; child = child.NextSibling {
			if err := walk(child); err != nil {
				return err
			}
		}
		return nil
	}

	if err := walk(doc); err != nil {
		return err
	}
	if name == "index.html" && !moduleSeen {
		return errors.New("home is missing its activities module reference")
	}
	if !scriptSeen || !styleSeen {
		return fmt.Errorf("%s is missing its reader script or stylesheet", name)
	}
	return nil
}

// scriptSource reads a script element's source, and reports whether it had one at all.
//
// A script element with no src attribute is an inline script, which is a different thing with
// different consequences, so the two are told apart here rather than by the caller.
func scriptSource(node *html.Node) (string, bool) {
	for _, attr := range node.Attr {
		if attr.Key == "src" {
			return attr.Val, true
		}
	}
	return "", false
}

func scanJSON(name string, body []byte, ownHost string, opts Options, files map[string][]byte) error {
	var index struct {
		Entries []struct {
			ID   string `json:"id"`
			Path string `json:"path"`
		} `json:"entries"`
	}
	if err := json.Unmarshal(body, &index); err != nil {
		return fmt.Errorf("parse %s: %w", name, err)
	}

	for _, entry := range index.Entries {
		if !strings.HasPrefix(entry.Path, opts.basePath+"/w/") || strings.HasSuffix(entry.Path, "/") {
			return fmt.Errorf("%s contains the unexpected public path %q", name, entry.Path)
		}
		if err := checkPublicURL(name, entry.Path, ownHost); err != nil {
			return err
		}
		if opts.basePath != "" {
			if err := checkMountedLink(name, entry.Path, files, opts, false); err != nil {
				return err
			}
		}
	}
	return nil
}

func scanXML(name string, body []byte, ownHost string, opts Options, files map[string][]byte) error {
	decoder := xml.NewDecoder(bytes.NewReader(body))
	for {
		token, err := decoder.Token()
		if errors.Is(err, io.EOF) {
			return nil
		}
		if err != nil {
			return fmt.Errorf("parse %s: %w", name, err)
		}

		start, ok := token.(xml.StartElement)
		if !ok {
			continue
		}

		switch start.Name.Local {
		case "loc", "link", "guid":
			var value string
			if err := decoder.DecodeElement(&value, &start); err != nil {
				return fmt.Errorf("read %s from %s: %w", start.Name.Local, name, err)
			}
			if err := checkPublicURL(name, value, ownHost); err != nil {
				return err
			}
			if opts.basePath != "" {
				if !underBase(value, opts.BaseURL) {
					return fmt.Errorf("%s contains noncanonical URL %q", name, value)
				}
				if err := checkMountedLink(name, value, files, opts, false); err != nil {
					return err
				}
			}
		}
	}
}

// checkPublicURL refuses an address that leaks an authoring route.
//
// The rule turns on whose address it is. A forbidden authoring path such as "/library", rooted or
// written out in full, is a leak wherever it appears on this site. An address naming another host
// is that host's business, and the portfolio menu links outward on purpose. An address naming this
// site's own host is checked, because on this host the path means exactly what it means everywhere
// else. The authoring-host check also catches absolute links to the authoring app.
func checkPublicURL(name, value, ownHost string) error {
	lower := strings.ToLower(value)

	if strings.Contains(lower, "onrender") {
		return fmt.Errorf("%s links to the authoring host in %q", name, value)
	}

	if !addressIsLocal(lower, ownHost) {
		return nil
	}

	for _, forbidden := range forbiddenAuthoringPaths {
		if strings.Contains(lower, forbidden) {
			return fmt.Errorf("%s links to the authoring path %q", name, value)
		}
	}

	return nil
}

// addressIsLocal reports whether an address resolves on this site.
//
// A rooted or relative address is local. An absolute one is local when it names this site's own
// host, and belongs to somebody else otherwise. A protocol-relative address names a host too, and
// is local only when that host is this one.
func addressIsLocal(lower, ownHost string) bool {
	if !strings.HasPrefix(lower, "http://") && !strings.HasPrefix(lower, "https://") &&
		!strings.HasPrefix(lower, "//") {
		return true
	}

	host := hostOf(lower)
	if host == "" {
		return true
	}
	return ownHost == "" || host == ownHost
}

// hostOf returns the host in an address, or an empty string when it names none.
func hostOf(address string) string {
	lower := strings.ToLower(strings.TrimSpace(address))

	afterScheme := lower
	switch {
	case strings.HasPrefix(lower, "http://"):
		afterScheme = lower[len("http://"):]
	case strings.HasPrefix(lower, "https://"):
		afterScheme = lower[len("https://"):]
	case strings.HasPrefix(lower, "//"):
		afterScheme = lower[len("//"):]
	default:
		return ""
	}

	if slash := strings.IndexAny(afterScheme, "/?#"); slash >= 0 {
		afterScheme = afterScheme[:slash]
	}
	if at := strings.Index(afterScheme, "@"); at >= 0 {
		afterScheme = afterScheme[at+1:]
	}
	if colon := strings.Index(afterScheme, ":"); colon >= 0 {
		afterScheme = afterScheme[:colon]
	}

	return afterScheme
}

func validateLinks(name string, doc *html.Node, files map[string][]byte, opts Options) error {
	var walk func(*html.Node) error
	walk = func(node *html.Node) error {
		if node.Type == html.ElementNode {
			identity := node.Data == "link" && htmlAttr(node, "rel") == "canonical"
			openGraphURL := node.Data == "meta" && htmlAttr(node, "property") == "og:url"
			for _, attr := range node.Attr {
				if opts.basePath != "" {
					canonical := (identity && attr.Key == "href") || (openGraphURL && attr.Key == "content") || attr.Key == "data-share-address"
					if canonical && !underBase(attr.Val, opts.BaseURL) {
						return fmt.Errorf("%s contains noncanonical URL %q", name, attr.Val)
					}
					if canonical || attr.Key == "href" || attr.Key == "src" || attr.Key == "data-work-path" {
						if err := checkMountedLink(name, attr.Val, files, opts, node.Data == "a" && attr.Key == "href"); err != nil {
							return err
						}
					}
					continue
				}
				if attr.Key != "href" && attr.Key != "src" {
					continue
				}
				ref := strings.TrimSpace(attr.Val)
				if skipLink(ref) {
					continue
				}
				target, ok := resolveLink(name, ref)
				if !ok {
					continue
				}
				if _, exists := files[target]; !exists {
					return fmt.Errorf("%s links to %q, which resolves to %q and is not in the build",
						name, ref, target)
				}
			}
		}

		for child := node.FirstChild; child != nil; child = child.NextSibling {
			if err := walk(child); err != nil {
				return err
			}
		}
		return nil
	}

	return walk(doc)
}

func htmlAttr(node *html.Node, key string) string {
	for _, attr := range node.Attr {
		if attr.Key == key {
			return attr.Val
		}
	}
	return ""
}

// checkMountedLink translates a public URL back into its unprefixed artifact key.
func checkMountedLink(name, ref string, files map[string][]byte, opts Options, portfolioLink bool) error {
	if strings.HasPrefix(ref, "#") || (portfolioLink && (portfolioDestination(ref) ||
		(name == "index.html" && ref == "https://github.com/divijg19/Verse"))) {
		return nil
	}
	parsed, err := url.Parse(ref)
	if err != nil || parsed.RawPath != "" ||
		((parsed.Scheme != "" || parsed.Host != "") && !underBase(ref, opts.BaseURL)) ||
		!underBase(parsed.Path, opts.basePath) ||
		path.Clean(parsed.Path) != strings.TrimSuffix(parsed.Path, "/") {
		return fmt.Errorf("%s links outside the public mount: %q", name, ref)
	}
	if parsed.Path != "/" && strings.HasSuffix(parsed.Path, "/") {
		return fmt.Errorf("%s uses a trailing slash in %q; public routes are slashless", name, ref)
	}
	rest := strings.TrimPrefix(parsed.Path, opts.basePath)
	var target string
	if rest == "" {
		target = "index.html"
	} else {
		target, _ = resolveLink(name, rest)
	}
	if _, exists := files[target]; !exists {
		return fmt.Errorf("%s links to %q, which resolves to %q and is not in the build", name, ref, target)
	}
	return nil
}

// underBase reports whether value is base itself or a path below it.
func underBase(value, base string) bool {
	return value == base || strings.HasPrefix(value, base+"/")
}

func skipLink(ref string) bool {
	if ref == "" || strings.HasPrefix(ref, "#") {
		return true
	}

	lower := strings.ToLower(ref)
	for _, prefix := range []string{
		"http://", "https://", "//", "mailto:", "tel:", "javascript:", "data:",
	} {
		if strings.HasPrefix(lower, prefix) {
			return true
		}
	}

	return false
}

// resolveLink maps a reference in one output file to the output map key it must name.
//
// The public site uses rooted, slashless paths, and every directory route is backed by an
// index.html. Resolving rather than string-matching is what makes `/archive` and
// `/archive/index.html` the same answer, so a template can use the readable form.
func resolveLink(from, ref string) (string, bool) {
	if i := strings.IndexAny(ref, "?#"); i >= 0 {
		ref = ref[:i]
	}
	if ref == "" {
		return "", false
	}

	var target string
	if strings.HasPrefix(ref, "/") {
		target = strings.TrimPrefix(ref, "/")
	} else {
		target = path.Join(path.Dir(from), ref)
	}

	trailingSlash := strings.HasSuffix(target, "/")
	target = path.Clean(target)
	if target == "." {
		target = ""
	}
	if trailingSlash || target == "" || path.Ext(target) == "" {
		target = path.Join(target, "index.html")
	}

	return target, true
}

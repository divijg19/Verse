package tests

import (
	"path/filepath"
	"strings"
	"testing"
)

// TestAuthorCopyUsesServerURL pins the v0.5.9 fix: the Copy button is rendered from the Share
// payload's per-row URL, not from an in-memory map that disappears on reload.
func TestAuthorCopyUsesServerURL(t *testing.T) {
	source := readRepoFile(t, filepath.Join("web", "ts", "share.ts"))
	bundle := readRepoFile(t, filepath.Join("static", "js", "share.js"))
	if strings.Contains(source, "mintedLinks") {
		t.Error("the page-session mint cache is still present")
	}
	for _, needle := range []string{
		`copy.setAttribute("data-copy-url", url)`,
		`copyText(target.dataset.copyUrl, dialog)`,
		`link.url ?? ""`,
	} {
		if !strings.Contains(source, needle) {
			t.Errorf("share.ts does not contain %q", needle)
		}
	}

	// The compiled bundle must carry the explicit manager actions as well as first-use creation.
	for _, needle := range []string{
		`/share/link`,
		`/share/public-link`,
		"${base}/new",
		"${base}/rotate",
		`data-new`,
		`data-public-rotate`,
		`rowControls`,
		`isEnded`,
		`unrecoverable`,
		`verse-share-link-row-ended`,
	} {
		if !strings.Contains(source, needle) {
			t.Errorf("share.ts does not contain %q", needle)
		}
		if !strings.Contains(bundle, needle) {
			t.Errorf("the compiled Share bundle does not contain %q", needle)
		}
	}

	// The compiled bundle is what browsers actually execute. A stale bundle would ship the old
	// cache-based behavior even with a correct source file.
	if strings.Contains(bundle, "mintedLinks") {
		t.Error("the compiled Share bundle still carries the page-session cache")
	}
	if !strings.Contains(bundle, "data-copy-url") {
		t.Error("the compiled Share bundle does not copy the server-provided URL")
	}
}

// TestViewerBundleWiresCopy guarantees the reader's three Copy actions are wired by the one script
// the static site ships. The markup is pinned separately in public_navigation_test.go.
func TestViewerBundleWiresCopy(t *testing.T) {
	bundle := readRepoFile(t, filepath.Join("internal", "publish", "assets", "public.js"))
	for _, needle := range []string{
		`dataset.shareAction`,
		`data-share-address`,
		`hidden = false`,
		`copyText`,
	} {
		if !strings.Contains(bundle, needle) {
			t.Errorf("the public bundle does not contain %q", needle)
		}
	}
}

// TestShareBundleWiresTheCopyMenusAndCompactManager pins the Share controls that replaced the
// single-purpose Copy Text and Card Export buttons, and the rule that only a confirmed link is
// manageable. An unknown presence read must stay on the Copy path.
func TestShareBundleWiresTheCopyMenusAndCompactManager(t *testing.T) {
	source := readRepoFile(t, filepath.Join("web", "ts", "share.ts"))
	bundle := readRepoFile(t, filepath.Join("static", "js", "share.js"))
	for _, needle := range []string{
		`data-copy-format`,
		`textFormats`,
		`showPublicView`,
		`suggestionsLoaded`,
		`data-card-export`,
		`renderCard`,
	} {
		if !strings.Contains(source, needle) {
			t.Errorf("share.ts does not contain %q", needle)
		}
		if !strings.Contains(bundle, needle) {
			t.Errorf("the compiled Share bundle does not contain %q", needle)
		}
	}
	if !strings.Contains(source, `return stateOf(option)[kind]`) {
		t.Error("only a confirmed link may be managed")
	}
	if strings.Contains(source, `linkFlag`) {
		t.Error("link presence still comes from ad-hoc dataset reads")
	}
}

// TestShareBundleWiresTheSuggestionsOverlay pins the author-side Share surface in both the
// source and the compiled bundle: a stale bundle would ship rows with a dead opener, or present a
// bounded list as the whole record when the count read fails.
func TestShareBundleWiresTheSuggestionsOverlay(t *testing.T) {
	source := readRepoFile(t, filepath.Join("web", "ts", "share.ts"))
	bundle := readRepoFile(t, filepath.Join("static", "js", "share.js"))
	for _, needle := range []string{
		`data-link-manager`,
		`data-suggestions-list`,
		`showModal`,
		`lockBodyScroll`,
		`unlockBodyScroll`,
		`reads.abort()`,
		`activeManager`,
		`nextBefore`,
		`text.textContent = submission.content`,
		`encodeURIComponent(id)}/submissions`,
		`unavailable`,
		`total`,
		`showing what could be read`,
		`dialog.addEventListener("close"`,
		`dialog.close()`,
		`opener.focus()`,
		`opener.isConnected`,
		`function formatUTC(raw`,
		`formatUTC(submission.createdAt)`,
		`getUTCMonth()`,
		`getUTCDate()`,
		`getUTCFullYear()`,
		`getUTCHours()`,
		`getUTCMinutes()`,
		`} UTC`,
		`toLocaleString(undefined, {`,
		`formatTime(link.createdAt)`,
	} {
		if !strings.Contains(source, needle) {
			t.Errorf("share.ts does not contain %q", needle)
		}
		if !strings.Contains(bundle, needle) {
			t.Errorf("the compiled Share bundle does not contain %q", needle)
		}
	}
	for _, needle := range []string{`innerHTML`, `insertAdjacentHTML`, `outerHTML`} {
		if strings.Contains(source, needle) || strings.Contains(bundle, needle) {
			t.Errorf("the suggestions overlay parses HTML; guest text must use textContent: %q", needle)
		}
	}
	if strings.Contains(source, `publicSubmissions`) || strings.Contains(bundle, `publicSubmissions`) {
		t.Error("the old combined payload field is still wired into the Share bundle")
	}
	history := readRepoFile(t, filepath.Join("templ", "poem_history.templ"))
	if !strings.Contains(history, `.UTC().Format("Jan 2, 2006 15:04 UTC")`) {
		t.Error("History no longer uses the fixed UTC timestamp layout")
	}
	if strings.Contains(source, "${formatTime(submission.createdAt)}") ||
		strings.Contains(bundle, "${formatTime(submission.createdAt)}") {
		t.Error("suggestion metadata still uses the browser-local formatter")
	}
	if !strings.Contains(source, "for link dates only") {
		t.Error("formatTime still claims to format suggestion metadata")
	}
}

// TestPublicSubmitBundleWiresCopy pins the v0.5.14 Copy Text path. The compiled bundle is what the
// browser executes, so the needles must be there as well as in the source: a stale bundle would ship
// a page with a hidden, dead button.
func TestPublicSubmitBundleWiresCopy(t *testing.T) {
	source := readRepoFile(t, filepath.Join("web", "ts", "public_submit.ts"))
	bundle := readRepoFile(t, filepath.Join("static", "js", "public_submit.js"))
	for _, needle := range []string{
		`copyText`,
		`textContent`,
		`data-copy-title`,
		`data-copy-body`,
		`data-public-copy-text`,
		`data-public-actions`,
		`data-public-copy-hint`,
		`hidden = false`,
		`pageshow`,
	} {
		if !strings.Contains(source, needle) {
			t.Errorf("public_submit.ts does not contain %q", needle)
		}
		if !strings.Contains(bundle, needle) {
			t.Errorf("the compiled public submission bundle does not contain %q", needle)
		}
	}
	// The capability URL is a write capability. It must never be an attribute or a copy target on
	// this anonymous page.
	for _, needle := range []string{`/p/`, `data-share-address`, `data-copy-url`, `innerHTML`} {
		if strings.Contains(source, needle) {
			t.Errorf("public_submit.ts must not carry the capability URL: %q", needle)
		}
		if strings.Contains(bundle, needle) {
			t.Errorf("the compiled public submission bundle must not carry the capability URL: %q", needle)
		}
	}
}

// TestPublisherForbidsSubmissionRoutes ensures no future template can publish a capability URL as a
// link on the reader's site. Today the static output contains none; this pins the validator rule.
func TestPublisherForbidsSubmissionRoutes(t *testing.T) {
	source := readRepoFile(t, filepath.Join("internal", "publish", "validate.go"))
	for _, path := range []string{`"/s/"`, `"/p/"`} {
		if !strings.Contains(source, path) {
			t.Errorf("the publish validator does not forbid %s", path)
		}
	}
}

// TestGuestAutosaveCarriesTheBranch pins the browser-path fix: a FormData built from nothing drops
// the form's hidden fields, so the branch has to be copied explicitly into the autosave body.
func TestGuestAutosaveCarriesTheBranch(t *testing.T) {
	for _, file := range []string{
		filepath.Join("web", "ts", "guest.ts"),
		filepath.Join("static", "js", "guest.js"),
	} {
		body := readRepoFile(t, file)
		if !strings.Contains(body, `"branch"`) || !strings.Contains(body, `[data-guest-branch]`) {
			t.Errorf("%s does not include the selected branch in autosave", file)
		}
	}
}

// TestFocusModeSaveClosesTheOverlay pins the intent of the Focus Mode save: the button says so,
// and the bundle closes the dialog only after the response has been swapped into it.
func TestFocusModeSaveClosesTheOverlay(t *testing.T) {
	markup := readRepoFile(t, filepath.Join("templ", "editor.templ"))
	if !strings.Contains(markup, "Save &amp; close") {
		t.Error("the Focus Mode save button does not say it closes")
	}
	bundle := readRepoFile(t, filepath.Join("static", "js", "editor.js"))
	for _, needle := range []string{"htmx:afterSwap", "result-fullscreen"} {
		if !strings.Contains(bundle, needle) {
			t.Errorf("editor bundle does not contain %q", needle)
		}
	}
}

// TestEditorFocusRestoreIsInsideTheBundle pins the CSP-safe replacement for hx-on: the markup must
// no longer rely on inline handlers, and the first-party editor bundle must wire htmx:afterRequest.
func TestEditorFocusRestoreIsInsideTheBundle(t *testing.T) {
	markup := readRepoFile(t, filepath.Join("templ", "editor.templ"))
	if strings.Contains(markup, "hx-on") {
		t.Error("editor still uses hx-on, which CSP blocks")
	}
	bundle := readRepoFile(t, filepath.Join("static", "js", "editor.js"))
	for _, needle := range []string{"htmx:afterRequest", "after-request"} {
		if strings.Contains(bundle, needle) {
			return
		}
	}
	t.Error("editor bundle does not wire htmx:afterRequest for focus restore")
}

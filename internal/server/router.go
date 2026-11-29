package server

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"github.com/divijg19/Verse/internal/database"
	"github.com/divijg19/Verse/internal/handlers"
	"github.com/divijg19/Verse/internal/linktoken"
	"github.com/divijg19/Verse/internal/services"
)

// securityHeaders are applied to every response.
//
// The CSP permits inline styles because the templates carry inline <style>, but script-src is
// 'self' only: no inline scripts, no event-handler attributes, no nonce and no hash. All browser
// code is a first-party bundle from web/ts. TestContentSecurityPolicyMatchesTheMarkup checks that
// the served markup obeys this header, including the guest editor.
//
// RequestTimeout bounds any single request, whatever it is doing. It is the ceiling on how long
// anything in this service can hold a scarce resource, so it is a named constant rather than a
// literal: HealthPingTimeout exists to stay well under it, and that relationship is asserted by a
// test.
const RequestTimeout = 30 * time.Second

const securityHeaders = "default-src 'self'; " +
	"script-src 'self'; " +
	"style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data:; " +
	"font-src 'self'; " +
	"connect-src 'self'; " +
	"form-action 'self'; " +
	"frame-ancestors 'none'; " +
	"base-uri 'none'"

// healthPingTimeout bounds the database check behind /health.
//
// Deliberately far shorter than the router's 30s request timeout, and the reason is the connection
// pool rather than the probe. The pool holds five connections by default, Render probes roughly every
// five seconds, and pgx holds a connection for the whole of a Ping. Inheriting the request timeout
// therefore allowed up to six probes to be in flight against five connections: if the database was
// slow but alive -- a Neon compute resuming, added latency -- every application query would then
// block waiting for a connection and be killed by the same 30s timeout, turning a slow database into
// a total outage. Before this endpoint consulted the database at all, that mode did not exist.
//
// 1500ms is a quarter of the platform's own five-second check window, so a ping slower than this was
// already a failed check. Holding a scarce connection for six times that bought nothing.
//
// Exported so a test can pin the relationship against RequestTimeout. Asserting it through timing
// alone would be a slow, flaky test that eventually gets deleted, and the relationship is the whole
// point of the constant.
const HealthPingTimeout = 1500 * time.Millisecond

// healthHandler answers the platform's liveness probe, and reports readiness rather than merely
// liveness.
//
// The distinction is the point. Before this consulted the database it returned 200 unconditionally,
// so a total Postgres outage left the platform polling a service it could not serve: no restart, no
// alert, and a log full of reassuring 200s.
func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")

	// The probe's own deadline, not the request's. See healthPingTimeout.
	ctx, cancel := context.WithTimeout(r.Context(), HealthPingTimeout)
	defer cancel()

	if err := database.Ping(ctx); err != nil {
		// #nosec G706 -- request-derived; sanitized as in refuseRequest. The error is included
		// because it is the only place the connection failure is recorded.
		log.Printf("health: database unreachable (request %s): %v", // #nosec G706
			sanitizeLogValue(requestIDFrom(r)), err)
		w.WriteHeader(http.StatusServiceUnavailable)
		if r.Method == http.MethodGet {
			// The reason is logged but not returned. /health is unauthenticated, and a connection
			// error carries the database host and user, which is reconnaissance for anyone who can
			// reach the probe.
			writeHealthBody(w, "unavailable")
		}
		return
	}

	w.WriteHeader(http.StatusOK)

	if r.Method == http.MethodGet {
		writeHealthBody(w, "ok")
	}
}

// writeHealthBody writes the probe's body, recording a short write rather than discarding it.
func writeHealthBody(w http.ResponseWriter, body string) {
	if _, err := w.Write([]byte(body)); err != nil {
		// The platform probe has already received its status line; a short write is not actionable,
		// but it is still worth recording.
		log.Printf("health response write: %v", err)
	}
}

// notFoundHandler returns a plain response for unknown routes. Without this, a mistyped
// authenticated path would render chi's default text body inside the application shell.
func notFoundHandler(w http.ResponseWriter, r *http.Request) {
	http.Error(w, "not found", http.StatusNotFound)
}

// methodNotAllowedHandler returns a plain response for unsupported methods.
func methodNotAllowedHandler(w http.ResponseWriter, r *http.Request) {
	http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
}

// inboundRequestIDMiddleware bounds the caller's X-Request-Id before anything else reads it.
//
// This runs before middleware.RequestID, and that ordering is the whole point. RequestID honors an
// inbound value verbatim, and from there the value reaches two places: chi's request logger, which
// writes it into the log line, and the response header below. Sanitizing on the way out would have
// bounded only the response and left the log forgeable -- a caller could write arbitrary text into
// this service's logs, which is worse than having no log at all because the result gets trusted
// during exactly the incident where trusting it is tempting.
//
// Sanitizing once, here, means the two surfaces cannot disagree about what the value is. The
// cost is that a caller sending an over-long ID gets a truncated one back, which is the intended
// behavior: the ID exists to correlate, and a correlation handle is not worth a megabyte of
// caller-supplied text.
//
// Rewriting the request header rather than only the context is deliberate, since it is the header
// that chi reads.
func inboundRequestIDMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if id := r.Header.Get(requestIDHeader); id != "" {
			if cleaned := sanitizeHeaderValue(id); cleaned != id {
				r.Header.Set(requestIDHeader, cleaned)
			}
		}
		next.ServeHTTP(w, r)
	})
}

// requestIDHeaderMiddleware copies the request's correlation ID onto the response as X-Request-Id.
//
// Set before the handler runs, because a header written after the status line has been flushed is
// silently dropped. An absent ID is left absent rather than replaced with a placeholder: a client
// that sees a value will quote it, and a fabricated one sends them looking for a request that does
// not exist.
//
// The value needs no further sanitizing -- inboundRequestIDMiddleware has already bounded it on the
// way in -- and this copies what chi resolved, so an inbound ID and a generated one are echoed
// identically.
func requestIDHeaderMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if id := middleware.GetReqID(r.Context()); id != "" {
			w.Header().Set(requestIDHeader, id)
		}
		next.ServeHTTP(w, r)
	})
}

// requestIDHeader is the header carrying the correlation ID, in both directions.
const requestIDHeader = "X-Request-Id"

// maxRequestIDValue bounds a caller-supplied correlation ID.
//
// Generous for a platform request ID and small enough that a caller cannot turn every log line and
// every response into a megabyte of their own text. Separate from maxLoggedHeader, which bounds what
// the application logs: these are different surfaces with different costs, and conflating them would
// either over-truncate the log or under-bound the value at the edge.
const maxRequestIDValue = 200

// sanitizeHeaderValue strips control characters and truncates, for a value that came from a request.
func sanitizeHeaderValue(s string) string {
	cleaned := strings.Map(func(r rune) rune {
		if r < 0x20 || r == 0x7f {
			return -1
		}
		return r
	}, s)
	if len(cleaned) > maxRequestIDValue {
		cleaned = cleaned[:maxRequestIDValue] + "..."
	}
	return cleaned
}

// requestIDFrom returns the request's correlation ID for log lines, or "-" when there is none.
//
// Log output is not a response, so a placeholder is safe here where it would not be in a header.
func requestIDFrom(r *http.Request) string {
	if id := middleware.GetReqID(r.Context()); id != "" {
		return id
	}
	return "-"
}

// securityHeadersMiddleware sets hardening headers on every response.
func securityHeadersMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", securityHeaders)
		h.Set("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
		// HSTS, and the reason it is here rather than merely noted. The session and synchroniser
		// cookies are both Secure, and a browser silently discards a Secure cookie on a page reached
		// over plain HTTP. The symptom is a login that renders and then answers 403 with no
		// explanation, which cost a debugging session before this header was understood to be the
		// fix rather than the diagnosis.
		//
		// HSTS is ignored over plain HTTP by design, so it can only take effect once a request has
		// already arrived over TLS. It does not prevent the first downgrade; it prevents every one
		// after that, which is where the repeated failures come from.
		//
		// One year, and deliberately without includeSubDomains or the preload directive. Both are
		// commitments about other hostnames, and this service is a single host on a platform that
		// serves a wildcard domain; neither belongs to this repository to make.
		h.Set("Strict-Transport-Security", "max-age=31536000")
		// The authoring application is private and must never be cached by a shared proxy.
		h.Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r)
	})
}

// bodyLimitMiddleware caps request body size, removing the unbounded-allocation path.
func bodyLimitMiddleware(max int64) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Body != nil {
				r.Body = http.MaxBytesReader(w, r.Body, max)
			}
			next.ServeHTTP(w, r)
		})
	}
}

// NewRouter builds the HTTP route map used by the Verse authoring application.
//
// The route map is the security boundary. Every authoring surface and every mutating endpoint,
// including all HTMX endpoints, lives inside the authenticated group. Only /health and the static
// asset directory are reachable without a session.
//
// An HTMX request is an ordinary HTTP request and receives no exemption here.
//
// A missing or misconfigured authentication environment is returned as an error rather than
// panicking. Both refuse to start the service, but an error lets the caller emit one clear line
// naming the missing variables, where a panic emits a stack trace from a library function and
// obscures the actual cause. Recovery is to set the variables and redeploy; there is no bypass flag.
func NewRouter() (*chi.Mux, error) {
	authCfg, err := loadAuthConfig()
	if err != nil {
		return nil, err
	}

	cfg := LoadServerConfig()

	// The link token key is derived from the same validated secret that signs sessions, under a
	// distinct domain label. It is injected below rather than read by services: internal/services is
	// a leaf and must not depend on process configuration.
	linkKey := linktoken.Derive(authCfg.secret)

	r := chi.NewRouter()

	// First, so nothing downstream sees an unbounded caller-supplied value. middleware.RequestID
	// honors an inbound X-Request-Id verbatim, and from there the value reaches both the log line
	// and the response.
	r.Use(inboundRequestIDMiddleware)
	r.Use(middleware.RequestID)
	// Echoed onto the response so a client can quote it, and so an application log line can be found
	// in the platform's own request log. middleware.RequestID honors an inbound X-Request-Id, so on
	// Render this is already the platform's identifier rather than one minted here -- which is the
	// only reason the two logs can be joined.
	r.Use(requestIDHeaderMiddleware)
	// middleware.RealIP is deliberately NOT used. It rewrites r.RemoteAddr to the leftmost
	// X-Forwarded-For value, or to True-Client-IP / X-Real-IP, without verifying that the request
	// actually passed through a trusted proxy. chi marks it deprecated for exactly this reason
	// (GHSA-3fxj-6jh8-hvhx, GHSA-rjr7-jggh-pgcp, GHSA-9g5q-2w5x-hmxf). Because the request logger
	// records r.RemoteAddr, enabling it would let any client write an arbitrary address into the
	// logs. The unrewritten peer address is the honest one.
	// Redaction must precede the logger: the logger prints RequestURI, and the private-link entry
	// route carries its capability in that string.
	r.Use(redactRequestURI)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(securityHeadersMiddleware)
	r.Use(bodyLimitMiddleware(cfg.MaxBodyBytes))
	r.Use(middleware.Timeout(RequestTimeout))

	r.NotFound(notFoundHandler)
	r.MethodNotAllowed(methodNotAllowedHandler)

	// Infrastructure. Public by necessity: the platform health probe must reach /health without a
	// session, and the login page needs the stylesheet. Neither exposes content.
	r.MethodFunc(http.MethodGet, "/health", healthHandler)
	r.MethodFunc(http.MethodHead, "/health", healthHandler)

	// An explicitly configured root is validated here, so a deployment that points the variable at
	// something unusable stops with a message naming it rather than serving a 404 for every asset.
	//
	// The default is deliberately not validated, and the asymmetry is worth stating. "static" is
	// resolved against the working directory, so its absence means the process was started from
	// somewhere other than the project root -- which is a normal thing to do with a built binary, and
	// one the allowlist already handles correctly, since an unmatched path 404s whatever the root
	// happens to be. Failing on it would make NewRouter depend on the filesystem for a reason that has
	// nothing to do with routing, which is exactly the coupling several callers here do not expect.
	assetRoot := "static"
	if configured := os.Getenv("VERSE_STATIC_DIR"); configured != "" {
		assetRoot = configured
		// #nosec G703 -- the value is the operator's own configuration, read once at startup, and this
		// stat is the validation rather than a use. It is not request-derived: nothing a client sends
		// reaches this line, and the handler below never concatenates a request path onto a root --
		// it looks the request up in a map built from staticAssets, whose values are joined here.
		//
		// The check is worth its own failure modes, which are the two a misconfigured deployment
		// actually produces: a path that does not exist, and a path that is a file. Both are reported
		// by name, because a running service whose every asset 404s is a silent failure and a message
		// naming the variable is the whole value of checking.
		info, err := os.Stat(assetRoot)
		switch {
		case err != nil:
			return nil, fmt.Errorf("VERSE_STATIC_DIR %q is not readable: %w", assetRoot, err)
		case !info.IsDir():
			return nil, fmt.Errorf("VERSE_STATIC_DIR %q is not a directory", assetRoot)
		}
	}
	r.Handle("/static/*", staticHandler(assetRoot))

	// Authentication surface. Reachable without a session, and rate-limited only by the edge.
	r.Get("/login", loginPageHandler(authCfg))
	r.Post("/login", loginSubmitHandler(authCfg))

	// Private links. The entry route is public by necessity: the recipient has no author session.
	// The raw token is exchanged here for a signed, one-work, eight-hour guest session, and the
	// browser is redirected to /guest/edit so the token leaves the address bar. The issuer is
	// injected by this layer because the signing secret belongs here, not in the handlers package.
	//
	// Both surfaces carry no-store and noindex: a draft shown through a link is not a publication.
	privateLinkEntry := guestHeadersMiddleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ctx := handlers.WithGuestSessionIssuer(r.Context(), func(w http.ResponseWriter, r *http.Request, session services.PrivateLinkSession) error {
			guest, err := newGuestSession(session.LinkID, session.PoemID, session.ExpiresAt)
			if err != nil {
				return err
			}
			return authCfg.issueGuestSession(w, guest)
		})
		handlers.PrivateLinkEntryHandler(w, r.WithContext(ctx))
	}))
	r.Get("/s/{token}", http.HandlerFunc(guestRateLimit(authCfg, "entry", guestEntryLimit)(
		http.HandlerFunc(privateLinkEntry.ServeHTTP)).ServeHTTP))

	// The guest's own limited surface. It is guarded by the guest cookie, never by the author
	// session: the two credentials are different cookie names, paths, and signing domains, and
	// neither grants access to the other's routes.
	r.Route("/guest", func(guest chi.Router) {
		guest.Use(guestHeadersMiddleware)
		guest.Use(guestRateLimit(authCfg, "editor", guestEditorLimit))
		guest.Group(func(scoped chi.Router) {
			scoped.Use(requireGuest(authCfg))
			scoped.Use(requireGuestCSRF(authCfg))
			scoped.Get("/edit", handlers.GuestEditorHandler)
			scoped.Post("/draft", handlers.GuestDraftHandler)
			scoped.Post("/propose", handlers.GuestProposalHandler)
		})
	})

	// Public submission links. Unauthenticated by design: the token in the URL is the capability.
	// The group is isolated from guest and author routes and carries the same privacy headers.
	r.Route("/p", func(public chi.Router) {
		public.Use(guestHeadersMiddleware)
		public.Use(guestRateLimit(authCfg, "public", guestEntryLimit))
		public.Get("/{token}", http.HandlerFunc(handlers.PublicSubmitHandler))
		public.Post("/{token}/submit", http.HandlerFunc(handlers.PublicSubmitPOSTHandler))
	})

	// The authoring application. Everything below requires a valid session.
	r.Group(func(priv chi.Router) {
		priv.Use(requireAuth(authCfg))
		priv.Use(requireCSRF(authCfg))
		priv.Use(func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				next.ServeHTTP(w, r.WithContext(linktoken.WithKey(r.Context(), linkKey)))
			})
		})

		priv.Post("/logout", logoutHandler)

		// Primary surfaces.
		priv.Get("/", handlers.DashboardHandler)
		priv.Get("/dashboard", handlers.DashboardHandler)
		priv.Get("/editor", handlers.EditorHandler)
		priv.Get("/caelum", handlers.CaelumHandler)
		priv.Get("/library", handlers.LibraryHandler)
		priv.Get("/share", handlers.ShareHandler)
		// One work's share data for the picker. It returns the body of a single work, so it stays
		// inside the authenticated group like every other read of work text.
		priv.Get("/share/work/{id}", handlers.ShareWorkHandler)
		// Public suggestions are read separately: they can be large, and the work payload above is
		// fetched on every picker change and link mutation. Still authenticated, like all work text.
		priv.Get("/share/work/{id}/submissions", handlers.ShareWorkSubmissionsHandler)
		// Private links mint and revoke capabilities to edit one work. They are mutations despite
		// living on the Share screen, so CSRF applies to both.
		priv.Post("/share/link", handlers.ShareLinkHandler)
		priv.Post("/share/link/new", handlers.ShareLinkNewHandler)
		priv.Post("/share/link/revoke", handlers.ShareLinkRevokeHandler)
		priv.Post("/share/public-link", handlers.SharePublicLinkHandler)
		priv.Post("/share/public-link/rotate", handlers.SharePublicLinkRotateHandler)
		priv.Post("/share/public-link/revoke", handlers.SharePublicLinkRevokeHandler)
		// Applying a guest's suggestion is an ordinary edit of the author's draft.
		priv.Post("/poem/proposal/apply", handlers.ShareProposalApplyHandler)

		// Work and editor routes.
		priv.Get("/poems", handlers.PoemsHandler)
		priv.Get("/poem/{id}", handlers.PoemViewHandler)
		priv.Get("/editor/{id}", handlers.EditorEditHandler)

		// Work lifecycle endpoints.
		priv.Post("/poem", handlers.SavePoemHandler)
		priv.Post("/poem/update", handlers.UpdatePoemHandler)
		priv.Post("/poem/delete", handlers.DeletePoemHandler)
		// The writer is captured at registration time so NewRouter stays argument-free; main opens
		// both pools before building the router. Using the global serving pool here would defeat R24.
		priv.Post("/poem/publish", handlers.PublishPoemHandler(database.PublicationPool))
		// History and restore. The route sits inside the authenticated group like every other
		// mutation, and the retained versions are as sensitive as the work itself.
		priv.Get("/poem/{id}/history", handlers.PoemHistoryHandler)
		priv.Post("/poem/restore", handlers.RestorePoemVersionHandler)

		// The recycle, and undelete. deleted_at was a one-way trip before this: the row survived,
		// so an accidental deletion was recoverable by hand in SQL and by no other means.
		priv.Get("/recycle", handlers.PoemTrashHandler)

		// The whole body of work, as a download. Inside the authenticated group: serving this
		// publicly would publish the entire library, which is the opposite of this service's
		// purpose. A GET, and safe as one, because it changes nothing.
		priv.Get("/export", handlers.ExportHandler)
		priv.Head("/export", handlers.ExportHandler)
		priv.Post("/poem/undelete", handlers.RestoreDeletedPoemHandler)

		// Optional prompt endpoint.
		priv.Get("/prompt", handlers.PromptHandler)
	})

	return r, nil
}

// staticAssets is every file this application serves, and the completeness of the list is the point.
//
// It replaces an http.FileServer over the asset directory, which had three exposures and no test
// could see them:
//
//   - A request for a directory returned a listing, so an unauthenticated visitor was told the exact
//     asset layout by asking for /static/, /static/js/ or /static/css/.
//   - /static/js/VENDOR.md and /static/js/VENDOR.sha256 were served, disclosing the vendored library's
//     version, license and digest to anyone.
//   - VERSE_STATIC_DIR was honored as given. Pointed at "." -- a plausible mistake -- the same
//     handler would have served /static/.env.
//
// An allowlist removes all three at once, and it removes the third structurally rather than by
// checking: a request is either one of these exact strings or it is not served, so no traversal,
// no symlink and no misconfigured root can reach a file that is not named here. The path is never
// joined onto the root and then validated afterwards; it is matched, and only then opened.
//
// Three files in the asset directory are deliberately absent. input.css is a build input, not an
// asset, and publishing it tells a reader which stylesheet framework and version produced the page.
// VENDOR.md and VENDOR.sha256 exist to be read by a human doing a supply-chain check, which is not
// the same thing as being served to a browser.
//
// Adding an asset means adding it here, and the test in tests/static_allowlist_test.go fails on any file
// under static/ that is neither listed nor explicitly excluded, so this list cannot drift from the
// directory without someone being told.
//
// The values are relative to the asset root and are resolved against it once, at router
// construction, into the map the handler consults. The handler therefore never concatenates anything
// from a request with anything from the filesystem: a request supplies a key, and the value that
// comes back was written in this file. That is what makes traversal impossible rather than unlikely,
// and it is also why the linter's path-traversal analysis has nothing to follow.
var staticAssets = map[string]string{
	"css/output.css":      "css/output.css",
	"js/editor.js":        "js/editor.js",
	"js/guest.js":         "js/guest.js",
	"js/htmx.min.js":      "js/htmx.min.js",
	"js/navigation.js":    "js/navigation.js",
	"js/public_submit.js": "js/public_submit.js",
	"js/share.js":         "js/share.js",
}

// staticHandler serves the asset directory, and only the assets named in staticAssets.
//
// The path is resolved against the process working directory, which the Dockerfile pins explicitly to
// /app. Embedding with go:embed was rejected: it would force the generated stylesheet to exist at
// compile time, coupling "go build" to the Tailwind step and breaking "go run" when the artifact is
// absent.
func staticHandler(root string) http.Handler {
	allowed := make(map[string]string, len(staticAssets))
	for name, rel := range staticAssets {
		allowed[name] = filepath.Join(root, rel)
	}

	return http.StripPrefix("/static/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Only reads are meaningful. A static asset has no side effect, and refusing the rest keeps
		// the surface exactly as small as the allowlist already makes it.
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}

		// StripPrefix has already removed the mount point. Leading slashes are trimmed so that the
		// comparison is against the same form staticAssets uses, and the result is matched against a
		// fixed set -- not cleaned, not joined and then checked. Nothing derived from the request
		// reaches the filesystem unless it is one of these strings.
		name := strings.TrimPrefix(r.URL.Path, "/")
		file, ok := allowed[name]
		if !ok {
			// Not 403: the caller is not forbidden from a thing that exists, and saying so would
			// confirm which assets are deployed.
			http.NotFound(w, r)
			return
		}

		// Static assets are revalidated on every request rather than held in a cache.
		//
		// The author side serves its assets from fixed, unhashed URLs: /static/js/editor.js and
		// /static/css/output.css. A long-lived cache on those URLs means a browser that loaded the
		// site before a deploy keeps running the previous release's script and stylesheet, so a
		// fix that has already shipped appears to have done nothing. The Focus Mode close control
		// stayed broken for a day after its fix was deployed, because the browser was still
		// running the older script.
		//
		// http.ServeFile sets Last-Modified and answers a matching If-Modified-Since with 304, so
		// revalidation costs one request and no body. Caching these for any longer would need
		// content-hashed filenames to be safe, and the author side has none.
		w.Header().Set("Cache-Control", "no-cache")
		http.ServeFile(w, r, file)
	}))
}

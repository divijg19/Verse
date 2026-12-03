package handlers

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/divijg19/Verse/internal/linktoken"
	"github.com/divijg19/Verse/internal/origin"
	"github.com/divijg19/Verse/internal/presenters"
	"github.com/divijg19/Verse/internal/services"
	"github.com/divijg19/Verse/templ"
)

// The maximum number of works the Share picker offers.
//
// The picker is for sharing a work, not for browsing the library -- that is what the Library screen
// is for. A bounded list keeps the page light and keeps the action on its purpose.
const shareWorkLimit = 100

// A single submission can be 200,000 runes. Keep each overlay request and render bounded.
const shareSubmissionLimit = 20

// ShareHandler renders the Share surface and supports HTMX partial responses.
//
// The picker sends work titles, identifiers, and link presence. The work body and capability URLs
// are fetched only by the action that needs them.
func ShareHandler(w http.ResponseWriter, r *http.Request) {
	works, err := services.ListPoems(r.Context(), shareWorkLimit, 0)
	if err != nil {
		fail500(w, r, "failed to list works for sharing", err)
		return
	}

	ids := make([]string, 0, len(works))
	for _, poem := range works {
		ids = append(ids, poem.ID)
	}
	private, public, linkErr := services.ShareLinkPresence(r.Context(), ids)
	if linkErr != nil {
		log.Printf("failed to read Share picker link presence: %v", linkErr)
	}
	options := make([]templ.ShareWorkOption, 0, len(works))
	for _, poem := range works {
		options = append(options, templ.ShareWorkOption{
			ID:             poem.ID,
			Title:          presenters.WorkTitle(poem.Content, presenters.TitleWidthWide),
			Published:      poem.PublishedAt != nil,
			HasPrivateLink: private[poem.ID],
			HasPublicLink:  public[poem.ID],
			LinkStateKnown: linkErr == nil,
		})
	}

	renderSurface(w, r, "share", templ.Share(options, shareAddress() != ""))
}

// ShareWorkHandler returns one work's share data as JSON.
//
// It exists because the actions need the body and the public address, and neither belongs in the
// picker's markup: the body is the author's work verbatim, and embedding every body would put a copy
// of the whole library into a page that is meant to hold a list of names.
func ShareWorkHandler(w http.ResponseWriter, r *http.Request) {
	id, ok := requirePathWorkID(w, r)
	if !ok {
		return
	}

	poem, err := services.GetPoem(r.Context(), id)
	if err != nil {
		writePoemFetchError(w, r, id, err)
		return
	}

	state, err := services.PublicationState(r.Context(), id)
	if err != nil {
		writePoemFetchError(w, r, id, err)
		return
	}

	// Without PUBLIC_BASE_URL there is no reader origin to build an absolute address on. Returning a
	// relative /w/... used to make Copy Link hand out a path the clipboard could not resolve; leaving
	// it empty lets the client say the address is not configured instead.
	baseURL := shareAddress()
	address := ""
	if state.Published && baseURL != "" {
		address = baseURL + "/w/" + poem.ID + "/"
	}
	publicAddressConfigured := baseURL != ""

	published := ""
	if state.PublishedAt != nil {
		published = state.PublishedAt.UTC().Format("2006-01-02")
	}

	// The authoring origin builds both submission links. It is request-derived (or set by
	// VERSE_AUTHOR_BASE_URL), never PUBLIC_BASE_URL, which names the reader and has no /s or /p route.
	// A bad host means no Copy buttons, not a failed share payload.
	authorBase, originErr := origin.FromRequest(r)
	if originErr != nil {
		authorBase = ""
	}
	linkKey, _ := linktoken.KeyFrom(r.Context())

	view := r.URL.Query().Get("view")
	var links []templ.PrivateLinkView
	if view == "" || view == "private" {
		links, err = privateLinkViews(r.Context(), linkKey, authorBase, id)
		if err != nil {
			log.Printf("failed to list private links for %s: %v", id, err) // #nosec G706 -- validated UUID
		}
	}

	var publicLinks []templ.PublicLinkView
	if view == "" || view == "public" {
		publicLinks, err = publicLinkViews(r.Context(), linkKey, authorBase, id, state.Published)
		if err != nil {
			log.Printf("failed to list public links for %s: %v", id, err) // #nosec G706 -- validated UUID
		}
	}

	body := ""
	if view != "private" && view != "public" {
		body = presenters.BodyWithoutTitle(poem.Content)
	}
	out := struct {
		Title                   string                  `json:"title"`
		Body                    string                  `json:"body"`
		Address                 string                  `json:"address"`
		Published               string                  `json:"published"`
		IsPublished             bool                    `json:"isPublished"`
		PublicAddressConfigured bool                    `json:"publicAddressConfigured"`
		Links                   []templ.PrivateLinkView `json:"links"`
		PublicLinks             []templ.PublicLinkView  `json:"publicLinks"`
	}{
		Title:                   presenters.WorkTitle(poem.Content, presenters.TitleWidthWide),
		Body:                    body,
		Address:                 address,
		Published:               published,
		IsPublished:             state.Published,
		PublicAddressConfigured: publicAddressConfigured,
		Links:                   links,
		PublicLinks:             publicLinks,
	}

	writeJSONNoStore(w, out)
}

// ShareWorkSubmissionsHandler returns one page of the work's public suggestions, newest first.
//
// This is a separate endpoint because a submission can be 200,000 runes. Large text is fetched
// only while the public manager is open. The two submission reads
// degrade independently: a failure returns an empty list with unavailable set, not an error, so the
// rest of the Share screen keeps working and the overlay can say what happened. A missing work still
// returns a normal 404 through writePoemFetchError.
func ShareWorkSubmissionsHandler(w http.ResponseWriter, r *http.Request) {
	id, ok := requirePathWorkID(w, r)
	if !ok {
		return
	}
	if _, err := services.GetPoem(r.Context(), id); err != nil {
		writePoemFetchError(w, r, id, err)
		return
	}

	before := r.URL.Query().Get("before")
	if before != "" {
		var valid bool
		if before, valid = parseWorkID(before); !valid {
			http.Error(w, "invalid suggestion cursor", http.StatusBadRequest)
			return
		}
	}
	recent, recentErr := services.ListPublicSubmissionsPage(r.Context(), id, before, shareSubmissionLimit+1)
	if errors.Is(recentErr, services.ErrNotFound) {
		http.Error(w, "invalid suggestion cursor", http.StatusBadRequest)
		return
	}
	if recentErr != nil {
		log.Printf("failed to list public submissions for %s: %v", id, recentErr) // #nosec G706 -- validated UUID
	}
	nextBefore := ""
	if len(recent) > shareSubmissionLimit {
		recent = recent[:shareSubmissionLimit]
		nextBefore = recent[len(recent)-1].ID
	}
	counts, countErr := services.CountPublicSubmissionsByLink(r.Context(), id)
	if countErr != nil {
		log.Printf("failed to count public submissions for %s: %v", id, countErr) // #nosec G706 -- validated UUID
	}
	total := 0
	for _, count := range counts {
		total += count
	}

	writeJSONNoStore(w, struct {
		Submissions []templ.PublicSubmissionView `json:"submissions"`
		Total       int                          `json:"total"`
		Unavailable bool                         `json:"unavailable"`
		NextBefore  string                       `json:"nextBefore"`
	}{
		Submissions: publicSubmissionViews(recent),
		Total:       total,
		Unavailable: recentErr != nil || countErr != nil,
		NextBefore:  nextBefore,
	})
}

// publicSubmissionViews maps stored submissions for both the History surface and the Share
// overlay. One projection keeps the two read-only surfaces from drifting when a field is added.
func publicSubmissionViews(submissions []services.PublicSubmission) []templ.PublicSubmissionView {
	views := make([]templ.PublicSubmissionView, 0, len(submissions))
	for _, submission := range submissions {
		views = append(views, templ.PublicSubmissionView{
			ID:        submission.ID,
			LinkID:    submission.LinkID,
			GuestName: submission.GuestName,
			Content:   submission.Content,
			CreatedAt: submission.CreatedAt,
		})
	}
	return views
}

// publicLinkViews maps public links and their submission counts for the Share screen.
//
// Recoverability is computed even when no URL can be emitted, so a legacy row or a rotated key is
// reported as unrecoverable rather than being mistaken for a revoked or unpublished link.
func publicLinkViews(ctx context.Context, key linktoken.Key, base, poemID string, published bool) ([]templ.PublicLinkView, error) {
	links, err := services.ListPublicLinks(ctx, poemID)
	if err != nil {
		return nil, err
	}
	counts, countErr := services.CountPublicSubmissionsByLink(ctx, poemID)
	if countErr != nil {
		log.Printf("failed to count public submissions for %s: %v", poemID, countErr) // #nosec G706 -- validated UUID
	}
	views := make([]templ.PublicLinkView, 0, len(links))
	for _, link := range links {
		revoked := link.RevokedAt != nil
		recoverable := false
		var token string
		if link.TokenSeed.Valid {
			token, err = linktoken.Recover(key, linktoken.Public, link.TokenSeed.String, link.TokenHash)
			recoverable = err == nil
		}
		state := linkState(revoked, false, published, recoverable)

		url := ""
		if state == templ.LinkStateActive && base != "" {
			url = linkURL(base, token, publicLinkPath)
		}
		var count *int
		if countErr == nil {
			value := counts[link.ID]
			count = &value
		}
		views = append(views, templ.PublicLinkView{
			ID:              link.ID,
			PoemID:          link.PoemID,
			CreatedAt:       link.CreatedAt,
			Revoked:         revoked,
			SubmissionCount: count,
			State:           string(state),
			Copyable:        url != "",
			URL:             url,
		})
	}
	return views, nil
}

package handlers

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"

	"github.com/divijg19/Verse/internal/push"
	"github.com/divijg19/Verse/internal/services"
	"github.com/divijg19/Verse/templ"
)

// PublishPoemHandler publishes a work, or takes it back off the public site.
//
// The two are one route with a flag rather than two routes, because they are one decision: a work
// is either on the public site or it is not, and the author is toggling that state.
//
// The response is the work's own screen, re-rendered, so the state the author sees afterwards is
// the state that was stored. That matters here in a way it does not elsewhere: the difference
// between "published" and "not published" is the difference between a reader seeing a work and not
// seeing it, and the author should not have to reload to find out which happened.
func PublishPoemHandler(w http.ResponseWriter, r *http.Request) {
	id, ok := requireFormWorkID(w, r)
	if !ok {
		return
	}

	publish, ok := requirePublishFlag(w, r)
	if !ok {
		return
	}

	if publish {
		if err := services.PublishPoem(r.Context(), id); err != nil {
			writePublishError(w, r, id, err)
			return
		}
	} else {
		if err := services.UnpublishPoem(r.Context(), id); err != nil {
			writePublishError(w, r, id, err)
			return
		}
	}

	// The database change is committed. A failed artifact write leaves the reader site on its
	// previous export; a successful write can still be picked up if the dispatch fails.
	artifactErr := requestPublicSite(r.Context())

	state, err := services.PublicationState(r.Context(), id)
	if err != nil {
		writePublishError(w, r, id, err)
		return
	}

	poem, err := services.GetPoem(r.Context(), id)
	if err != nil {
		writePoemFetchError(w, r, id, err)
		return
	}

	view := toPoemView(poem)
	view.Published = state.Published
	view.PublishedAt = state.PublishedAt
	view.PublicArtifactFailed = artifactErr != nil

	renderSurface(w, r, "library", templ.PoemViewContent(r.Context(), view))
}

// requestPublicSite reports whether the artifact was written, not whether deployment has finished.
func requestPublicSite(ctx context.Context) error {
	cfg, err := push.ConfigFromEnv(push.WriteTokenVar)
	if err == nil {
		err = cfg.Configured()
	}
	if err == nil {
		writeCtx, cancel := context.WithTimeout(ctx, push.Timeout)
		defer cancel()
		err = push.PublishSite(writeCtx, cfg)
	}
	if err != nil {
		log.Printf("the public artifact could not be updated: %v", err)
		return err
	}
	log.Print("the public artifact was updated")
	return nil
}

// requirePublishFlag reads the publish flag from the form.
//
// The flag is "1" or "0" rather than two form fields, because a form with a field that is present
// when it means one thing and absent when it means another is a form that has to be read in two
// different ways depending on what the browser sent.
func requirePublishFlag(w http.ResponseWriter, r *http.Request) (bool, bool) {
	switch r.FormValue("publish") {
	case "1":
		return true, true
	case "0":
		return false, true
	default:
		http.Error(w, "missing or malformed publish flag", http.StatusBadRequest)
		return false, false
	}
}

// writePublishError answers a publication that did not happen.
//
// The two failures the author can cause are told apart. A work in the recycle bin cannot be
// published, and the author needs to know that is why rather than being told the work was not
// found: restoring it is a different action from correcting a link.
func writePublishError(w http.ResponseWriter, r *http.Request, id string, err error) {
	if errors.Is(err, services.ErrNotFound) {
		writeMissingWork(w, r, id, "failed to change the publication state", err)
		return
	}

	if errors.Is(err, services.ErrNotPublishable) {
		http.Error(w, "this work is in the recycle bin, so it cannot be published", http.StatusConflict)
		return
	}

	fail500(w, r, "failed to change the publication state", fmt.Errorf("change the publication state for %s: %w", id, err))
}

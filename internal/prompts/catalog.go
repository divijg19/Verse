// Package prompts keeps the author exercises out of the public reader.
package prompts

import (
	_ "embed"
	"encoding/json/v2"
	"math/rand/v2"
)

//go:embed exercises.json
var exercises string

// Catalog supplies Caelum's data attribute. templ escapes it as ordinary text.
func Catalog() string { return exercises }

var concepts = func() []string {
	var catalog map[string]map[string][]string
	if err := json.Unmarshal([]byte(exercises), &catalog); err != nil {
		panic(err)
	}
	var pool []string
	for _, group := range catalog["Concepts"] {
		pool = append(pool, group...)
	}
	return pool
}()

// RandomConcept serves the basic HTMX action without the enhanced controls.
func RandomConcept() string {
	return concepts[rand.IntN(len(concepts))] // #nosec G404 -- creative selection, not a secret.
}

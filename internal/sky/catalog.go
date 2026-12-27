// Package sky supplies the author-only star field on Caelum.
package sky

import _ "embed"

//go:embed stars.csv
var stars string

// Catalog holds right ascension, declination and visual magnitude.
func Catalog() string { return stars }

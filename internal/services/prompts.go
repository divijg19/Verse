package services

import "github.com/divijg19/Verse/internal/prompts"

// RandomPrompt draws a concept for the HTMX fallback and local prompt demo.
func RandomPrompt() string {
	return prompts.RandomConcept()
}

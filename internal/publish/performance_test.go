package publish_test

import (
	"fmt"
	"testing"

	"github.com/divijg19/Verse/internal/publish"
	views "github.com/divijg19/Verse/templ"
)

func BenchmarkPublication(b *testing.B) {
	for _, n := range []int{24, 1000} {
		works := make([]views.PublicWork, n)
		sample := sampleWorks()[0]
		for i := range works {
			work := sample
			work.ID = fmt.Sprintf("10000000-0000-4000-8000-%012d", i)
			work.Path = "/w/" + work.ID
			works[i] = work
		}
		opts := testOptions()
		opts.BaseURL += "/verse"
		files, err := publish.Render(works, opts)
		if err != nil {
			b.Fatal(err)
		}
		b.Run(fmt.Sprintf("render/%d", n), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				if _, err := publish.Render(works, opts); err != nil {
					b.Fatal(err)
				}
			}
		})
		b.Run(fmt.Sprintf("validate/%d", n), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				if err := publish.Validate(files, opts.BaseURL); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
}

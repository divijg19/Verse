package export

import (
	"strings"
	"testing"
	"time"
)

func BenchmarkArchiveWriters(b *testing.B) {
	now := time.Unix(1700000000, 0).UTC()
	text := strings.Repeat("September cloud\n", 64)
	doc := Document{Format: Format, Version: FormatVersion, ExportedAt: now, Poems: make([]Poem, 1000)}
	for i := range doc.Poems {
		doc.Poems[i] = Poem{Content: text, CreatedAt: now, Versions: []Version{{Content: text, RecordedAt: now}, {Content: text, RecordedAt: now}}}
	}
	for _, writer := range []Writer{JSON{}, Markdown{}} {
		b.Run(writer.FileExtension(), func(b *testing.B) {
			b.ReportAllocs()
			for b.Loop() {
				if _, err := writer.Write(doc); err != nil {
					b.Fatal(err)
				}
			}
		})
	}
}

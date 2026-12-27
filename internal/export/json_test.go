package export

import (
	"bytes"
	"encoding/json"
	"testing"
	"time"
)

func TestJSONMatchesLegacyExport(t *testing.T) {
	for _, doc := range []Document{{}, {Poems: []Poem{{
		Content:   "<verse> & 星\u2028\u2029\n",
		CreatedAt: time.Date(2026, 1, 1, 0, 0, 0, 123, time.FixedZone("east", 3600)),
	}, {Versions: []Version{}}}}} {
		var buf bytes.Buffer
		legacy := json.NewEncoder(&buf)
		legacy.SetIndent("", "  ")
		legacy.SetEscapeHTML(false)
		if err := legacy.Encode(doc.normalisedToUTC()); err != nil {
			t.Fatal(err)
		}
		got, err := (JSON{}).Write(doc)
		if err != nil || !bytes.Equal(got, bytes.TrimSuffix(buf.Bytes(), []byte("\n"))) {
			t.Fatalf("export changed: %v\n%s\nwant:\n%s", err, got, buf.Bytes())
		}
	}
}

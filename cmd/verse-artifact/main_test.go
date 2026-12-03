package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/divijg19/Verse/internal/push"
)

func TestFetchRequiresDispatchedDigest(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		expect string
		want   string
	}{
		{"matching dispatch", http.StatusOK, "stored", "stored"},
		{"unmatched dispatch", http.StatusOK, "different", "dispatched digest"},
		{"dispatch starts with empty store", http.StatusNotFound, "different", "dispatched digest"},
		{"scheduled run reads current artifact", http.StatusOK, "", "stored"},
		{"scheduled run can skip an empty store", http.StatusNotFound, "", "no published set"},
		{"unauthorized store is not empty", http.StatusUnauthorized, "", "answered 401"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(tc.status)
				_, _ = fmt.Fprint(w, `{"digest":"stored"}`)
			}))
			defer server.Close()

			ctx, cancel := context.WithTimeout(t.Context(), 500*time.Millisecond)
			defer cancel()
			body, digest, err := fetch(ctx, push.Config{
				AccountID: "account", NamespaceID: "namespace", Key: "artifact", APIToken: "local-test",
				APIBase: server.URL,
			}, tc.expect)
			if tc.want == "stored" {
				if err != nil || digest != tc.want || len(body) == 0 {
					t.Fatalf("fetch = %q, %q, %v; want stored artifact", body, digest, err)
				}
				return
			}
			if err == nil || !strings.Contains(err.Error(), tc.want) || body != nil || digest != "" {
				t.Fatalf("fetch = %q, %q, %v; want no artifact and error containing %q", body, digest, err, tc.want)
			}
			if errors.Is(err, push.ErrNotFound) != (tc.status == http.StatusNotFound && tc.expect == "") {
				t.Fatalf("wrong classification for missing artifact: %v", err)
			}
		})
	}
}

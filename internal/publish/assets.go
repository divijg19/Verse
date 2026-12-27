package publish

import (
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"fmt"
	"io/fs"
	"path/filepath"
	"strings"
)

// publicAssets holds the public site's static files. It is embedded so the build command has no
// dependency on the working directory, and so the bytes in the output are the bytes in the source.
//
//go:embed assets/public.css assets/public.js assets/activities.js assets/cosmos.js assets/cosmos.css
var publicAssets embed.FS

// Workers Static Assets applies these rules even when the portfolio gateway is bypassed.
// Only content-addressed assets can be cached across publications.
func readerHeaders(basePath string, assets ...string) []byte {
	headers := `/*
  Content-Security-Policy: default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
`
	for _, asset := range assets {
		headers += basePath + asset + "\n  Cache-Control: public, max-age=31536000, immutable\n"
	}
	return []byte(headers)
}

// publicAsset returns the content-addressed path and bytes of one embedded asset.
//
// Hashing the bytes rather than naming the file public.css makes every build's reference and file
// agree even when the stylesheet changes, without a manifest step or a runtime lookup. The hash is
// taken over the exact bytes written, so two builds with the same source cannot disagree.
func publicAsset(name string) (path string, body []byte, err error) {
	bytes, err := fs.ReadFile(publicAssets, "assets/"+name)
	if err != nil {
		return "", nil, fmt.Errorf("read the embedded public %s: %w", name, err)
	}

	sum := sha256.Sum256(bytes)
	ext := filepath.Ext(name)
	return "/assets/" + strings.TrimSuffix(name, ext) + "." + hex.EncodeToString(sum[:])[:12] + ext, bytes, nil
}

// publicStylesheet returns the public site's stylesheet.
func publicStylesheet() (string, []byte, error) {
	return publicAsset("public.css")
}

// publicScript returns the public site's script.
//
// The reader progressively enhances the complete static site with discovery, preferences,
// archive filters and sharing. Interactive controls stay hidden until their handlers are ready.
//
// The bundle is built from web/ts/public.ts by scripts/build_js.ts and committed, so the publish
// binary needs no TypeScript toolchain and the output is byte-stable.
func publicScript() (string, []byte, error) {
	return publicAsset("public.js")
}

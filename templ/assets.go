package templ

import "context"

type assetKey struct{}

// WithAssetVersions attaches the router's immutable asset manifest to a render.
func WithAssetVersions(ctx context.Context, versions map[string]string) context.Context {
	return context.WithValue(ctx, assetKey{}, versions)
}

func authorAsset(ctx context.Context, name string) string {
	versions, ok := ctx.Value(assetKey{}).(map[string]string)
	path := "/static/" + name
	if version := versions[name]; ok && version != "" {
		return path + "?v=" + version
	}
	return path
}

// Redirects the Worker origin root to the mounted reader, and serves everything else.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      return new Response(null, {
        status: 308,
        headers: { Location: `/verse/${url.search}` },
      });
    }
    return env.ASSETS.fetch(request);
  },
};

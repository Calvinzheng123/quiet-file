// Optional same-origin Cloudflare Worker. Never take a destination from the caller.
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = url.pathname.match(
      /^\/public-chess\/([a-z0-9][a-z0-9_-]{1,48}[a-z0-9])((?:\/stats|\/games\/(?:archives|20\d\d\/(?:0[1-9]|1[0-2])))?)$/,
    );
    if (
      req.method !== "GET" ||
      url.search ||
      !m ||
      url.origin !== env.SITE_ORIGIN
    )
      return new Response(null, { status: 400 });
    for (const key of ["ip:" + req.headers.get("CF-Connecting-IP"), "shared"]) {
      if (!(await env.LIMITER.limit({ key })).success)
        return new Response(null, {
          status: 429,
          headers: { "Retry-After": "60" },
        });
    }
    const res = await fetch("https://api.chess.com/pub/player/" + m[1] + m[2], {
      redirect: "error",
      headers: {
        Accept: "application/json",
        "User-Agent": "QuietFile/1.0 (" + env.SITE_ORIGIN + "/about/)",
      },
    });
    if (!res.ok || !res.headers.get("content-type")?.includes("json"))
      return new Response(null, {
        status: [404, 429].includes(res.status) ? res.status : 502,
        headers: { "Retry-After": res.headers.get("Retry-After") || "60" },
      });
    return new Response(res.body, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};

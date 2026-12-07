// The site's Worker. Static pages are served from dist/ by Cloudflare's asset handling;
// only /api/* runs this code first (see run_worker_first in wrangler.jsonc).
import { handleDiscuss, type Env } from "./discuss";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/discuss") return handleDiscuss(request, env);
    if (pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return env.ASSETS.fetch(request);
  },
};

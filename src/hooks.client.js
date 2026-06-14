import { pb } from "$lib/pocketbase.js";

const PUBLIC_ROUTES = ["/login", "/signup"];

/**
 * Redirects unauthenticated users to /login for guarded routes, and
 * authenticated users away from /login and /signup. Runs on the client
 * before each navigation via the reroute hook.
 * @type {import('@sveltejs/kit').Reroute}
 */
export function reroute({ url }) {
  const isPublic = PUBLIC_ROUTES.includes(url.pathname);
  const authed = pb.authStore.isValid;

  if (!authed && !isPublic) return "/login";
  if (authed && isPublic) return "/";
  return url.pathname;
}

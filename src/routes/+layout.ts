// The dashboard is a client-side app: every page reads from Hadirku API with
// the signed-in user's token, so nothing is rendered on the server.
export const ssr = false;
export const prerender = false;

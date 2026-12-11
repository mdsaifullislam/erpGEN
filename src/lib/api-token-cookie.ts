// Shared constant for the one-time API-token flash cookie. Lives outside the
// server-actions module because Next.js only allows async-function
// exports from server-actions files.
export const NEW_API_TOKEN_COOKIE = 'erpgen_new_api_token';

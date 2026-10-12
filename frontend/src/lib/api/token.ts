/* The access token, kept in this variable only: in memory, never in
   localStorage. A script injected into the page (XSS) can read localStorage,
   so a token stored there can be stolen and used elsewhere. In memory it dies
   with the tab; the session survives a refresh through the refresh token,
   an HttpOnly cookie that JavaScript cannot read at all. */

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

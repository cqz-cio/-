const TOKEN_KEY = "email_saas_access_token";

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  status: "active" | "disabled";
}

export interface AuthResult {
  accessToken: string;
  tokenType: "Bearer";
  user: PublicUser;
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAccessToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated() {
  return Boolean(getAccessToken());
}

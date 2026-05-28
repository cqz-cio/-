export interface AuthUser {
  id: string;
  email: string;
  passwordHash: string;
  name: string | null;
  status: "active" | "disabled";
}

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  status: "active" | "disabled";
}

export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  accessToken: string;
  tokenType: "Bearer";
  user: PublicUser;
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  exp?: number;
}

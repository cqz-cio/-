import { PublicUser } from "./auth.types";

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: PublicUser;
}

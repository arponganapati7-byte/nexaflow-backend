import type { Auth } from "../auth/auth.js";

export type SessionData = Auth["$Infer"]["Session"];

export interface Membership {
  organizationId: string;
  role: string;
}

export interface AppEnv {
  Variables: {
    requestId: string;
    session: SessionData | null;
    membership: Membership | null;
  };
}

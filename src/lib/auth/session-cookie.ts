import { SESSION_MAX_AGE_MS } from "./session-token";

export type SessionCookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge?: number;
};

/** Cookie settings shared by the real session writer and database-free tests. */
export function sessionCookieOptions(input: {
  remember: boolean;
  secure: boolean;
}): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: input.secure,
    sameSite: "lax",
    path: "/",
    ...(input.remember ? { maxAge: SESSION_MAX_AGE_MS / 1000 } : {}),
  };
}

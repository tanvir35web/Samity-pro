import NextAuth from "next-auth";
import type { NextFetchEvent, NextRequest } from "next/server";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);
const guard = auth as unknown as (req: NextRequest, event: NextFetchEvent) => Promise<Response | undefined>;

/**
 * Optimistic check only: sends visitors without a session to /login
 * (see `authorized` in auth.config.ts). Pages still check permissions themselves.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  return guard(request, event);
}

export const config = {
  matcher: ["/((?!api/auth|api/logo/|api/og|api/icon|_next/static|_next/image|favicon.ico|.*\\.png$).*)"],
};

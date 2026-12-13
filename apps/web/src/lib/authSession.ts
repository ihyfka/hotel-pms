import { NextResponse } from "next/server";
import type { StaffUser } from "../types";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 30 * 24 * 60 * 60;

export interface AuthSession {
  token: string;
  refreshToken: string;
  refreshExpiresAt: string;
  user: StaffUser;
}

function isStaffUser(value: unknown): value is StaffUser {
  if (!value || typeof value !== "object") return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "string" &&
    typeof user.hotelId === "string" &&
    typeof user.workerId === "string" &&
    typeof user.email === "string" &&
    typeof user.name === "string" &&
    (user.role === "frontdesk" ||
      user.role === "manager" ||
      user.role === "superadmin") &&
    (user.status === "invited" ||
      user.status === "pending_activation" ||
      user.status === "active" ||
      user.status === "suspended" ||
      user.status === "deactivated") &&
    typeof user.createdAt === "string" &&
    typeof user.updatedAt === "string"
  );
}

export function readAuthSession(data: unknown): AuthSession | null {
  if (!data || typeof data !== "object" || !("data" in data)) return null;
  const session = (data as { data?: unknown }).data;
  if (!session || typeof session !== "object") return null;

  const candidate = session as Record<string, unknown>;
  if (
    typeof candidate.token !== "string" ||
    typeof candidate.refreshToken !== "string" ||
    typeof candidate.refreshExpiresAt !== "string" ||
    !isStaffUser(candidate.user)
  ) {
    return null;
  }

  return {
    token: candidate.token,
    refreshToken: candidate.refreshToken,
    refreshExpiresAt: candidate.refreshExpiresAt,
    user: candidate.user,
  };
}

export async function refreshBackendSession(
  refreshToken: string,
): Promise<AuthSession | null> {
  const response = await fetch(`${BACKEND_URL}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(
      `Authentication refresh failed with status ${response.status}`,
    );
  }

  const session = readAuthSession(await response.json());
  if (!session) {
    throw new Error("Authentication server returned an invalid session");
  }
  return session;
}

export function setAuthCookies(
  response: NextResponse,
  session: AuthSession,
): void {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set("pms_token", session.token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });
  response.cookies.set("pms_refresh", session.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  response.cookies.set("pms_user", JSON.stringify(session.user), {
    httpOnly: false,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.delete("pms_token");
  response.cookies.delete("pms_refresh");
  response.cookies.delete("pms_user");
}

export function authBackendUrl(path: string): string {
  return `${BACKEND_URL}/api/v1/${path}`;
}

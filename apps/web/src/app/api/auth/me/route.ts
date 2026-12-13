import { NextRequest, NextResponse } from "next/server";
import {
  authBackendUrl,
  refreshBackendSession,
  setAuthCookies,
} from "@/lib/authSession";
import { hasTrustedRequestOrigin } from "@/lib/csrf";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("pms_token")?.value;
  if (!token) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated" } },
      { status: 401 }
    );
  }

  try {
    let activeToken = token;
    let session = null;
    const getProfile = () =>
      fetch(authBackendUrl("auth/me"), {
        headers: { Authorization: `Bearer ${activeToken}` },
        cache: "no-store",
      });

    let res = await getProfile();
    if (res.status === 401) {
      const refreshToken = request.cookies.get("pms_refresh")?.value;
      if (refreshToken && hasTrustedRequestOrigin(request)) {
        session = await refreshBackendSession(refreshToken);
        if (session) {
          activeToken = session.token;
          res = await getProfile();
        }
      }
    }

    const data = await res.json();
    const response = NextResponse.json(data, { status: res.status });
    if (session) setAuthCookies(response, session);
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch user profile";
    return NextResponse.json(
      {
        success: false,
        error: { code: "SERVER_ERROR", message },
      },
      { status: 500 }
    );
  }
}

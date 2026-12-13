import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookies,
  refreshBackendSession,
  setAuthCookies,
} from "@/lib/authSession";
import { hasTrustedRequestOrigin } from "@/lib/csrf";

export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { success: false, error: { code: "CSRF_ORIGIN_REJECTED" } },
      { status: 403 },
    );
  }

  const refreshToken = request.cookies.get("pms_refresh")?.value;
  if (!refreshToken) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED" } },
      { status: 401 },
    );
  }

  try {
    const session = await refreshBackendSession(refreshToken);
    if (!session) {
      const response = NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED" } },
        { status: 401 },
      );
      clearAuthCookies(response);
      return response;
    }

    const response = NextResponse.json({
      success: true,
      data: { user: session.user },
    });
    setAuthCookies(response, session);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "AUTH_REFRESH_FAILED" } },
      { status: 503 },
    );
  }
}

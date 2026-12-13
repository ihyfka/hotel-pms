import { NextRequest, NextResponse } from "next/server";
import { authBackendUrl, clearAuthCookies } from "@/lib/authSession";
import { hasTrustedRequestOrigin } from "@/lib/csrf";

export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { success: false, error: { code: "CSRF_ORIGIN_REJECTED" } },
      { status: 403 },
    );
  }

  const refreshToken = request.cookies.get("pms_refresh")?.value;
  let status = 200;
  let message = "Logged out";

  if (refreshToken) {
    try {
      const backendResponse = await fetch(authBackendUrl("auth/logout"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
      if (!backendResponse.ok) {
        status = 503;
        message = "Could not revoke the server session";
      }
    } catch {
      status = 503;
      message = "Could not reach the authentication server to revoke the session";
    }
  }

  const response = NextResponse.json(
    { success: status === 200, message },
    { status },
  );
  clearAuthCookies(response);
  return response;
}

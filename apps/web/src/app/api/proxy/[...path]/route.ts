import { NextRequest, NextResponse } from "next/server";
import {
  authBackendUrl,
  refreshBackendSession,
  setAuthCookies,
  type AuthSession,
} from "@/lib/authSession";
import { hasTrustedRequestOrigin } from "@/lib/csrf";

async function proxyHandler(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
    !hasTrustedRequestOrigin(request)
  ) {
    return NextResponse.json(
      { success: false, error: { code: "CSRF_ORIGIN_REJECTED" } },
      { status: 403 },
    );
  }

  const { path } = await params;
  const endpointPath = path.join("/");
  const search = request.nextUrl.search;
  const targetUrl = `${authBackendUrl(endpointPath)}${search}`;

  const token = request.cookies.get("pms_token")?.value;
  const headers = new Headers();
  headers.set("Content-Type", request.headers.get("Content-Type") || "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let body: string | undefined = undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    try {
      body = await request.text();
    } catch {
      body = undefined;
    }
  }

  try {
    let backendRes = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: body ? body : undefined,
      cache: "no-store",
    });
    let refreshedSession: AuthSession | null = null;
    if (backendRes.status === 401) {
      const refreshToken = request.cookies.get("pms_refresh")?.value;
      if (refreshToken && hasTrustedRequestOrigin(request)) {
        refreshedSession = await refreshBackendSession(refreshToken);
        if (refreshedSession) {
          headers.set("Authorization", `Bearer ${refreshedSession.token}`);
          backendRes = await fetch(targetUrl, {
            method: request.method,
            headers,
            body: body ? body : undefined,
            cache: "no-store",
          });
        }
      }
    }

    const contentType = backendRes.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = await backendRes.json();
      const response = NextResponse.json(data, { status: backendRes.status });
      if (refreshedSession) setAuthCookies(response, refreshedSession);
      return response;
    } else {
      const text = await backendRes.text();
      const response = new NextResponse(text, {
        status: backendRes.status,
        headers: { "Content-Type": contentType },
      });
      if (refreshedSession) setAuthCookies(response, refreshedSession);
      return response;
    }
  } catch (err: unknown) {
    const details = err instanceof Error ? err.message : undefined;
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "BACKEND_UNREACHABLE",
          message: `We're having trouble connecting right now. Please try again in a moment.`,
          details,
        },
      },
      { status: 503 }
    );
  }
}

export const GET = proxyHandler;
export const POST = proxyHandler;
export const PATCH = proxyHandler;
export const PUT = proxyHandler;
export const DELETE = proxyHandler;

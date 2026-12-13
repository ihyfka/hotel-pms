import { NextRequest, NextResponse } from "next/server";
import { readAuthSession, setAuthCookies } from "@/lib/authSession";
import { hasTrustedRequestOrigin } from "@/lib/csrf";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { success: false, error: { code: "CSRF_ORIGIN_REJECTED" } },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const res = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: body.identifier ?? body.email,
        password: body.password,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }

    const session = readAuthSession(data);
    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_AUTH_RESPONSE",
            message: "Authentication server returned an invalid session",
          },
        },
        { status: 502 },
      );
    }

    const response = NextResponse.json({
      success: true,
      data: { user: session.user },
    });
    setAuthCookies(response, session);
    return response;
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to connect to authentication server";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "AUTH_CONNECTION_ERROR",
          message,
        },
      },
      { status: 500 }
    );
  }
}

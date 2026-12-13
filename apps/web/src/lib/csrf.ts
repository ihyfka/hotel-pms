import type { NextRequest } from "next/server";

export function hasTrustedRequestOrigin(request: NextRequest): boolean {
  let expectedOrigin: string;
  try {
    if (process.env.APP_ORIGIN) {
      expectedOrigin = new URL(process.env.APP_ORIGIN).origin;
    } else if (process.env.NODE_ENV !== "production") {
      expectedOrigin = request.nextUrl.origin;
    } else {
      return false;
    }

    const source =
      request.headers.get("origin") ?? request.headers.get("referer");
    if (!source) return false;
    return new URL(source).origin === expectedOrigin;
  } catch {
    return false;
  }
}

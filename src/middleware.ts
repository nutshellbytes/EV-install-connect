import { NextResponse, type NextRequest } from "next/server";

const CANONICAL_HOST = "evinstallconnect.com";
const WWW_HOST = "www.evinstallconnect.com";

export function middleware(request: NextRequest) {
  const hostHeader =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.hostname;
  const host = hostHeader.split(":")[0]?.toLowerCase() ?? "";

  if (host !== CANONICAL_HOST && host !== WWW_HOST) {
    return NextResponse.next();
  }

  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const isHttp =
    forwardedProto === "http" ||
    (!forwardedProto && request.nextUrl.protocol === "http:");

  if (host === WWW_HOST || isHttp) {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.host = CANONICAL_HOST;
    url.port = "";
    return NextResponse.redirect(url, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/health|_next/static|_next/image|favicon.ico|images/).*)",
  ],
};

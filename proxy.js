import { NextResponse } from "next/server";
import { isAdmin } from "./lib/auth";

export async function proxy(req) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const ok = await isAdmin(req);
    if (!ok) {
      const loginUrl = new URL("/admin/login", req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  const res = NextResponse.next();
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/receipt")
  ) {
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  }
  return res;
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*", "/receipt/:path*"],
};

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  STUDENT_COOKIE_NAME,
  verifyStudentSessionToken,
} from "@/lib/auth/student-session-edge";

const STUDENT_PROTECTED_PREFIXES = [
  "/panel",
  "/oyunlar",
  "/flash-kartlar",
  "/kelime-defterim",
  "/ilerlemem",
  "/skor-tablosu",
  "/etkinlikler",
  "/canli",
  "/dersler",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Protect Student Routes (require real signed Supabase-backed student session)
  const isStudentRoute = STUDENT_PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (isStudentRoute) {
    const token = request.cookies.get(STUDENT_COOKIE_NAME)?.value;
    const session = token ? await verifyStudentSessionToken(token) : null;

    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  // 2. Protect Teacher Routes (/ogretmen/* except /ogretmen/giris)
  if (pathname.startsWith("/ogretmen") && pathname !== "/ogretmen/giris") {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      const url = request.nextUrl.clone();
      url.pathname = "/ogretmen/giris";
      return NextResponse.redirect(url);
    }

    let response = NextResponse.next({ request });

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/ogretmen/giris";
      return NextResponse.redirect(url);
    }

    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/panel/:path*",
    "/oyunlar/:path*",
    "/flash-kartlar/:path*",
    "/kelime-defterim/:path*",
    "/ilerlemem/:path*",
    "/skor-tablosu/:path*",
    "/etkinlikler/:path*",
    "/canli/:path*",
    "/dersler/:path*",
    "/ogretmen/:path*",
  ],
};

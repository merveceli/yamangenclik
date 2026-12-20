import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  STUDENT_COOKIE_NAME,
  verifyStudentSessionToken,
} from "@/lib/auth/student-session";

const STUDENT_PROTECTED_PREFIXES = [
  "/oyunlar",
  "/kelime-defterim",
  "/ilerlemem",
  "/skor-tablosu",
  "/etkinlikler",
  "/canli",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Student routes are accessible in guest/preview mode while security is deferred.
  const isStudentRoute = STUDENT_PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (isStudentRoute) {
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
    "/kelime-defterim/:path*",
    "/ilerlemem/:path*",
    "/skor-tablosu/:path*",
    "/etkinlikler/:path*",
    "/canli/:path*",
    "/ogretmen/:path*",
  ],
};

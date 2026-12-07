import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv, hasSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Refreshes the Supabase auth session cookie on each matched request and
 * enforces route guards for guest auth pages, /onboarding/username, and /chat.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  if (!hasSupabaseEnv()) {
    return supabaseResponse;
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } =
    getPublicEnv();

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isProtectedChat = pathname === "/chat" || pathname.startsWith("/chat/");
  const isOnboarding = pathname === "/onboarding/username";
  const isGuestAuthPage = pathname === "/login" || pathname === "/signup";
  const isHome = pathname === "/";

  const redirectWithCookies = (targetPath: string) => {
    const url = request.nextUrl.clone();
    url.pathname = targetPath;
    url.search = "";
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  };

  if (!user) {
    if (isProtectedChat || isOnboarding) {
      return redirectWithCookies("/login");
    }
    return supabaseResponse;
  }

  if (isProtectedChat || isOnboarding || isGuestAuthPage || isHome) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle();

    const hasUsername = Boolean(profile?.username);

    if (!hasUsername) {
      if (isProtectedChat || isGuestAuthPage || isHome) {
        return redirectWithCookies("/onboarding/username");
      }
    } else if (isOnboarding || isGuestAuthPage || isHome) {
      return redirectWithCookies("/chat");
    }
  }

  return supabaseResponse;
}

import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { defaultLocale, isValidLocale, locales, type Locale } from "@/lib/i18n/config";
import {
  isPublicApiPath,
  isPublicPagePath,
  loginPathForRole,
  requiredRoleForPage,
  requiredRolesForApi,
} from "@/lib/auth/constants";
import { fetchAuthProfile, fetchAuthProfilePrivileged } from "@/lib/auth/session";
import { getAdminMfaAssurance, isAdminMfaRequired } from "@/lib/auth/admin-security";
import { isTrustedAdminMutation } from "@/lib/auth/same-origin";
import { ADMIN_MFA_COOKIE_NAME, isValidAdminMfaCookie } from "@/lib/auth/admin-mfa-cookie";
import { getMiddlewareAuthUser } from "@/lib/supabase/middleware";
import type { UserRole } from "@/lib/auth/types";

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: "always",
});

function resolveLocale(request: NextRequest): Locale {
  const cookie = request.cookies.get("NEXT_LOCALE")?.value;
  if (cookie && isValidLocale(cookie)) return cookie;

  const acceptLang = request.headers.get("accept-language") ?? "";
  if (acceptLang.includes("zh")) return "zh-CN";
  return defaultLocale;
}

function localeFromPath(pathname: string): Locale {
  const segment = pathname.split("/")[1];
  return isValidLocale(segment) ? segment : defaultLocale;
}

function isIntlRoute(pathname: string): boolean {
  return (
    !pathname.startsWith("/teacher") &&
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/auth")
  );
}

function copyResponseCookies(source: NextResponse, target: NextResponse): NextResponse {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

function portalPath(role: UserRole, locale: Locale): string {
  if (role === "teacher") return "/teacher";
  if (role === "admin") return "/admin";
  return `/${locale}/student`;
}

function isAdminSecurityPath(pathname: string): boolean {
  return pathname === "/admin/security" || pathname.startsWith("/api/admin/security/");
}

async function enforceAdminMfa(
  request: NextRequest,
  response: NextResponse,
  auth: Awaited<ReturnType<typeof getMiddlewareAuthUser>>
): Promise<NextResponse | null> {
  if (!isAdminMfaRequired() || isAdminSecurityPath(request.nextUrl.pathname)) return null;

  try {
    const bearer = request.headers.get("authorization");
    const assurance = await getAdminMfaAssurance(
      auth.supabase,
      bearer?.startsWith("Bearer ") ? bearer.slice(7).trim() : undefined
    );
    const isBearerRequest = bearer?.startsWith("Bearer ") ?? false;
    const recentMfa = auth.user && !isBearerRequest
      ? await isValidAdminMfaCookie(
          request.cookies.get(ADMIN_MFA_COOKIE_NAME)?.value,
          auth.user.id
        )
      : false;
    if (assurance.currentLevel === "aal2" && (isBearerRequest || recentMfa)) return null;
  } catch (error) {
    console.error("[middleware] admin MFA check failed", error);
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return copyResponseCookies(
      response,
      NextResponse.json({ error: "mfa_required" }, { status: 403 })
    );
  }

  const securityUrl = request.nextUrl.clone();
  securityUrl.pathname = "/admin/security";
  securityUrl.search = "";
  securityUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  const redirect = NextResponse.redirect(securityUrl);
  redirect.headers.set("Cache-Control", "private, no-store");
  return copyResponseCookies(response, redirect);
}

async function enforceRoles(
  request: NextRequest,
  response: NextResponse,
  requiredRoles: UserRole[],
  auth: Awaited<ReturnType<typeof getMiddlewareAuthUser>>
): Promise<NextResponse | null> {
  const { supabase, user } = auth;

  if (!user) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return copyResponseCookies(
        response,
        NextResponse.json({ error: "unauthorized" }, { status: 401 })
      );
    }

    const locale = localeFromPath(request.nextUrl.pathname);
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = loginPathForRole(requiredRoles[0], locale);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return copyResponseCookies(response, NextResponse.redirect(loginUrl));
  }

  const profile = await fetchAuthProfile(supabase, user.id);
  if (!profile) {
    const privilegedProfile = await fetchAuthProfilePrivileged(user.id);
    if (!privilegedProfile || !requiredRoles.includes(privilegedProfile.role)) {
      if (request.nextUrl.pathname.startsWith("/api/")) {
        return copyResponseCookies(
          response,
          NextResponse.json({ error: "forbidden" }, { status: 403 })
        );
      }

      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = loginPathForRole(requiredRoles[0], localeFromPath(request.nextUrl.pathname));
      if (requiredRoles[0] === "admin") {
        loginUrl.searchParams.set("next", request.nextUrl.pathname);
      }
      return copyResponseCookies(response, NextResponse.redirect(loginUrl));
    }
    return null;
  }

  if (!requiredRoles.includes(profile.role)) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return copyResponseCookies(
        response,
        NextResponse.json({ error: "forbidden" }, { status: 403 })
      );
    }

    const locale = localeFromPath(request.nextUrl.pathname);
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = loginPathForRole(requiredRoles[0], locale);
    if (requiredRoles[0] === "admin") {
      loginUrl.searchParams.set("next", request.nextUrl.pathname);
    }
    return copyResponseCookies(response, NextResponse.redirect(loginUrl));
  }

  return null;
}

async function enforceRole(
  request: NextRequest,
  response: NextResponse,
  requiredRole: UserRole,
  auth: Awaited<ReturnType<typeof getMiddlewareAuthUser>>
): Promise<NextResponse | null> {
  return enforceRoles(request, response, [requiredRole], auth);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const locale = resolveLocale(request);
    const authResponse = NextResponse.next({ request });
    const auth = await getMiddlewareAuthUser(request, authResponse);
    let profile = auth.user ? await fetchAuthProfile(auth.supabase, auth.user.id) : null;
    if (auth.user && !profile) profile = await fetchAuthProfilePrivileged(auth.user.id);
    const preferredLocale = profile?.locale && isValidLocale(profile.locale)
      ? profile.locale
      : locale;
    const destination = profile ? portalPath(profile.role, preferredLocale) : `/${locale}`;
    return copyResponseCookies(
      authResponse,
      NextResponse.redirect(new URL(destination, request.url))
    );
  }

  if (pathname === "/student" || pathname.startsWith("/student/")) {
    const locale = resolveLocale(request);
    const response = NextResponse.redirect(new URL(`/${locale}${pathname}`, request.url));
    response.cookies.set("NEXT_LOCALE", locale, { path: "/" });
    return response;
  }

  const response = isIntlRoute(pathname)
    ? intlMiddleware(request)
    : NextResponse.next({ request });

  if (pathname.startsWith("/api/") && isPublicApiPath(pathname, request.method)) {
    return response;
  }

  const pageRole = requiredRoleForPage(pathname);

  // Public pages do not need an auth refresh. Besides avoiding an unnecessary
  // Supabase round trip, this keeps refresh-token Set-Cookie headers off public
  // responses and prevents a stale/chunked session from overflowing the proxy
  // response-header buffer.
  if (!pathname.startsWith("/api/") && (!pageRole || isPublicPagePath(pathname))) {
    if (isIntlRoute(pathname)) {
      const localeFromPathname = pathname.split("/")[1];
      if (isValidLocale(localeFromPathname)) {
        response.cookies.set("NEXT_LOCALE", localeFromPathname, { path: "/" });
      }
    }
    return response;
  }

  const auth = await getMiddlewareAuthUser(request, response);

  if (pageRole && !isPublicPagePath(pathname)) {
    const denied = await enforceRole(request, response, pageRole, auth);
    if (denied) return denied;
    if (pageRole === "admin") {
      const mfaDenied = await enforceAdminMfa(request, response, auth);
      if (mfaDenied) return mfaDenied;
    }
  }

  if (pathname.startsWith("/api/")) {
    const apiRoles = requiredRolesForApi(pathname, request.method);
    if (apiRoles) {
      const denied = await enforceRoles(request, response, apiRoles, auth);
      if (denied) return denied;
      if (apiRoles.length === 1 && apiRoles[0] === "admin") {
        if (!isTrustedAdminMutation(request)) {
          return copyResponseCookies(
            response,
            NextResponse.json({ error: "invalid_origin" }, { status: 403 })
          );
        }
        const mfaDenied = await enforceAdminMfa(request, response, auth);
        if (mfaDenied) return mfaDenied;
      }
    }
  }

  if (isIntlRoute(pathname)) {
    const localeFromPathname = pathname.split("/")[1];
    if (isValidLocale(localeFromPathname)) {
      response.cookies.set("NEXT_LOCALE", localeFromPathname, { path: "/" });
    }
  }

  return response;
}

export const config = {
  matcher: ["/", "/((?!_next|.*\\..*).*)"],
};

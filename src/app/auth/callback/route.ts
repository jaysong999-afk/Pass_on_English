import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
  isPasswordRecoveryPath,
  PASSWORD_RECOVERY_COOKIE_MAX_AGE_SECONDS,
  PASSWORD_RECOVERY_COOKIE_NAME,
  PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME,
} from "@/lib/auth/password-recovery";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const cookieStore = await cookies();
  const requestedNext =
    searchParams.get("next") ??
    cookieStore.get(PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME)?.value ??
    "/";
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${next}`);
      if (isPasswordRecoveryPath(next)) {
        response.cookies.set(PASSWORD_RECOVERY_COOKIE_NAME, "1", {
          path: "/",
          maxAge: PASSWORD_RECOVERY_COOKIE_MAX_AGE_SECONDS,
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        });
      }
      response.cookies.set(PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME, "", {
        path: "/",
        maxAge: 0,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
      return response;
    }
  }

  const loginPath = next.startsWith("/teacher") ? "/teacher/login" : "/ko/login";
  const response = NextResponse.redirect(`${origin}${loginPath}?error=auth_callback_failed`);
  response.cookies.set(PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

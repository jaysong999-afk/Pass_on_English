import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  isPasswordRecoveryPath,
  PASSWORD_RECOVERY_COOKIE_MAX_AGE_SECONDS,
  PASSWORD_RECOVERY_COOKIE_NAME,
  PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME,
} from "@/lib/auth/password-recovery";

const recoveryCookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

export async function GET() {
  const cookieStore = await cookies();
  return NextResponse.json(
    { ready: cookieStore.get(PASSWORD_RECOVERY_COOKIE_NAME)?.value === "1" },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const destination = String(body?.destination ?? "");
  if (!isPasswordRecoveryPath(destination)) {
    return NextResponse.json({ error: "invalid_destination" }, { status: 400 });
  }

  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "private, no-store" } }
  );
  response.cookies.set(PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME, destination, {
    ...recoveryCookieOptions,
    maxAge: PASSWORD_RECOVERY_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "private, no-store" } }
  );
  response.cookies.set(PASSWORD_RECOVERY_COOKIE_NAME, "", {
    ...recoveryCookieOptions,
    maxAge: 0,
  });
  response.cookies.set(PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME, "", {
    ...recoveryCookieOptions,
    maxAge: 0,
  });
  return response;
}

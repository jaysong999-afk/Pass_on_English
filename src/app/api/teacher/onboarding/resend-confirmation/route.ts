import { NextResponse } from "next/server";
import { resendTeacherSignupConfirmation } from "@/lib/teacher-onboarding/email";
import { consumeEmailResendAllowance } from "@/lib/auth/email-resend-rate-limit";

export async function POST(request: Request) {
  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    email = String(body.email ?? "").trim();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "email_required" }, { status: 400 });
  }

  if (!consumeEmailResendAllowance(request, email)) {
    return NextResponse.json(
      { error: "resend_rate_limited" },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  const { error } = await resendTeacherSignupConfirmation(email);
  if (error) {
    const rateLimited = error.message.toLowerCase().includes("rate limit");
    return NextResponse.json(
      { error: rateLimited ? "resend_rate_limited" : "resend_failed" },
      { status: rateLimited ? 429 : 400 }
    );
  }

  // Keep the response generic so the endpoint cannot confirm account existence.
  return NextResponse.json({ sent: true });
}

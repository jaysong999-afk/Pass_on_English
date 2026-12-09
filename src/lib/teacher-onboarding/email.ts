import { createClient } from "@/lib/supabase/server";

export function teacherOnboardingCallbackUrl(): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const callback = new URL("/auth/callback", base);
  callback.searchParams.set("next", "/teacher/onboarding");
  return callback.toString();
}

export async function resendTeacherSignupConfirmation(email: string) {
  const supabase = await createClient();
  return supabase.auth.resend({
    type: "signup",
    email: email.trim(),
    options: { emailRedirectTo: teacherOnboardingCallbackUrl() },
  });
}

import { GraduationCap } from "lucide-react";
import { PasswordRecoveryRequest } from "@/components/auth/PasswordRecoveryRequest";

export default function TeacherForgotPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700">
      <TeacherRecoveryHeader />
      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="w-full max-w-md">
          <PasswordRecoveryRequest
            loginHref="/teacher/login"
            resetPath="/teacher/reset-password"
            accentClassName="bg-emerald-600 hover:bg-emerald-700"
            copy={{
              title: "Reset your password",
              description: "Enter your registered email and we’ll send you a secure reset link.",
              emailLabel: "Email",
              emailPlaceholder: "teacher@email.com",
              submit: "Send reset link",
              submitting: "Sending…",
              successTitle: "Check your email",
              successDescription:
                "If an account uses this email, a password reset link has been sent. Please also check your spam folder.",
              requestFailed: "We couldn’t send the reset email. Please wait a moment and try again.",
              findIdTitle: "Forgot your registered email?",
              findIdDescription: "Please contact the administrator:",
              backToLogin: "Back to teacher sign in",
            }}
          />
        </div>
      </main>
    </div>
  );
}

function TeacherRecoveryHeader() {
  return (
    <header className="px-6 py-5">
      <div className="mx-auto flex max-w-md items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/20">
          <GraduationCap className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">Pass on English</p>
          <p className="text-xs text-emerald-100/80">Teacher Portal</p>
        </div>
      </div>
    </header>
  );
}

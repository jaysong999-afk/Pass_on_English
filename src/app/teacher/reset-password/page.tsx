import { GraduationCap } from "lucide-react";
import { PasswordResetForm } from "@/components/auth/PasswordResetForm";

export default function TeacherResetPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700">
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
      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="w-full max-w-md">
          <PasswordResetForm
            loginHref="/teacher/login"
            forgotPasswordHref="/teacher/forgot-password"
            accentClassName="bg-emerald-600 hover:bg-emerald-700"
            copy={{
              title: "Choose a new password",
              description: "Use a password you don’t use on another service.",
              checking: "Checking your reset link…",
              invalidTitle: "This reset link is no longer valid",
              invalidDescription: "The link may have expired or already been used. Request a new one to continue.",
              passwordLabel: "New password",
              passwordConfirmLabel: "Confirm new password",
              passwordHint: "Use at least 8 characters.",
              passwordTooShort: "Password must be at least 8 characters.",
              passwordMismatch: "The passwords do not match.",
              submit: "Change password",
              submitting: "Changing…",
              updateFailed: "We couldn’t change your password. Please request a new reset link and try again.",
              successTitle: "Password changed",
              successDescription: "Your other sessions have been signed out. Sign in again with your new password.",
              backToLogin: "Go to teacher sign in",
              requestNewLink: "Request a new reset link",
            }}
          />
        </div>
      </main>
    </div>
  );
}

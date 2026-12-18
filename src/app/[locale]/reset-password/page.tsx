"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { LandingFooter, LandingHeader } from "@/components/landing/LandingSections";
import { PasswordResetForm } from "@/components/auth/PasswordResetForm";

export default function StudentResetPasswordPage() {
  const params = useParams();
  const locale = (params.locale as string) ?? "ko";
  const t = useTranslations("studentPortal.auth");

  return (
    <div className={`min-h-screen locale-${locale}`}>
      <LandingHeader locale={locale} />
      <main className="mx-auto max-w-md px-4 py-16">
        <PasswordResetForm
          loginHref={`/${locale}/login`}
          forgotPasswordHref={`/${locale}/forgot-password`}
          copy={{
            title: t("resetPasswordTitle"),
            description: t("resetPasswordDescription"),
            checking: t("checkingResetLink"),
            invalidTitle: t("invalidResetLinkTitle"),
            invalidDescription: t("invalidResetLinkDescription"),
            passwordLabel: t("newPassword"),
            passwordConfirmLabel: t("newPasswordConfirm"),
            passwordHint: t("passwordMin"),
            passwordTooShort: t("passwordMin"),
            passwordMismatch: t("passwordMismatch"),
            submit: t("changePassword"),
            submitting: t("changingPassword"),
            updateFailed: t("passwordUpdateFailed"),
            successTitle: t("passwordUpdatedTitle"),
            successDescription: t("passwordUpdatedDescription"),
            backToLogin: t("backToLogin"),
            requestNewLink: t("requestNewResetLink"),
          }}
        />
      </main>
      <LandingFooter locale={locale} />
    </div>
  );
}

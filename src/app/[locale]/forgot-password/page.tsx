"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { LandingFooter, LandingHeader } from "@/components/landing/LandingSections";
import { PasswordRecoveryRequest } from "@/components/auth/PasswordRecoveryRequest";

export default function StudentForgotPasswordPage() {
  const params = useParams();
  const locale = (params.locale as string) ?? "ko";
  const t = useTranslations("studentPortal.auth");

  return (
    <div className={`min-h-screen locale-${locale}`}>
      <LandingHeader locale={locale} />
      <main className="mx-auto max-w-md px-4 py-16">
        <PasswordRecoveryRequest
          loginHref={`/${locale}/login`}
          resetPath={`/${locale}/reset-password`}
          copy={{
            title: t("forgotPasswordTitle"),
            description: t("forgotPasswordDescription"),
            emailLabel: t("email"),
            emailPlaceholder: "student@email.com",
            submit: t("sendResetLink"),
            submitting: t("sendingResetLink"),
            successTitle: t("resetEmailSentTitle"),
            successDescription: t("resetEmailSentDescription"),
            requestFailed: t("resetRequestFailed"),
            findIdTitle: t("findIdTitle"),
            findIdDescription: t("findIdDescription"),
            backToLogin: t("backToLogin"),
          }}
        />
      </main>
      <LandingFooter locale={locale} />
    </div>
  );
}

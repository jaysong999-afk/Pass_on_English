"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type PasswordRecoveryRequestCopy = {
  title: string;
  description: string;
  emailLabel: string;
  emailPlaceholder: string;
  submit: string;
  submitting: string;
  successTitle: string;
  successDescription: string;
  requestFailed: string;
  findIdTitle: string;
  findIdDescription: string;
  backToLogin: string;
};

type PasswordRecoveryRequestProps = {
  copy: PasswordRecoveryRequestCopy;
  loginHref: string;
  resetPath: string;
  accentClassName?: string;
};

const SUPPORT_EMAIL = "passonlearning@gmail.com";

export function PasswordRecoveryRequest({
  copy,
  loginHref,
  resetPath,
  accentClassName = "bg-brand-600 hover:bg-brand-700",
}: PasswordRecoveryRequestProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError("");
    setSubmitting(true);

    try {
      const intentResponse = await fetch("/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination: resetPath }),
      });
      if (!intentResponse.ok) {
        setError(copy.requestFailed);
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo }
      );

      if (resetError) {
        setError(copy.requestFailed);
        return;
      }

      // Supabase intentionally returns the same result for registered and
      // unregistered addresses. Keep the UI neutral to prevent account discovery.
      setSubmitted(true);
    } catch {
      setError(copy.requestFailed);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.title}</CardTitle>
        <CardDescription className="leading-relaxed">{copy.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {submitted ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4" role="status">
            <p className="font-semibold text-emerald-900">{copy.successTitle}</p>
            <p className="mt-1 text-sm leading-relaxed text-emerald-800">
              {copy.successDescription}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="recovery-email">{copy.emailLabel}</Label>
              <Input
                id="recovery-email"
                type="email"
                autoComplete="email"
                placeholder={copy.emailPlaceholder}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            {error ? (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className={`h-11 w-full ${accentClassName}`} disabled={submitting}>
              {submitting ? copy.submitting : copy.submit}
            </Button>
          </form>
        )}

        <div className="rounded-xl bg-gray-50 p-4">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-gray-800">{copy.findIdTitle}</p>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">
                {copy.findIdDescription}{" "}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="font-semibold text-brand-700 hover:underline"
                >
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-sm">
          <Link href={loginHref} className="font-semibold text-brand-700 hover:underline">
            {copy.backToLogin}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

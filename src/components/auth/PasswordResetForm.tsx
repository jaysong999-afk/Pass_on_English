"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type PasswordResetCopy = {
  title: string;
  description: string;
  checking: string;
  invalidTitle: string;
  invalidDescription: string;
  passwordLabel: string;
  passwordConfirmLabel: string;
  passwordHint: string;
  passwordTooShort: string;
  passwordMismatch: string;
  submit: string;
  submitting: string;
  updateFailed: string;
  successTitle: string;
  successDescription: string;
  backToLogin: string;
  requestNewLink: string;
};

type PasswordResetFormProps = {
  copy: PasswordResetCopy;
  loginHref: string;
  forgotPasswordHref: string;
  accentClassName?: string;
};

type RecoveryStatus = "checking" | "ready" | "invalid" | "success";

export function PasswordResetForm({
  copy,
  loginHref,
  forgotPasswordHref,
  accentClassName = "bg-brand-600 hover:bg-brand-700",
}: PasswordResetFormProps) {
  const supabase = useMemo(() => createClient(), []);
  const checkedSession = useRef(false);
  const [status, setStatus] = useState<RecoveryStatus>("checking");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (checkedSession.current) return;
    checkedSession.current = true;
    let active = true;

    void Promise.all([
      supabase.auth.getUser(),
      fetch("/api/auth/password-recovery", { cache: "no-store" }).then((response) =>
        response.ok ? response.json() : { ready: false }
      ),
    ]).then(([{ data, error: userError }, recovery]) => {
      if (!active) return;
      setStatus(!userError && data.user && recovery?.ready === true ? "ready" : "invalid");
    }).catch(() => {
      if (active) setStatus("invalid");
    });

    return () => {
      active = false;
    };
  }, [supabase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || status !== "ready") return;

    setError("");
    if (password.length < 8) {
      setError(copy.passwordTooShort);
      return;
    }
    if (password !== passwordConfirm) {
      setError(copy.passwordMismatch);
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(copy.updateFailed);
        return;
      }

      // A recovered credential should invalidate other signed-in sessions.
      // The password update remains successful even if a later sign-out request fails.
      await fetch("/api/auth/password-recovery", { method: "DELETE" }).catch(() => undefined);
      await supabase.auth.signOut({ scope: "global" });
      setStatus("success");
      setPassword("");
      setPasswordConfirm("");
    } catch {
      setError(copy.updateFailed);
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
      <CardContent>
        {status === "checking" ? (
          <p className="py-8 text-center text-sm text-gray-500" role="status">
            {copy.checking}
          </p>
        ) : null}

        {status === "invalid" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4" role="alert">
              <p className="font-semibold text-amber-900">{copy.invalidTitle}</p>
              <p className="mt-1 text-sm leading-relaxed text-amber-800">
                {copy.invalidDescription}
              </p>
            </div>
            <Button asChild className={`h-11 w-full ${accentClassName}`}>
              <Link href={forgotPasswordHref}>{copy.requestNewLink}</Link>
            </Button>
          </div>
        ) : null}

        {status === "ready" ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">{copy.passwordLabel}</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password-confirm">{copy.passwordConfirmLabel}</Label>
              <Input
                id="new-password-confirm"
                type="password"
                autoComplete="new-password"
                value={passwordConfirm}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                required
                minLength={8}
              />
            </div>
            <p className="text-xs text-gray-500">{copy.passwordHint}</p>
            {error ? (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            ) : null}
            <Button type="submit" className={`h-11 w-full ${accentClassName}`} disabled={submitting}>
              {submitting ? copy.submitting : copy.submit}
            </Button>
          </form>
        ) : null}

        {status === "success" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4" role="status">
              <p className="font-semibold text-emerald-900">{copy.successTitle}</p>
              <p className="mt-1 text-sm leading-relaxed text-emerald-800">
                {copy.successDescription}
              </p>
            </div>
            <Button asChild className={`h-11 w-full ${accentClassName}`}>
              <Link href={loginHref}>{copy.backToLogin}</Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

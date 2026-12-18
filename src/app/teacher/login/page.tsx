"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function TeacherLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          role: "teacher",
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const messages: Record<string, string> = {
          invalid_credentials: "Invalid email or password.",
          email_not_confirmed: "Please verify your email before signing in.",
          auth_rate_limited: "Too many sign-in attempts. Please wait and try again.",
          auth_temporarily_unavailable: "The authentication service is temporarily unavailable. Please try again shortly.",
          auth_failed: "The authentication request could not be completed. Please try again shortly.",
          teacher_not_active: "Your teacher account is not active yet.",
        };
        setError(messages[data.error] ?? "Sign in failed. Please try again.");
        return;
      }

      router.push(typeof data.next === "string" ? data.next : "/teacher");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700">
      <header className="px-6 py-5">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-sm font-black text-white ring-1 ring-white/20">
            PE
          </div>
          <div>
            <p className="text-sm font-bold text-white">Pass on English</p>
            <p className="text-xs text-emerald-100/80">Teacher Portal</p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <Card className="w-full max-w-md border-0 shadow-2xl shadow-black/20">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <GraduationCap className="h-7 w-7" />
            </div>
            <CardTitle className="text-2xl">Teacher Sign In</CardTitle>
            <CardDescription className="text-base leading-relaxed">
              Access your schedule, students, and salary dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="teacher-email">Email</Label>
                <Input
                  id="teacher-email"
                  type="email"
                  placeholder="teacher@passonenglish.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="teacher-password">Password</Label>
                <Input
                  id="teacher-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error ? (
                <div className="space-y-1" role="alert">
                  <p className="text-sm text-red-600">{error}</p>
                  {error === "Please verify your email before signing in." && (
                    <Link
                      href="/teacher/signup/check-email"
                      className="text-sm font-semibold text-emerald-700 hover:underline"
                    >
                      Resend the confirmation email
                    </Link>
                  )}
                </div>
              ) : null}
              <Button
                type="submit"
                className="h-12 w-full rounded-xl bg-emerald-600 text-base hover:bg-emerald-700"
                disabled={submitting}
              >
                {submitting ? "Signing in…" : "Sign In"}
              </Button>
              <p className="text-center text-sm">
                <Link
                  href="/teacher/forgot-password"
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  Forgot your registered email or password?
                </Link>
              </p>
              <p className="pt-2 text-center text-sm text-gray-500">
                New teacher?{" "}
                <Link href="/teacher/signup" className="font-semibold text-emerald-700 hover:underline">
                  Apply to join
                </Link>
              </p>
              <p className="text-center text-xs leading-relaxed text-gray-500">
                For teachers only. Students please use the{" "}
                <Link href="/ko/login" className="font-semibold text-emerald-700 hover:underline">
                  student login
                </Link>
                .
              </p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function TeacherSignupCheckEmailPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<
    { type: "success" | "error"; text: string } | null
  >(null);

  async function resend(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/teacher/onboarding/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setNotice({
          type: "error",
          text:
            data.error === "resend_rate_limited"
              ? "Too many requests. Please wait a few minutes and try again."
              : "The email could not be sent. Check the address and try again.",
        });
        return;
      }
      setNotice({
        type: "success",
        text: "If this address has a pending account, a new confirmation email has been sent.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 px-6 py-12">
      <Card className="w-full max-w-md border-0 shadow-2xl shadow-black/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <MailCheck className="h-7 w-7" />
          </div>
          <CardTitle className="text-2xl">Confirm your email</CardTitle>
          <CardDescription className="text-base leading-relaxed">
            Open the confirmation message we sent you. The link will return you to your teaching profile so you can finish registration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={resend} className="space-y-3 rounded-xl border bg-gray-50 p-4">
            <div className="space-y-2">
              <Label htmlFor="confirmation-email">Need a new email?</Label>
              <Input
                id="confirmation-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="teacher@email.com"
                required
              />
            </div>
            {notice && (
              <p className={notice.type === "success" ? "text-sm text-emerald-700" : "text-sm text-red-600"}>
                {notice.text}
              </p>
            )}
            <Button type="submit" variant="outline" className="w-full" disabled={busy}>
              {busy ? "Sending…" : "Resend confirmation email"}
            </Button>
          </form>
          <Button asChild className="w-full">
            <Link href="/teacher/login">Continue to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, GraduationCap, ShieldAlert } from "lucide-react";
import { TeacherProfileForm } from "@/components/teacher/TeacherProfileForm";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TeacherApplication, TeacherProfileInput } from "@/types";
import type { TeacherOnboardingStage } from "@/lib/teacher-onboarding/state";

interface OnboardingSnapshot {
  stage: TeacherOnboardingStage;
  destination: "/teacher" | "/teacher/onboarding";
  applicationId?: string;
  application: TeacherApplication | null;
}

function PortalFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700">
      <header className="px-6 py-5">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-sm font-black text-white ring-1 ring-white/20">PE</div>
          <div>
            <p className="text-sm font-bold text-white">Pass on English</p>
            <p className="text-xs text-emerald-100/80">Teacher Portal</p>
          </div>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 py-10 pb-16">{children}</main>
    </div>
  );
}

export default function TeacherOnboardingPage() {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<OnboardingSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/teacher/onboarding", { cache: "no-store" });
      if (response.status === 401) {
        router.replace("/teacher/login");
        return;
      }
      const data = (await response.json().catch(() => ({}))) as {
        snapshot?: OnboardingSnapshot;
      };
      if (!response.ok || !data.snapshot) {
        setError("We could not load your registration status. Please try again.");
        return;
      }
      if (data.snapshot.stage === "active") {
        router.replace("/teacher");
        return;
      }
      setSnapshot(data.snapshot);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitProfile(profile: TeacherProfileInput) {
    if (!snapshot?.applicationId) throw new Error("application_missing");
    setError("");
    const response = await fetch("/api/teachers/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...profile, applicationId: snapshot.applicationId }),
    });
    if (!response.ok) {
      setError("Your profile could not be saved. Please check the fields and try again.");
      throw new Error("profile_save_failed");
    }
    window.location.replace("/teacher/onboarding");
  }

  if (loading) {
    return <PortalFrame><p className="text-sm text-white/80">Loading your registration…</p></PortalFrame>;
  }

  if (error && !snapshot) {
    return (
      <PortalFrame>
        <Card className="w-full max-w-md border-0 shadow-2xl shadow-black/20">
          <CardContent className="space-y-4 py-10 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <Button type="button" onClick={() => void load()}>Try again</Button>
            <LogoutButton redirectTo="/teacher/login" variant="outline" className="w-full" />
          </CardContent>
        </Card>
      </PortalFrame>
    );
  }

  if (snapshot?.stage === "profile_required" && snapshot.application) {
    const initial: TeacherProfileInput = {
      displayName: snapshot.application.fullName,
      bio: "",
      specialties: [],
      experienceYears: 0,
      videoPlatforms: snapshot.application.videoPlatforms,
    };
    return (
      <PortalFrame>
        <Card className="w-full max-w-lg border-0 shadow-2xl shadow-black/20">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><GraduationCap className="h-7 w-7" /></div>
            <CardTitle className="text-2xl">Finish your teaching profile</CardTitle>
            <CardDescription className="text-base leading-relaxed">Your account is saved. Complete the final profile step so our admin team can review it.</CardDescription>
          </CardHeader>
          <CardContent>
            {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
            <TeacherProfileForm initial={initial} onSubmit={submitProfile} submitLabel="Submit profile for review" />
            <LogoutButton redirectTo="/teacher/login" variant="outline" className="mt-4 w-full" />
          </CardContent>
        </Card>
      </PortalFrame>
    );
  }

  const stageContent = snapshot?.stage === "approval_pending"
    ? {
        icon: <Clock3 className="h-7 w-7" />,
        title: "Profile under review",
        description: "Your application and teaching profile are complete. You can sign in anytime to check this status; the teaching dashboard will open after approval.",
      }
    : snapshot?.stage === "on_leave"
      ? {
          icon: <Clock3 className="h-7 w-7" />,
          title: "Account currently on leave",
          description: "Your account is on leave. Please contact the administrator when you are ready to resume teaching.",
        }
      : snapshot?.stage === "rejected"
        ? {
            icon: <ShieldAlert className="h-7 w-7" />,
            title: "Application not approved",
            description: "This application is no longer under review. Please contact the administrator if you believe this is an error.",
          }
        : snapshot?.stage === "terminated"
          ? {
              icon: <ShieldAlert className="h-7 w-7" />,
              title: "Account access ended",
              description: "This teaching account is no longer active. Please contact the administrator if you need assistance.",
            }
        : {
            icon: <ShieldAlert className="h-7 w-7" />,
            title: "Account needs administrator review",
            description: "We found an incomplete account state. Your saved data remains intact; please contact the administrator for assistance.",
          };

  return (
    <PortalFrame>
      <Card className="w-full max-w-md border-0 shadow-2xl shadow-black/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">{stageContent.icon}</div>
          <CardTitle className="text-2xl">{stageContent.title}</CardTitle>
          <CardDescription className="text-base leading-relaxed">{stageContent.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {snapshot?.stage === "approval_pending" && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Registration steps completed
            </div>
          )}
          <Button type="button" variant="outline" className="w-full" onClick={() => void load()}>Refresh status</Button>
          <LogoutButton redirectTo="/teacher/login" variant="outline" className="w-full" />
        </CardContent>
      </Card>
    </PortalFrame>
  );
}

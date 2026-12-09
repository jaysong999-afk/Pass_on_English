import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/session";
import { getTeacherOnboardingSnapshotInDb } from "@/lib/teacher-onboarding/repository";

export async function GET() {
  const context = await getAuthContext();
  if (!context) {
    return NextResponse.json(
      { authenticated: false },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const teacherOnboarding =
    context.profile.role === "teacher"
      ? await getTeacherOnboardingSnapshotInDb(context.userId)
      : null;

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        id: context.userId,
        email: context.email,
      },
      profile: context.profile,
      ...(teacherOnboarding
        ? {
            next: teacherOnboarding.destination,
            teacherOnboardingStage: teacherOnboarding.stage,
          }
        : {}),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

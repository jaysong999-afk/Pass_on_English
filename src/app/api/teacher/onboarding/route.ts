import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { isAuthError } from "@/lib/auth/errors";
import { getTeacherOnboardingSnapshotInDb } from "@/lib/teacher-onboarding/repository";

export async function GET() {
  try {
    const context = await requireRole("teacher");
    const snapshot = await getTeacherOnboardingSnapshotInDb(context.userId);
    return NextResponse.json({ snapshot }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.code }, { status: error.status });
    }
    console.error("[teacher/onboarding GET]", error);
    return NextResponse.json({ error: "onboarding_fetch_failed" }, { status: 500 });
  }
}

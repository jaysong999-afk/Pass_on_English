import { NextResponse } from "next/server";
import { addLearner, ensureAccountSession, getAccountSession } from "@/lib/account-store";
import { learnerToLegacyProfile } from "@/lib/student-profile-store";
import { normalizeSelectableCoursePurposes } from "@/lib/student-survey-labels";
import { parseStudentInterests } from "@/lib/student-interests";

export async function POST(request: Request) {
  try {
    const sessionLoaded = await ensureAccountSession();
    if (!sessionLoaded) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    if (sessionLoaded.account.accountType !== "guardian") {
      return NextResponse.json({ error: "guardian_account_required" }, { status: 403 });
    }

    const body = await request.json();

    const fullName = String(body.fullName ?? "").trim();
    const englishName = String(body.englishName ?? "").trim();
    const dateOfBirth = String(body.dateOfBirth ?? "").trim();
    const purposes = normalizeSelectableCoursePurposes(body.purposes);
    const interestsHobbies = parseStudentInterests(body.interestsHobbies);

    if (!fullName || !englishName || !dateOfBirth || !purposes) {
      return NextResponse.json({ error: "missing_fields" }, { status: 400 });
    }
    if (!interestsHobbies.valid) {
      return NextResponse.json({ error: "invalid_interests_hobbies" }, { status: 400 });
    }

    const learner = await addLearner({
      fullName,
      englishName,
      dateOfBirth,
      purposes,
      interestsHobbies: interestsHobbies.value,
    });

    return NextResponse.json(
      {
        learner,
        session: getAccountSession(),
        legacyProfile: learnerToLegacyProfile(learner),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[student/learners POST]", error);
    return NextResponse.json({ error: "learner_create_failed" }, { status: 500 });
  }
}

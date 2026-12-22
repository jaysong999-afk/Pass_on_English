import { NextResponse } from "next/server";
import { ensureAccountSession, updateAccountProfile } from "@/lib/account-store";
import type { CountryCode, VideoPlatform } from "@/types";
import { parseStudentInterests } from "@/lib/student-interests";

const VALID_COUNTRIES: CountryCode[] = ["KR", "CN", "PH", "OTHER"];

interface ParsedLearnerChange {
  id: string;
  englishName?: string;
  videoPlatforms?: VideoPlatform[];
  interestsHobbies?: string | null;
  invalidPlatforms: boolean;
  invalidInterests: boolean;
}

export async function PATCH(request: Request) {
  const current = await ensureAccountSession();
  if (!current) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const phone = String(body?.phone ?? current.account.phone).trim();
  const country = String(body?.country ?? current.account.country) as CountryCode;
  const requestedLearners: unknown[] = Array.isArray(body?.learners) ? body.learners : [];
  if (!phone) {
    return NextResponse.json({ error: "missing_fields" }, { status: 400 });
  }
  if (phone.length > 30 || !VALID_COUNTRIES.includes(country)) {
    return NextResponse.json({ error: "invalid_length" }, { status: 400 });
  }

  const ownedLearners = new Map(current.learners.map((learner) => [learner.id, learner]));
  const parsedLearners: ParsedLearnerChange[] = requestedLearners.map((item: unknown) => {
      const value = item as {
        id?: unknown;
        englishName?: unknown;
        videoPlatforms?: unknown;
        interestsHobbies?: unknown;
      };
      const hasInterests = Object.prototype.hasOwnProperty.call(value, "interestsHobbies");
      const rawPlatforms = Array.isArray(value.videoPlatforms) ? value.videoPlatforms : undefined;
      const interests = hasInterests
        ? parseStudentInterests(value.interestsHobbies)
        : { valid: true as const, value: null };
      return {
        id: String(value.id ?? ""),
        englishName: value.englishName == null ? undefined : String(value.englishName).trim(),
        videoPlatforms: rawPlatforms
          ? rawPlatforms.filter(
              (platform): platform is VideoPlatform => platform === "ZOOM" || platform === "VOOV"
            )
          : undefined,
        invalidPlatforms: Boolean(rawPlatforms?.some((platform) => platform !== "ZOOM" && platform !== "VOOV")),
        interestsHobbies: hasInterests && interests.valid ? interests.value : undefined,
        invalidInterests: hasInterests && !interests.valid,
      };
    });
  if (parsedLearners.some((item) =>
    !ownedLearners.has(item.id) || item.invalidInterests || item.invalidPlatforms || (item.englishName !== undefined && (!item.englishName || item.englishName.length > 80)) || (item.videoPlatforms !== undefined && item.videoPlatforms.length === 0)
  )) {
    return NextResponse.json({ error: "invalid_learner" }, { status: 400 });
  }
  const learnerChanges = parsedLearners
    .filter((item) => {
      const learner = ownedLearners.get(item.id);
      return learner && (
        item.englishName !== learner.englishName ||
        JSON.stringify(item.videoPlatforms ?? learner.videoPlatforms) !== JSON.stringify(learner.videoPlatforms) ||
        (item.interestsHobbies !== undefined && item.interestsHobbies !== (learner.interestsHobbies ?? null))
      );
    })
    .map((item) => ({
      id: item.id,
      englishName: item.englishName,
      videoPlatforms: item.videoPlatforms,
      interestsHobbies: item.interestsHobbies,
    }));

  if (current.account.accountType !== "guardian" && learnerChanges.some((item: { id: string; englishName?: string }) => {
    const learner = ownedLearners.get(item.id);
    return item.englishName !== undefined && item.englishName !== learner?.englishName;
  })) {
    return NextResponse.json({ error: "invalid_learner" }, { status: 400 });
  }

  try {
    const session = await updateAccountProfile({
      ...(phone !== current.account.phone ? { phone } : {}),
      ...(country !== current.account.country ? { country } : {}),
      ...(learnerChanges.length > 0 ? { learners: learnerChanges } : {}),
    });
    if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    return NextResponse.json({ account: session.account, learners: session.learners });
  } catch (error) {
    console.error("[student/settings/profile PATCH]", error);
    return NextResponse.json({ error: "profile_update_failed" }, { status: 500 });
  }
}

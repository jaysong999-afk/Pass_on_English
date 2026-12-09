import assert from "node:assert/strict";
import fs from "node:fs";
import { classifyTeacherOnboardingState } from "../src/lib/teacher-onboarding/state.ts";

function read(path) {
  return fs.readFileSync(path, "utf8");
}

const cases = [
  [{ teacher: null, application: { id: "a1", status: "pending" } }, "profile_required"],
  [{ teacher: { status: "pending", applicationId: "a1" }, application: null }, "approval_pending"],
  [{ teacher: { status: "pending", applicationId: "a1" }, application: { id: "a1", status: "approved" } }, "inconsistent"],
  [{ teacher: { status: "active", applicationId: "a1" }, application: null }, "active"],
  [{ teacher: { status: "on_leave", applicationId: "a1" }, application: null }, "on_leave"],
  [{ teacher: null, application: { id: "a1", status: "rejected" } }, "rejected"],
  [{ teacher: { status: "terminated", applicationId: "a1" }, application: null }, "terminated"],
  [{ teacher: null, application: null }, "inconsistent"],
];

for (const [input, expected] of cases) {
  assert.equal(classifyTeacherOnboardingState(input).stage, expected);
}

const login = read("src/app/api/auth/login/route.ts");
assert.match(login, /getTeacherOnboardingSnapshotInDb/);
assert.doesNotMatch(login, /teacher\.status !== "active"/);
assert.match(login, /teacherOnboardingStage/);

const session = read("src/app/api/auth/session/route.ts");
assert.match(session, /getTeacherOnboardingSnapshotInDb/);
assert.match(session, /Cache-Control.*no-store/s);

const lifecycleRepository = read("src/lib/teacher-onboarding/repository.ts");
assert.match(lifecycleRepository, /select\("status, application_id"\)/);
assert.match(lifecycleRepository, /eq\("applicant_user_id", userId\)/);
assert.match(lifecycleRepository, /limit\(1\)/);
assert.doesNotMatch(lifecycleRepository, /select\("\*"\)/);

const profileRoute = read("src/app/api/teachers/profile/route.ts");
const profilePost = profileRoute.slice(profileRoute.indexOf("export async function POST"));
assert.doesNotMatch(profilePost, /ensureTeacherProfilesBootstrapped/);

const applicationRoute = read("src/app/api/teacher/applications/route.ts");
const applicationPost = applicationRoute.slice(applicationRoute.indexOf("export async function POST"));
assert.doesNotMatch(applicationPost, /ensureTeacherApplicationsBootstrapped/);
assert.doesNotMatch(applicationRoute, /listTeacherApplicationsInDb/);

const overview = read("src/lib/admin/teacher-overview-store.ts");
assert.doesNotMatch(overview, /pendingApplications \+ pendingTeachers/);
assert.match(overview, /pending: pendingTeachers/);

const teacherPage = read("src/app/admin/teachers/page.tsx");
assert.match(teacherPage, /useUrlTabState/);
assert.match(teacherPage, /filteredTeachers/);
assert.match(teacherPage, /admin\/reschedule\?tab=teacher/);

const adminApplicationPage = read("src/app/admin/teachers/applications/[id]/page.tsx");
assert.match(adminApplicationPage, /api\/admin\/teacher-applications/);
assert.doesNotMatch(adminApplicationPage, /fetchTeacherApplicationById/);

const reviewStore = read("src/lib/admin/admin-review-store.ts");
assert.match(reviewStore, /reviewTeacherApplicationInDb/);
assert.doesNotMatch(reviewStore, /listTeacherApplicationsInDb/);
assert.doesNotMatch(reviewStore, /warmTeacherProfileCache/);

assert.match(
  read("src/app/api/admin/teachers/[id]/route.ts"),
  /application_review_required/
);
assert.match(
  read("src/app/api/teachers/profile/[id]/route.ts"),
  /application_review_required/
);

for (const path of [
  "src/app/api/chat/rooms/route.ts",
  "src/app/api/chat/messages/route.ts",
  "src/app/api/lessons/reschedule/route.ts",
  "src/lib/auth/availability-access.ts",
  "src/lib/notifications/resolve-user-id.ts",
]) {
  assert.match(read(path), /assertTeacherIsActive|requireTeacherAuth/);
}

const migration = read("supabase/migrations/058_teacher_onboarding_lifecycle.sql");
assert.match(migration, /applicant_user_id uuid/);
assert.match(migration, /idx_teacher_applications_applicant_user/);
assert.match(migration, /admin_review_teacher_application/);
assert.match(migration, /FOR UPDATE/);
assert.match(migration, /public\.is_admin\(\)/);
assert.match(migration, /REVOKE ALL.*FROM anon/);

console.log("Teacher onboarding lifecycle checks passed.");

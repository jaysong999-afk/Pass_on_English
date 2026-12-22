import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const [
  migration,
  parser,
  signupPage,
  addLearnerPage,
  interestsField,
  accountRoute,
  learnerRoute,
  settingsRoute,
  settingsPage,
  accountRepository,
  registrationRepository,
  adminReview,
  adminStudentDetail,
  teacherContext,
  teacherDetail,
  teacherHub,
  notificationRepository,
] = await Promise.all([
  read("supabase/migrations/059_student_interests_hobbies.sql"),
  read("src/lib/student-interests.ts"),
  read("src/app/[locale]/signup/page.tsx"),
  read("src/app/[locale]/student/learners/new/page.tsx"),
  read("src/components/student/StudentInterestsField.tsx"),
  read("src/app/api/student/account/route.ts"),
  read("src/app/api/student/learners/route.ts"),
  read("src/app/api/student/settings/profile/route.ts"),
  read("src/app/[locale]/student/settings/page.tsx"),
  read("src/lib/accounts/repository.ts"),
  read("src/lib/student-registrations/repository.ts"),
  read("src/components/admin/AdminReviewCenter.tsx"),
  read("src/app/admin/students/[id]/page.tsx"),
  read("src/lib/teacher-lesson-context.ts"),
  read("src/components/teacher/TeacherLessonDetailCard.tsx"),
  read("src/components/teacher/TeacherMyLessonsHub.tsx"),
  read("src/lib/notifications/teacher-lesson-assignment.ts"),
]);

assert.match(migration, /ADD COLUMN IF NOT EXISTS interests_hobbies text/);
assert.match(migration, /char_length\(interests_hobbies\) <= 300/);
assert.doesNotMatch(migration, /CREATE\s+(?:UNIQUE\s+)?INDEX/i);
assert.match(parser, /MAX_STUDENT_INTERESTS_LENGTH = 300/);
assert.match(parser, /normalized \|\| null/);
console.log("PASS optional interests storage is bounded, nullable, and unindexed");

assert.match(signupPage, /<StudentInterestsField/);
assert.match(signupPage, /purposes,[\s\S]*interestsHobbies,/);
assert.match(addLearnerPage, /<StudentInterestsField/);
assert.match(addLearnerPage, /purposes, interestsHobbies/);
assert.match(interestsField, /maxLength=\{MAX_STUDENT_INTERESTS_LENGTH\}/);
assert.match(interestsField, /privacyNotice/);
assert.match(accountRoute, /parseStudentInterests\(body\.interestsHobbies\)/);
assert.match(learnerRoute, /parseStudentInterests\(body\.interestsHobbies\)/);
console.log("PASS signup and guardian add-child flows validate and submit interests");

assert.match(settingsPage, /learner\.interestsHobbies/);
assert.match(settingsPage, /<StudentInterestsField/);
assert.match(settingsRoute, /parseStudentInterests\(value\.interestsHobbies\)/);
assert.match(settingsRoute, /item\.interestsHobbies !== \(learner\.interestsHobbies \?\? null\)/);
assert.match(accountRepository, /interests_hobbies: learner\.interestsHobbies\?\.trim\(\) \|\| null/);
assert.doesNotMatch(settingsRoute, /setInterval|supabase\.channel/);
console.log("PASS settings updates only changed learner data without polling or realtime subscriptions");

assert.match(registrationRepository, /student:students\(interests_hobbies\)/);
assert.match(registrationRepository, /interestsHobbies: student\?\.interests_hobbies/);
assert.match(adminReview, /관심사·흥미·취미/);
assert.match(adminStudentDetail, /learner\?\.interestsHobbies/);
console.log("PASS administrator review and detail views reuse joined/current student data");

assert.match(teacherContext, /interestsHobbies: directoryEntry\?\.learner\.interestsHobbies/);
assert.match(teacherDetail, /Interests & Hobbies/);
assert.match(teacherHub, /Interests & hobbies:/);
assert.doesNotMatch(notificationRepository, /interestsHobbies|interests_hobbies/);
console.log("PASS teacher lesson UI receives interests without expanding push notification payloads");

console.log("Student interests boundaries verified.");

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = {
  constants: await readFile("src/lib/auth/constants.ts", "utf8"),
  request: await readFile("src/components/auth/PasswordRecoveryRequest.tsx", "utf8"),
  reset: await readFile("src/components/auth/PasswordResetForm.tsx", "utf8"),
  callback: await readFile("src/app/auth/callback/route.ts", "utf8"),
  recoveryRoute: await readFile("src/app/api/auth/password-recovery/route.ts", "utf8"),
  studentLogin: await readFile("src/app/[locale]/login/page.tsx", "utf8"),
  teacherLogin: await readFile("src/app/teacher/login/page.tsx", "utf8"),
  studentForgot: await readFile("src/app/[locale]/forgot-password/page.tsx", "utf8"),
  teacherForgot: await readFile("src/app/teacher/forgot-password/page.tsx", "utf8"),
};

assert.match(files.constants, /forgot-password\|reset-password/);
assert.match(files.constants, /"\/teacher\/forgot-password"/);
assert.match(files.constants, /"\/teacher\/reset-password"/);

assert.ok(files.studentLogin.includes('href={`/${locale}/forgot-password`}'));
assert.match(files.teacherLogin, /href="\/teacher\/forgot-password"/);

assert.match(files.request, /resetPasswordForEmail/);
assert.match(files.request, /redirectTo = `\$\{window\.location\.origin\}\/auth\/callback`/);
assert.match(files.request, /destination: resetPath/);
assert.match(files.request, /prevent account discovery/);
assert.doesNotMatch(files.request, /\.from\(/);

assert.match(files.reset, /auth\.getUser\(\)/);
assert.match(files.reset, /\/api\/auth\/password-recovery/);
assert.match(files.reset, /auth\.updateUser\(\{ password \}\)/);
assert.match(files.reset, /signOut\(\{ scope: "global" \}\)/);
assert.doesNotMatch(files.reset, /\.from\(/);
assert.match(files.callback, /isPasswordRecoveryPath\(next\)/);
assert.match(files.callback, /httpOnly: true/);
assert.match(files.recoveryRoute, /Cache-Control/);
assert.match(files.recoveryRoute, /isPasswordRecoveryPath\(destination\)/);

assert.match(files.studentForgot, /passonlearning@gmail\.com|PasswordRecoveryRequest/);
assert.match(files.teacherForgot, /PasswordRecoveryRequest/);

console.log("Password recovery boundary checks passed.");

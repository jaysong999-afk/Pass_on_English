import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolveLessonVideoPlatform } from "../src/lib/video-platforms.ts";

assert.equal(
  resolveLessonVideoPlatform(["VOOV"], ["ZOOM", "VOOV"], "ZOOM"),
  "VOOV",
  "an incompatible cached ZOOM fallback must not override a student's VOOV-only preference"
);
assert.equal(
  resolveLessonVideoPlatform(["ZOOM"], ["ZOOM", "VOOV"], "VOOV"),
  "ZOOM",
  "an incompatible cached VOOV value must not override a student's ZOOM-only preference"
);
assert.equal(
  resolveLessonVideoPlatform(["VOOV", "ZOOM"], ["ZOOM", "VOOV"], "ZOOM"),
  "ZOOM",
  "a stored platform should be preserved when both student and teacher support it"
);
assert.equal(
  resolveLessonVideoPlatform(["VOOV", "ZOOM"], ["ZOOM", "VOOV"]),
  "VOOV",
  "without a stored choice, the student's preference order should be used"
);

const selectorSource = await readFile(
  new URL("../src/components/shared/VideoPlatformSelector.tsx", import.meta.url),
  "utf8"
);
const studentSignupSource = await readFile(
  new URL("../src/app/[locale]/signup/page.tsx", import.meta.url),
  "utf8"
);
const teacherSignupSource = await readFile(
  new URL("../src/app/teacher/signup/page.tsx", import.meta.url),
  "utf8"
);
const studentAccountRoute = await readFile(
  new URL("../src/app/api/student/account/route.ts", import.meta.url),
  "utf8"
);

assert.match(
  selectorSource,
  /selectionMode = "multiple"/,
  "the shared selector must keep multiple selection as its default"
);
assert.match(
  selectorSource,
  /selectionMode === "single"[\s\S]*onChange\(\[platform\]\)/,
  "single-select mode must replace the selected platform"
);
assert.match(
  selectorSource,
  /option\.value === "ZOOM"[\s\S]*text-red-600[\s\S]*copy\.chinaZoomNotice/,
  "the China VPN notice must appear in the ZOOM card in red"
);
assert.match(
  studentSignupSource,
  /<VideoPlatformSelector[\s\S]*selectionMode="single"/,
  "student signup must use single platform selection"
);
assert.doesNotMatch(
  teacherSignupSource,
  /selectionMode="single"/,
  "teacher signup must retain the shared multiple-selection default"
);
assert.match(
  studentAccountRoute,
  /videoPlatforms\.length !== 1/,
  "student signup API must reject zero or multiple platforms"
);

console.log("Video platform resolution checks passed.");

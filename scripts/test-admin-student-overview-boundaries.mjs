import { readFileSync } from "node:fs";

function read(path) {
  return readFileSync(path, "utf8");
}

function expect(label, condition) {
  if (!condition) throw new Error(`FAIL ${label}`);
  console.log(`PASS ${label}`);
}

const listPage = read("src/app/admin/students/page.tsx");
const detailPage = read("src/app/admin/students/[id]/page.tsx");
const listRoute = read("src/app/api/admin/students/route.ts");
const detailRoute = read("src/app/api/admin/students/[id]/route.ts");
const overviewRepository = read("src/lib/admin/student-overview-store.ts");
const lessonRepository = read("src/lib/lessons/repository.ts");

expect(
  "student list avoids the global bootstrap path",
  !listRoute.includes("ensureAdminStudentsBootstrapped") &&
    listRoute.includes("listAdminStudentOverviewInDb")
);
expect(
  "student list exposes schedule and next lesson operations data",
  listPage.includes("정규 수업 일정") &&
    listPage.includes("다음 수업") &&
    listPage.includes("teacherOptions")
);
expect(
  "student list caches each tab and paginates locally",
  listPage.includes("payloads[requestedTab]") &&
    listPage.includes("PAGE_SIZE = 25")
);
expect(
  "student list reads narrow DB columns without auth user fan-out",
  overviewRepository.includes('select("id, full_name, english_name, country, gender, is_active")') &&
    !overviewRepository.includes("getUserById") &&
    !overviewRepository.includes('select("*")')
);
expect(
  "student detail loads histories only when their tab is opened",
  detailPage.includes("loadedSections") &&
    detailPage.includes("section=${section}") &&
    detailRoute.includes('section === "summary"')
);
expect(
  "student lesson history is bounded and cursor paginated",
  lessonRepository.includes("listStudentLessonsPageInDb") &&
    lessonRepository.includes("limit(limit + 1)") &&
    detailPage.includes("이전 수업 30건 더 보기")
);
expect(
  "student detail exposes profile, account, enrollment and adjustment data",
  detailPage.includes("관심사·흥미·취미") &&
    detailPage.includes("수업 플랫폼") &&
    detailPage.includes("시간대") &&
    detailPage.includes("학생 변경 한도") &&
    detailPage.includes("수업 조정")
);

console.log("Admin student overview boundary checks passed");

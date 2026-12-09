import fs from "node:fs";

let passed = 0;

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function expect(label, condition) {
  if (!condition) throw new Error(`FAIL ${label}`);
  passed += 1;
  console.log(`PASS ${label}`);
}

const loginPage = read("src/app/admin/login/page.tsx");
const securityPage = read("src/app/admin/security/page.tsx");
const adminShell = read("src/components/admin/AdminAppShell.tsx");
const middleware = read("src/middleware.ts");
const tabs = read("src/components/ui/tabs.tsx");
const tabState = read("src/hooks/useUrlTabState.ts");
const reviewCenter = read("src/components/admin/AdminReviewCenter.tsx");
const operationsCenter = read("src/components/admin/operations/AdminOperationsCenter.tsx");
const studentsPage = read("src/app/admin/students/page.tsx");
const studentDetail = read("src/app/admin/students/[id]/page.tsx");
const teacherDetail = read("src/app/admin/teachers/[id]/page.tsx");
const messagesHub = read("src/components/admin/messages/AdminMessagesHub.tsx");

expect(
  "admin login performs one full navigation after authentication",
  loginPage.includes("window.location.replace(nextPath)") &&
    !loginPage.includes("router.refresh()")
);
expect(
  "MFA verification performs one full navigation",
  securityPage.includes("window.location.replace(nextPath)") &&
    !securityPage.includes("router.refresh()")
);
expect(
  "admin links do not prefetch while the security page is active",
  adminShell.includes('prefetch={pathname !== "/admin/security"}')
);
expect(
  "MFA redirects are explicitly non-cacheable",
  middleware.includes('redirect.headers.set("Cache-Control", "private, no-store")')
);
expect(
  "tab triggers cannot submit a surrounding form",
  tabs.includes('type="button"')
);
expect(
  "URL tab state survives refresh and browser history navigation",
  tabState.includes("window.history.pushState") &&
    tabState.includes('window.addEventListener("popstate"')
);
expect("review center persists its selected tab", reviewCenter.includes("useUrlTabState(REVIEW_TABS"));
expect("operations center persists its selected tab", operationsCenter.includes("useUrlTabState(OPERATIONS_TABS"));
expect("student list persists its selected tab", studentsPage.includes("useUrlTabState(STUDENT_LIST_TABS"));
expect("student detail persists its selected tab", studentDetail.includes("useUrlTabState(STUDENT_DETAIL_TABS"));
expect("teacher detail persists its selected tab", teacherDetail.includes("useUrlTabState(TEACHER_DETAIL_TABS"));
expect(
  "message tabs update browser history without a server navigation",
  messagesHub.includes("replaceBrowserSearchParams(params)") &&
    !messagesHub.includes("router.replace")
);

console.log(`Admin navigation boundary checks passed: ${passed}`);

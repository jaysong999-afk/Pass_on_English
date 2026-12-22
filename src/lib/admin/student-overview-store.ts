import type {
  CountryCode,
  EnrollmentStatus,
  PaymentStatus,
  StudentEnrollment,
  StudentGender,
} from "@/types";
import { getEnrollmentsByStudent } from "@/lib/enrollment-store-sync";
import { getAllStudentDirectoryEntries } from "@/lib/students/student-directory-store-sync";
import { getStudentDisplayName } from "@/lib/student-display-name";
import { sumActiveSessionBalance } from "@/lib/sessions";
import { createBootstrapDbClient } from "@/lib/supabase/db-client";
import { formatPlanLabel } from "@/lib/pricing-plan-display";
import { formatScheduleDays } from "@/lib/teacher-availability";
import { sessionEndTime } from "@/lib/availability/time-utils";
import type { SlotStartTime } from "@/lib/availability/types";

export type AdminStudentListTab = "active" | "past";

export interface AdminStudentListItem {
  id: string;
  displayName: string;
  legalName: string;
  country: CountryCode;
  gender?: StudentGender;
  planLabel?: string;
  teacherName?: string;
  teacherId?: string;
  paymentStatus: PaymentStatus;
  enrollmentStatus?: EnrollmentStatus;
  sessionsRemaining: number;
  sessionsTotal: number;
  scheduleLabel?: string;
  nextLessonAt?: string;
  activeEnrollmentCount: number;
  hasScheduleIssue: boolean;
  isActive: boolean;
}

export interface AdminStudentListSummary {
  active: number;
  paymentReview: number;
  expiringSoon: number;
  scheduleIssue: number;
}

export interface AdminStudentListPayload {
  students: AdminStudentListItem[];
  summary?: AdminStudentListSummary;
  teacherOptions: Array<{ id: string; name: string }>;
}

interface StudentOverviewRow {
  id: string;
  full_name: string;
  english_name: string | null;
  country: CountryCode | null;
  gender: StudentGender | null;
  is_active: boolean;
}

interface StudentOverviewEnrollmentRow {
  id: string;
  student_id: string;
  teacher_id: string;
  status: EnrollmentStatus;
  payment_status: PaymentStatus;
  sessions_total: number;
  sessions_completed: number;
  sessions_remaining: number | null;
  preferred_slot_time: string | null;
  started_at: string | null;
  created_at: string;
  teacher:
    | { display_name: string | null }
    | Array<{ display_name: string | null }>
    | null;
  plan:
    | {
        plan_type: string;
        sessions_count: number;
        session_minutes: number;
        description: {
          ko?: { name?: string };
          "zh-CN"?: { name?: string };
          schedule_days?: string[];
        } | null;
      }
    | Array<{
        plan_type: string;
        sessions_count: number;
        session_minutes: number;
        description: {
          ko?: { name?: string };
          "zh-CN"?: { name?: string };
          schedule_days?: string[];
        } | null;
      }>
    | null;
}

interface StudentNextLessonRow {
  student_id: string;
  scheduled_at: string;
}

const OPEN_ENROLLMENT_STATUSES: EnrollmentStatus[] = [
  "active",
  "expiring_soon",
  "pending_payment",
];

const STUDENT_OVERVIEW_ENROLLMENT_SELECT = `
  id,
  student_id,
  teacher_id,
  status,
  payment_status,
  sessions_total,
  sessions_completed,
  sessions_remaining,
  preferred_slot_time,
  started_at,
  created_at,
  teacher:teachers!enrollments_teacher_id_fkey(display_name),
  plan:pricing_plans!enrollments_plan_id_fkey(
    plan_type,
    sessions_count,
    session_minutes,
    description
  )
`;

function joinedOne<T>(value: T | T[] | null): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

function displayName(row: StudentOverviewRow): string {
  return row.english_name?.trim() || row.full_name.trim() || "이름 없음";
}

function enrollmentRecency(row: StudentOverviewEnrollmentRow): string {
  return row.started_at || row.created_at;
}

function isOpenEnrollment(row: StudentOverviewEnrollmentRow): boolean {
  return OPEN_ENROLLMENT_STATUSES.includes(row.status);
}

function isUsableOverviewEnrollment(row: StudentOverviewEnrollmentRow): boolean {
  return (
    (row.status === "active" || row.status === "expiring_soon") &&
    row.payment_status === "confirmed"
  );
}

function primaryEnrollment(
  enrollments: StudentOverviewEnrollmentRow[]
): StudentOverviewEnrollmentRow | undefined {
  return [...enrollments].sort((a, b) => {
    const aOpen = isOpenEnrollment(a) ? 1 : 0;
    const bOpen = isOpenEnrollment(b) ? 1 : 0;
    if (aOpen !== bOpen) return bOpen - aOpen;
    return enrollmentRecency(b).localeCompare(enrollmentRecency(a));
  })[0];
}

function overviewPlanLabel(row: StudentOverviewEnrollmentRow | undefined): string | undefined {
  if (!row) return undefined;
  const plan = joinedOne(row.plan);
  if (!plan) return undefined;
  return formatPlanLabel(
    {
      name: plan.description?.ko?.name?.trim() || plan.plan_type,
      nameZh: plan.description?.["zh-CN"]?.name?.trim() || undefined,
      sessionsCount: plan.sessions_count,
    },
    "ko"
  );
}

function overviewScheduleLabel(row: StudentOverviewEnrollmentRow | undefined): string | undefined {
  if (!row?.preferred_slot_time) return undefined;
  const plan = joinedOne(row.plan);
  const scheduleDays = plan?.description?.schedule_days ?? [];
  if (scheduleDays.length === 0) return undefined;

  const start = row.preferred_slot_time as SlotStartTime;
  const end = sessionEndTime(start, plan?.session_minutes ?? 20);
  return `${formatScheduleDays(scheduleDays, "ko")} ${start}-${end}`;
}

function buildOverviewItem(
  row: StudentOverviewRow,
  enrollments: StudentOverviewEnrollmentRow[]
): AdminStudentListItem {
  const openEnrollments = enrollments.filter(isOpenEnrollment);
  const primary = primaryEnrollment(enrollments);
  const activeEnrollmentCount = openEnrollments.length;
  const usable = enrollments.filter(isUsableOverviewEnrollment);
  const sessionsRemaining = usable.reduce(
    (sum, enrollment) =>
      sum +
      Math.max(
        0,
        enrollment.sessions_remaining ??
          enrollment.sessions_total - enrollment.sessions_completed
      ),
    0
  );
  const sessionsTotal = usable.reduce(
    (sum, enrollment) => sum + Math.max(0, enrollment.sessions_total),
    0
  );
  const scheduleLabel = overviewScheduleLabel(primary);
  const isActive = row.is_active && activeEnrollmentCount > 0;
  const teacher = joinedOne(primary?.teacher ?? null);

  return {
    id: row.id,
    displayName: displayName(row),
    legalName: row.full_name,
    country: row.country ?? "KR",
    gender: row.gender ?? undefined,
    planLabel: overviewPlanLabel(primary),
    teacherName: teacher?.display_name?.trim() || undefined,
    teacherId: primary?.teacher_id,
    paymentStatus: primary?.payment_status ?? "pending",
    enrollmentStatus: primary?.status,
    sessionsRemaining,
    sessionsTotal,
    scheduleLabel,
    activeEnrollmentCount,
    hasScheduleIssue: isActive && !scheduleLabel,
    isActive,
  };
}

async function attachNextLessons(items: AdminStudentListItem[]): Promise<void> {
  const studentIds = items.filter((item) => item.isActive).map((item) => item.id);
  if (studentIds.length === 0) return;
  const studentIdSet = new Set(studentIds);

  const supabase = createBootstrapDbClient();
  const { data, error } = await supabase
    .from("lessons")
    .select("student_id, scheduled_at")
    .in("status", ["scheduled", "reschedule_pending"])
    .eq("is_trial", false)
    .gte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(5000);

  if (error) {
    throw new Error(`admin_student_next_lessons_fetch_failed: ${error.message}`);
  }

  const nextByStudent = new Map<string, string>();
  for (const row of (data ?? []) as StudentNextLessonRow[]) {
    if (studentIdSet.has(row.student_id) && !nextByStudent.has(row.student_id)) {
      nextByStudent.set(row.student_id, row.scheduled_at);
    }
  }
  for (const item of items) {
    item.nextLessonAt = nextByStudent.get(item.id);
  }
}

/**
 * Admin-only list query. It deliberately avoids the global student directory,
 * Auth email fan-out and payment table bootstrap used by the legacy dashboard
 * read model. The base reads use only columns needed by this screen.
 */
export async function listAdminStudentOverviewInDb(
  tab: AdminStudentListTab = "active"
): Promise<AdminStudentListPayload> {
  const supabase = createBootstrapDbClient();
  const studentQuery = supabase
    .from("students")
    .select("id, full_name, english_name, country, gender, is_active")
    .order("created_at", { ascending: true })
    .limit(1000);
  let enrollmentQuery = supabase
    .from("enrollments")
    .select(STUDENT_OVERVIEW_ENROLLMENT_SELECT)
    .limit(3000);

  if (tab === "active") {
    enrollmentQuery = enrollmentQuery.in("status", OPEN_ENROLLMENT_STATUSES);
  }

  const [studentResult, enrollmentResult] = await Promise.all([
    studentQuery,
    enrollmentQuery,
  ]);
  if (studentResult.error) {
    throw new Error(`admin_students_fetch_failed: ${studentResult.error.message}`);
  }
  if (enrollmentResult.error) {
    throw new Error(`admin_student_enrollments_fetch_failed: ${enrollmentResult.error.message}`);
  }

  const enrollmentsByStudent = new Map<string, StudentOverviewEnrollmentRow[]>();
  for (const enrollment of (enrollmentResult.data ?? []) as unknown as StudentOverviewEnrollmentRow[]) {
    const rows = enrollmentsByStudent.get(enrollment.student_id) ?? [];
    rows.push(enrollment);
    enrollmentsByStudent.set(enrollment.student_id, rows);
  }

  const allItems = ((studentResult.data ?? []) as StudentOverviewRow[]).map((student) =>
    buildOverviewItem(student, enrollmentsByStudent.get(student.id) ?? [])
  );
  const students = allItems
    .filter((item) => (tab === "active" ? item.isActive : !item.isActive))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ko"));

  if (tab === "active") {
    await attachNextLessons(students);
  }

  const teacherOptions = Array.from(
    new Map(
      students.flatMap((item) =>
        item.teacherId && item.teacherName
          ? [[item.teacherId, { id: item.teacherId, name: item.teacherName }] as const]
          : []
      )
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name, "ko"));

  return {
    students,
    teacherOptions,
    summary:
      tab === "active"
        ? {
            active: students.length,
            paymentReview: students.filter((item) => item.paymentStatus === "reported").length,
            expiringSoon: students.filter((item) => item.enrollmentStatus === "expiring_soon").length,
            scheduleIssue: students.filter((item) => item.hasScheduleIssue).length,
          }
        : undefined,
  };
}

function isCurrentlyEnrolled(studentId: string, rowActive: boolean): boolean {
  if (!rowActive) return false;
  const enrollments = getEnrollmentsByStudent(studentId);
  return enrollments.some((e) => OPEN_ENROLLMENT_STATUSES.includes(e.status));
}

function cachedScheduleLabel(enrollment: StudentEnrollment | undefined): string | undefined {
  if (!enrollment?.preferredSlotTime || !enrollment.scheduleDays?.length) return undefined;
  const start = enrollment.preferredSlotTime as SlotStartTime;
  const end = sessionEndTime(start, enrollment.sessionMinutes ?? 20);
  return `${formatScheduleDays(enrollment.scheduleDays, "ko")} ${start}-${end}`;
}

/** Legacy process-local read model retained for dashboard counters. */
export function getAdminStudentListItems(tab: AdminStudentListTab = "active"): AdminStudentListItem[] {
  const items = getAllStudentDirectoryEntries().map((entry) => {
    const enrollments = getEnrollmentsByStudent(entry.student.id).sort((a, b) =>
      b.startDate.localeCompare(a.startDate)
    );
    const openEnrollments = enrollments.filter(
      (e) => e.status !== "completed" && e.status !== "cancelled"
    );
    const balance = sumActiveSessionBalance(enrollments);
    const primary =
      openEnrollments.find((e) => OPEN_ENROLLMENT_STATUSES.includes(e.status)) ??
      enrollments[0];
    const isActive = isCurrentlyEnrolled(entry.student.id, entry.isActive);
    const scheduleLabel = cachedScheduleLabel(primary);

    return {
      id: entry.student.id,
      displayName: getStudentDisplayName(entry.student),
      legalName: entry.student.fullName,
      country: entry.student.country,
      gender: entry.student.gender,
      planLabel: primary?.planLabel ?? entry.student.planLabel,
      teacherName: primary?.teacherName ?? entry.student.teacherName,
      teacherId: primary?.teacherId,
      paymentStatus: primary?.paymentStatus ?? entry.student.paymentStatus,
      enrollmentStatus: primary?.status,
      sessionsRemaining: balance.remaining,
      sessionsTotal: balance.total,
      scheduleLabel,
      activeEnrollmentCount: openEnrollments.length,
      hasScheduleIssue: isActive && !scheduleLabel,
      isActive,
    };
  });

  return items
    .filter((item) => (tab === "active" ? item.isActive : !item.isActive))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ko"));
}

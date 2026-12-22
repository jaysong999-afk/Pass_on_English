"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { AdminEnrollmentRefundDialog } from "@/components/admin/AdminEnrollmentRefundDialog";
import { EnrollmentSessionEditor } from "@/components/admin/EnrollmentSessionEditor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUrlTabState } from "@/hooks/useUrlTabState";
import type { AdminStudentDetail } from "@/lib/admin/student-detail-store";
import { CANONICAL_TIMEZONE } from "@/lib/availability/constants";
import type { FinalizedEnrollmentRefund } from "@/lib/refunds/types";
import { formatCefrLevel, formatCoursePurposes } from "@/lib/student-survey-labels";
import { formatSessionBalance, getSessionsUsed, isUsableEnrollment, sumActiveSessionBalance } from "@/lib/sessions";
import { formatCurrency, formatDate, formatTime } from "@/lib/utils";
import type {
  EnrollmentStatus,
  Lesson,
  LessonFeedback,
  LessonRescheduleRequest,
  MonthlyGrowthReport,
  PaymentStatus,
} from "@/types";

const STUDENT_DETAIL_TABS = [
  "enrollments",
  "lessons",
  "payments",
  "feedback",
  "reports",
  "reschedule",
  "adjustments",
  "chat",
] as const;
type DetailTab = (typeof STUDENT_DETAIL_TABS)[number];
type StudentSummary = AdminStudentDetail & { nextLesson?: Lesson };

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  confirmed: "확인됨",
  reported: "입금 확인 요청",
  pending: "대기",
  rejected: "거절",
};
const ENROLLMENT_STATUS: Record<EnrollmentStatus, string> = {
  active: "수강 중",
  expiring_soon: "종료 임박",
  completed: "완료",
  pending_payment: "결제 대기",
  cancelled: "취소됨",
};
const LESSON_STATUS: Record<Lesson["status"], string> = {
  scheduled: "예정",
  completed: "완료",
  cancelled: "취소",
  reschedule_pending: "변경 대기",
  pending_payment: "결제 대기",
};
const ACCOUNT_TYPE_LABELS = { self: "본인 수강", guardian: "보호자 관리" };
const REGISTRATION_STATUS = { pending: "확인 대기", confirmed: "확인됨", rejected: "거절" };
const RESCHEDULE_STATUS: Record<LessonRescheduleRequest["status"], string> = {
  pending_student_approval: "학생 승인 대기",
  pending_teacher_approval: "강사 승인 대기",
  approved: "승인",
  rejected: "거절",
  cancelled: "취소",
};
const DAY_LABELS: Record<string, string> = {
  mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토", sun: "일",
  monday: "월", tuesday: "화", wednesday: "수", thursday: "목", friday: "금", saturday: "토", sunday: "일",
};

function dateTime(value?: string): string {
  if (!value) return "미입력";
  return `${formatDate(value, "ko")} ${formatTime(value, "ko", CANONICAL_TIMEZONE)}`;
}

function enrollmentSchedule(enrollment: AdminStudentDetail["enrollments"][number]): string {
  if (!enrollment.preferredSlotTime || !enrollment.scheduleDays?.length) return "정규 일정 미등록";
  const days = enrollment.scheduleDays.map((day) => DAY_LABELS[day.toLowerCase()] ?? day).join("·");
  return `${days} ${enrollment.preferredSlotTime} (${enrollment.sessionMinutes ?? 20}분)`;
}

function platformLabel(values?: string[]): string {
  if (!values?.length) return "미입력";
  return values.map((value) => value.toUpperCase()).join(", ");
}

export default function AdminStudentDetailPage() {
  const params = useParams();
  const studentId = params.id as string;
  const [tab, setTab] = useUrlTabState(STUDENT_DETAIL_TABS, "enrollments");
  const [detail, setDetail] = useState<StudentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadedSections, setLoadedSections] = useState<Set<DetailTab>>(
    () => new Set(["enrollments", "adjustments"])
  );
  const [sectionLoading, setSectionLoading] = useState<DetailTab | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<DetailTab, string>>>({});
  const [lessonCursor, setLessonCursor] = useState<string | undefined>();
  const [lessonPageLoading, setLessonPageLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch(`/api/admin/students/${studentId}?section=summary`, { cache: "no-store" });
      if (!response.ok) throw new Error("학생 정보를 불러오지 못했습니다.");
      const summary = (await response.json()) as StudentSummary;
      setDetail((current) => ({
        ...summary,
        payments: current?.payments ?? [],
        lessons: current?.lessons ?? [],
        feedbacks: current?.feedbacks ?? [],
        reports: current?.reports ?? [],
        rescheduleRequests: current?.rescheduleRequests ?? [],
        chatRooms: current?.chatRooms ?? [],
      }));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "학생 정보를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const loadSection = useCallback(async (section: DetailTab, force = false) => {
    if (section === "enrollments" || section === "adjustments") return;
    if (!force && loadedSections.has(section)) return;
    setSectionLoading(section);
    setSectionErrors((current) => ({ ...current, [section]: undefined }));
    try {
      const response = await fetch(`/api/admin/students/${studentId}?section=${section}`, { cache: "no-store" });
      if (!response.ok) throw new Error("이력을 불러오지 못했습니다.");
      const data = await response.json();
      setDetail((current) => {
        if (!current) return current;
        if (section === "lessons") return { ...current, lessons: data.lessons ?? [] };
        if (section === "payments") return { ...current, payments: data.payments ?? [] };
        if (section === "feedback") return { ...current, feedbacks: data.feedbacks ?? [] };
        if (section === "reports") return { ...current, reports: data.reports ?? [] };
        if (section === "reschedule") return { ...current, rescheduleRequests: data.rescheduleRequests ?? [] };
        if (section === "chat") return { ...current, chatRooms: data.chatRooms ?? [] };
        return current;
      });
      if (section === "lessons") setLessonCursor(data.nextCursor);
      setLoadedSections((current) => new Set(current).add(section));
    } catch (error) {
      setSectionErrors((current) => ({
        ...current,
        [section]: error instanceof Error ? error.message : "이력을 불러오지 못했습니다.",
      }));
    } finally {
      setSectionLoading((current) => (current === section ? null : current));
    }
  }, [loadedSections, studentId]);

  useEffect(() => {
    void loadSection(tab);
  }, [loadSection, tab]);

  async function loadMoreLessons() {
    if (!lessonCursor || lessonPageLoading) return;
    setLessonPageLoading(true);
    try {
      const response = await fetch(
        `/api/admin/students/${studentId}?section=lessons&before=${encodeURIComponent(lessonCursor)}`,
        { cache: "no-store" }
      );
      if (!response.ok) throw new Error("추가 수업을 불러오지 못했습니다.");
      const data = await response.json();
      setDetail((current) => current ? { ...current, lessons: [...current.lessons, ...(data.lessons ?? [])] } : current);
      setLessonCursor(data.nextCursor);
    } catch (error) {
      setSectionErrors((current) => ({
        ...current,
        lessons: error instanceof Error ? error.message : "추가 수업을 불러오지 못했습니다.",
      }));
    } finally {
      setLessonPageLoading(false);
    }
  }

  const pendingEnrollment = detail?.enrollments.find(
    (enrollment) =>
      enrollment.status === "pending_payment" &&
      (enrollment.paymentStatus === "reported" || enrollment.paymentStatus === "pending")
  );

  async function handlePaymentAction(action: "confirm_payment" | "reject_payment") {
    if (!pendingEnrollment) return;
    setActionLoading(true);
    setActionError("");
    try {
      const response = await fetch(`/api/enrollments/${pendingEnrollment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) throw new Error("처리에 실패했습니다.");
      await loadSummary();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "네트워크 오류가 발생했습니다.");
    } finally {
      setActionLoading(false);
    }
  }

  const handleRefundFinalized = useCallback((result: FinalizedEnrollmentRefund) => {
    setDetail((current) => current ? {
      ...current,
      enrollments: current.enrollments.map((enrollment) =>
        enrollment.id === result.enrollmentId
          ? { ...enrollment, status: "cancelled", sessionsRemaining: 0, cancelReason: `refund:${result.refundId}` }
          : enrollment
      ),
      lessons: current.lessons.map((lesson) =>
        lesson.enrollmentId === result.enrollmentId &&
        ["scheduled", "reschedule_pending", "pending_payment"].includes(lesson.status)
          ? { ...lesson, status: "cancelled", cancelReason: "enrollment_refund", unpaidForTeacher: true }
          : lesson
      ),
    } : current);
  }, []);

  if (loading && !detail) return <DetailLoading />;
  if (!detail) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-medium text-red-700">{loadError || "학생을 찾을 수 없습니다."}</p>
        <Button className="mt-4" variant="outline" onClick={() => void loadSummary()}>다시 시도</Button>
      </div>
    );
  }

  const { student, displayName, legalName, accountHolder, learner } = detail;
  const paymentStatus = pendingEnrollment?.paymentStatus ?? student.paymentStatus;
  const activeEnrollments = detail.enrollments.filter(isUsableEnrollment);
  const activeBalance = sumActiveSessionBalance(detail.enrollments);
  const primaryEnrollment = activeEnrollments[0] ?? detail.enrollments[0];

  function sectionState(section: DetailTab, content: ReactNode) {
    if (sectionLoading === section && !loadedSections.has(section)) return <SectionLoading />;
    if (sectionErrors[section] && !loadedSections.has(section)) {
      return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm text-red-700">{sectionErrors[section]}</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={() => void loadSection(section, true)}>다시 시도</Button>
        </div>
      );
    }
    return content;
  }

  return (
    <div className="space-y-6">
      <Card className="border-brand-100 bg-mint-50/50">
        <CardContent className="flex flex-col gap-5 p-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-ink">{displayName}</h2>
            {legalName !== displayName && <p className="mt-1 text-sm text-gray-500">실명: {legalName}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary">{student.country === "KR" ? "한국" : "중국"}</Badge>
              <Badge variant={paymentStatus === "confirmed" ? "success" : "warning"}>{PAYMENT_LABELS[paymentStatus]}</Badge>
              {learner?.registrationStatus && <Badge variant="outline">가입 {REGISTRATION_STATUS[learner.registrationStatus]}</Badge>}
              {student.trialUsed && <Badge variant="outline">체험 완료</Badge>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm lg:min-w-[520px]">
            <Stat label="최초 수강일" value={detail.firstEnrollmentDate ? formatDate(detail.firstEnrollmentDate, "ko") : "없음"} />
            <Stat label="잔여 수업" value={activeEnrollments.length ? formatSessionBalance(activeBalance.remaining, activeBalance.total) : "없음"} />
            <Stat label="정규 수업" value={primaryEnrollment ? enrollmentSchedule(primaryEnrollment) : "없음"} />
            <Stat label="다음 수업" value={detail.nextLesson ? dateTime(detail.nextLesson.scheduledAt) : "예정 없음"} />
          </div>
        </CardContent>
      </Card>

      {loadError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          최신 요약 정보를 갱신하지 못했습니다. 현재 화면에는 이전 조회 결과가 표시됩니다.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader><CardTitle className="text-base">학습자 프로필</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Row label="학습자 ID" value={student.id} mono />
            <Row label="성별" value={student.gender === "male" ? "남성" : student.gender === "female" ? "여성" : "미입력"} />
            <Row label="영어 이름" value={displayName} />
            <Row label="실명" value={legalName} />
            <Row label="생년월일" value={student.dateOfBirth ? formatDate(student.dateOfBirth, "ko") : "미입력"} />
            <Row label="영어 수준" value={formatCefrLevel(student.englishLevel)} />
            <Row label="수강 목적" value={formatCoursePurposes(student.purposes)} />
            <Row label="관심사·흥미·취미" value={learner?.interestsHobbies || "미입력"} />
            <Row label="수업 플랫폼" value={platformLabel(learner?.videoPlatforms)} />
            <Row label="연락 이메일" value={student.email ?? "미입력"} />
            <Row label="연락 전화" value={student.phone ?? "미입력"} />
            <Row label="기타 메모" value={learner?.surveyNotes || "미입력"} />
            <Row label="가입 상태" value={learner?.registrationStatus ? REGISTRATION_STATUS[learner.registrationStatus] : "확인됨"} />
            <Row label="등록일" value={learner?.createdAt ? formatDate(learner.createdAt, "ko") : "미입력"} />
            <Row label="체험 수업" value={learner?.trialScheduledAt ? `${dateTime(learner.trialScheduledAt)} (${learner.trialDurationMinutes ?? 20}분)` : student.trialUsed ? "사용 완료" : "미예약"} />
            {learner?.trialLessonId && <Row label="체험 수업 ID" value={learner.trialLessonId} mono />}
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader><CardTitle className="text-base">계정 및 현재 수강</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {accountHolder ? (
              <div className="space-y-2 rounded-xl border bg-gray-50 p-4">
                <p className="text-xs font-semibold text-gray-500">결제 및 연락 계정</p>
                <Row label="계정 ID" value={accountHolder.id} mono />
                <Row label="계정주" value={accountHolder.fullName} />
                <Row label="유형" value={ACCOUNT_TYPE_LABELS[accountHolder.accountType]} />
                <Row label="이메일" value={accountHolder.email} />
                <Row label="전화" value={accountHolder.phone || "미입력"} />
                <Row label="시간대" value={accountHolder.timezone} />
                <Row label="계정 생성일" value={formatDate(accountHolder.createdAt, "ko")} />
              </div>
            ) : <p className="text-sm text-gray-500">연결된 계정 정보가 없습니다.</p>}

            {activeEnrollments.map((enrollment) => (
              <div key={enrollment.id} className="space-y-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{enrollment.planLabel}</p>
                    <p className="mt-0.5 text-xs text-gray-500">계약 ID: <span className="font-mono">{enrollment.id}</span></p>
                  </div>
                  <Badge variant="secondary">{ENROLLMENT_STATUS[enrollment.status]}</Badge>
                </div>
                <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                  <Row label="선생님" value={enrollment.teacherName} />
                  <Row label="커리큘럼" value={enrollment.curriculum || "미입력"} />
                  <Row label="정규 일정" value={enrollmentSchedule(enrollment)} />
                  <Row label="수업 현황" value={`${formatSessionBalance(enrollment.sessionsRemaining, enrollment.sessionsTotal)} (사용 ${getSessionsUsed(enrollment)}회)`} />
                  <Row label="학생 변경 한도" value={`${enrollment.studentRescheduleLimit ?? 2}회`} />
                  <Row label="수강 기간" value={`${formatDate(enrollment.startDate, "ko")} ~ ${formatDate(enrollment.endDate, "ko")}`} />
                  <Row label="수강료" value={formatCurrency(enrollment.amountKrw, "KRW")} />
                  <Row label="입금 상태" value={PAYMENT_LABELS[enrollment.paymentStatus]} />
                  <Row label="승인 일시" value={enrollment.confirmedAt ? dateTime(enrollment.confirmedAt) : "미승인"} />
                  <Row label="입금 기한" value={enrollment.paymentDeadlineAt ? dateTime(enrollment.paymentDeadlineAt) : "없음"} />
                  <Row label="이전 계약" value={enrollment.renewedFromEnrollmentId || "없음"} mono={Boolean(enrollment.renewedFromEnrollmentId)} />
                  <Row label="취소 사유" value={enrollment.cancelReason || "없음"} />
                </div>
                {(enrollment.status === "active" || enrollment.status === "expiring_soon") && enrollment.paymentStatus === "confirmed" && (
                  <AdminEnrollmentRefundDialog enrollmentId={enrollment.id} planLabel={enrollment.planLabel} onFinalized={handleRefundFinalized} />
                )}
              </div>
            ))}
            {activeEnrollments.length === 0 && <p className="text-sm text-gray-500">현재 이용 가능한 수강이 없습니다.</p>}
          </CardContent>
        </Card>
      </div>

      <EnrollmentSessionEditor studentId={student.id} studentName={displayName} />

      {pendingEnrollment && (
        <Card className="border-green-200 bg-green-50/50">
          <CardHeader><CardTitle className="text-base text-green-800">입금 확인</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-600">{pendingEnrollment.planLabel} · {formatCurrency(pendingEnrollment.amountKrw, "KRW")} · 확인 후 수강이 활성화됩니다.</p>
            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button disabled={actionLoading} onClick={() => handlePaymentAction("confirm_payment")}>입금 확인 및 수업 승인</Button>
              <Button variant="destructive" disabled={actionLoading} onClick={() => handlePaymentAction("reject_payment")}>거절</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value as DetailTab)}>
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="enrollments">수강 이력</TabsTrigger>
          <TabsTrigger value="lessons">수업</TabsTrigger>
          <TabsTrigger value="payments">결제</TabsTrigger>
          <TabsTrigger value="feedback">피드백</TabsTrigger>
          <TabsTrigger value="reports">성장 레포트</TabsTrigger>
          <TabsTrigger value="reschedule">변경 요청</TabsTrigger>
          <TabsTrigger value="adjustments">수업 조정</TabsTrigger>
          <TabsTrigger value="chat">채팅</TabsTrigger>
        </TabsList>

        <TabsContent value="enrollments" className="mt-4">
          <DataTable
            empty="수강 이력이 없습니다."
            rows={detail.enrollments}
            columns={[
              { header: "플랜", cell: (row) => <div><p className="font-medium">{row.planLabel}</p><p className="text-xs text-gray-500 font-mono">{row.id}</p></div> },
              { header: "선생님", cell: (row) => row.teacherName },
              { header: "정규 일정", cell: enrollmentSchedule },
              { header: "기간", cell: (row) => `${formatDate(row.startDate, "ko")} ~ ${formatDate(row.endDate, "ko")}` },
              { header: "수업", cell: (row) => formatSessionBalance(row.sessionsRemaining, row.sessionsTotal) },
              { header: "상태", cell: (row) => ENROLLMENT_STATUS[row.status] },
              { header: "입금", cell: (row) => PAYMENT_LABELS[row.paymentStatus] },
            ]}
          />
        </TabsContent>

        <TabsContent value="lessons" className="mt-4">
          {sectionState("lessons", <>
            <DataTable
              empty="수업 기록이 없습니다."
              rows={detail.lessons}
              columns={[
                { header: "일시", cell: (row) => dateTime(row.scheduledAt) },
                { header: "선생님", cell: (row) => row.teacherName },
                { header: "시간", cell: (row) => `${row.durationMinutes}분` },
                { header: "상태", cell: (row) => LESSON_STATUS[row.status] },
                { header: "출결·급여", cell: (row) => row.teacherNoShow ? "강사 노쇼" : row.studentAbsent ? "학생 결석" : row.unpaidForTeacher ? "급여 제외" : "정상" },
                { header: "운영 메모", cell: (row) => row.operationNote || row.cancelReason || "없음" },
              ]}
            />
            {lessonCursor && <div className="mt-4 text-center"><Button variant="outline" disabled={lessonPageLoading} onClick={() => void loadMoreLessons()}>{lessonPageLoading ? "불러오는 중" : "이전 수업 30건 더 보기"}</Button></div>}
          </>)}
        </TabsContent>

        <TabsContent value="payments" className="mt-4">
          {sectionState("payments", <DataTable
            empty="결제 기록이 없습니다."
            rows={detail.payments}
            columns={[
              { header: "일자", cell: (row) => formatDate(row.paidAt, "ko") },
              { header: "내역", cell: (row) => row.label },
              { header: "금액", cell: (row) => formatCurrency(row.amountKrw, "KRW") },
              { header: "입금자", cell: (row) => row.depositorName ?? "미입력" },
              { header: "상태", cell: (row) => PAYMENT_LABELS[row.status] },
            ]}
          />)}
        </TabsContent>

        <TabsContent value="feedback" className="mt-4">
          {sectionState("feedback", <FeedbackList rows={detail.feedbacks} />)}
        </TabsContent>
        <TabsContent value="reports" className="mt-4">
          {sectionState("reports", <ReportList rows={detail.reports} />)}
        </TabsContent>
        <TabsContent value="reschedule" className="mt-4">
          {sectionState("reschedule", <DataTable
            empty="변경 요청이 없습니다."
            rows={detail.rescheduleRequests}
            columns={[
              { header: "요청자", cell: (row) => row.initiator === "student" ? "학생" : "강사" },
              { header: "기존 일시", cell: (row) => dateTime(row.originalScheduledAt) },
              { header: "희망 일시", cell: (row) => dateTime(row.proposedScheduledAt) },
              { header: "상태", cell: (row) => RESCHEDULE_STATUS[row.status] },
              { header: "사유", cell: (row) => row.reason ?? "없음" },
              { header: "처리 정보", cell: (row) => row.closedReason ? `${row.closedReason} · ${dateTime(row.respondedAt)}` : row.respondedAt ? dateTime(row.respondedAt) : "미처리" },
            ]}
          />)}
        </TabsContent>

        <TabsContent value="adjustments" className="mt-4">
          <DataTable
            empty="수업 횟수 조정 이력이 없습니다."
            rows={detail.sessionAdjustments}
            columns={[
              { header: "일시", cell: (row) => dateTime(row.at) },
              { header: "플랜", cell: (row) => row.planLabel },
              { header: "변경", cell: (row) => `${row.previousRemaining}회 → ${row.newRemaining}회 (${row.deltaRemaining > 0 ? "+" : ""}${row.deltaRemaining})` },
              { header: "관리자", cell: (row) => row.adminName },
              { header: "사유", cell: (row) => row.reason || "없음" },
            ]}
          />
        </TabsContent>

        <TabsContent value="chat" className="mt-4">
          {sectionState("chat", <DataTable
            empty="채팅방이 없습니다."
            rows={detail.chatRooms}
            columns={[
              { header: "상대", cell: (row) => row.displayName },
              { header: "마지막 메시지", cell: (row) => row.lastMessage || "메시지 없음" },
              { header: "일시", cell: (row) => dateTime(row.lastMessageAt) },
              { header: "상태", cell: (row) => row.closedAt ? `종료 · ${row.closedReason ?? "사유 없음"}` : row.unread > 0 ? `읽지 않음 ${row.unread}건` : "정상" },
              { header: "", cell: (row) => <Button size="sm" variant="outline" asChild><Link href={`/admin/chat/${row.id}`}>열기</Link></Button> },
            ]}
          />)}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DetailLoading() {
  return <div className="space-y-4" aria-label="학생 정보 불러오는 중">{[128, 280, 220].map((height) => <div key={height} className="animate-pulse rounded-xl bg-gray-100" style={{ height }} />)}</div>;
}

function SectionLoading() {
  return <div className="space-y-2 rounded-xl border bg-white p-4">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-gray-100" />)}</div>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-gray-500">{label}</p><p className="mt-0.5 font-semibold text-ink">{value}</p></div>;
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="shrink-0 text-gray-500">{label}</span>
      <span className={`break-all text-right font-medium ${mono ? "font-mono text-xs" : ""}`}>{value}</span>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="py-10 text-center text-sm text-gray-500">{message}</p>;
}

function FeedbackList({ rows }: { rows: LessonFeedback[] }) {
  if (!rows.length) return <EmptyState message="피드백이 없습니다." />;
  return <div className="space-y-3">{rows.map((row) => (
    <Card key={row.id}>
      <CardHeader className="pb-2"><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle className="text-sm">{row.topic ?? "수업 피드백"}</CardTitle><span className="text-xs text-gray-500">{formatDate(row.lessonDate, "ko")}</span></div><p className="text-xs text-gray-500">{row.teacherName}</p></CardHeader>
      <CardContent className="grid gap-3 text-sm md:grid-cols-2"><InfoBlock label="피드백" value={row.feedback} /><InfoBlock label="과제" value={row.homework || "없음"} /><InfoBlock label="교재" value={row.textbook || "미입력"} /><InfoBlock label="진도" value={row.progressPages || "미입력"} /></CardContent>
    </Card>
  ))}</div>;
}

function ReportList({ rows }: { rows: MonthlyGrowthReport[] }) {
  if (!rows.length) return <EmptyState message="성장 레포트가 없습니다." />;
  return <div className="space-y-3">{rows.map((row) => (
    <Card key={row.id}>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{row.title}</CardTitle><p className="text-xs text-gray-500">{row.month} · {row.teacherName}</p></CardHeader>
      <CardContent className="grid gap-3 text-sm md:grid-cols-2"><InfoBlock label="수업 내용" value={row.lessonsCovered} /><InfoBlock label="향상된 점" value={row.progressMade} /><InfoBlock label="보완할 점" value={row.areasToWorkOn} /><InfoBlock label="다음 목표" value={row.nextMonthGoals} /><div className="md:col-span-2"><InfoBlock label="총평" value={row.overallComment} /></div></CardContent>
    </Card>
  ))}</div>;
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-medium text-gray-500">{label}</p><p className="mt-1 whitespace-pre-wrap text-gray-800">{value}</p></div>;
}

function DataTable<T>({ rows, columns, empty }: { rows: T[]; columns: { header: string; cell: (row: T) => ReactNode }[]; empty: string }) {
  if (!rows.length) return <EmptyState message={empty} />;
  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <Table className="min-w-[840px]">
        <TableHeader><TableRow>{columns.map((column, index) => <TableHead key={`${column.header}-${index}`}>{column.header}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((row, rowIndex) => <TableRow key={rowIndex}>{columns.map((column, columnIndex) => <TableCell key={`${column.header}-${columnIndex}`}>{column.cell(row)}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </div>
  );
}

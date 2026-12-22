"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUrlTabState } from "@/hooks/useUrlTabState";
import type {
  AdminStudentListItem,
  AdminStudentListPayload,
  AdminStudentListSummary,
  AdminStudentListTab,
} from "@/lib/admin/student-overview-store";
import { formatSessionBalance } from "@/lib/sessions";
import type { EnrollmentStatus, PaymentStatus } from "@/types";

const STUDENT_LIST_TABS = ["active", "past"] as const;
const PAGE_SIZE = 25;
type QuickFilter = "all" | "reported" | "expiring" | "schedule";

const paymentLabels: Record<
  PaymentStatus,
  { label: string; variant: "success" | "warning" | "secondary" | "destructive" }
> = {
  confirmed: { label: "확인됨", variant: "success" },
  reported: { label: "입금 확인 요청", variant: "warning" },
  pending: { label: "입금 대기", variant: "secondary" },
  rejected: { label: "거절", variant: "destructive" },
};

const enrollmentLabels: Partial<
  Record<EnrollmentStatus, { label: string; variant: "success" | "warning" | "secondary" | "destructive" }>
> = {
  active: { label: "수강 중", variant: "success" },
  expiring_soon: { label: "종료 임박", variant: "warning" },
  pending_payment: { label: "결제 대기", variant: "secondary" },
  completed: { label: "수강 완료", variant: "secondary" },
  cancelled: { label: "취소", variant: "destructive" },
};

const nextLessonFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatNextLesson(value?: string): string {
  return value ? `${nextLessonFormatter.format(new Date(value))} KST` : "예정 수업 없음";
}

function genderLabel(value?: AdminStudentListItem["gender"]): string {
  if (value === "male") return "남성";
  if (value === "female") return "여성";
  return "미입력";
}

function SummaryCard({
  label,
  value,
  description,
  active,
  onClick,
}: {
  label: string;
  value: number;
  description: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        active ? "border-brand-500 bg-mint-50" : "border-gray-200 bg-white hover:border-brand-200"
      }`}
    >
      <div className="text-xs font-medium text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-gray-950">{value}</div>
      <div className="mt-1 text-xs text-gray-500">{description}</div>
    </button>
  );
}

export default function AdminStudentsPage() {
  const [tab, setTab] = useUrlTabState(STUDENT_LIST_TABS, "active");
  const [payloads, setPayloads] = useState<Partial<Record<AdminStudentListTab, AdminStudentListPayload>>>({});
  const [loadingTab, setLoadingTab] = useState<AdminStudentListTab | null>("active");
  const [errors, setErrors] = useState<Partial<Record<AdminStudentListTab, string>>>({});
  const [search, setSearch] = useState("");
  const [teacherId, setTeacherId] = useState("all");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [page, setPage] = useState(1);

  const load = useCallback(
    async (requestedTab: AdminStudentListTab, force = false) => {
      if (!force && payloads[requestedTab]) return;
      setLoadingTab(requestedTab);
      setErrors((current) => ({ ...current, [requestedTab]: undefined }));
      try {
        const response = await fetch(`/api/admin/students?tab=${requestedTab}`, { cache: "no-store" });
        if (!response.ok) throw new Error("학생 정보를 불러오지 못했습니다.");
        const data = (await response.json()) as AdminStudentListPayload;
        setPayloads((current) => ({ ...current, [requestedTab]: data }));
      } catch (error) {
        setErrors((current) => ({
          ...current,
          [requestedTab]: error instanceof Error ? error.message : "학생 정보를 불러오지 못했습니다.",
        }));
      } finally {
        setLoadingTab((current) => (current === requestedTab ? null : current));
      }
    },
    [payloads]
  );

  useEffect(() => {
    void load(tab);
  }, [load, tab]);

  useEffect(() => {
    setTeacherId("all");
    setQuickFilter("all");
    setPage(1);
  }, [tab]);

  const payload = payloads[tab];
  const summary: AdminStudentListSummary = payloads.active?.summary ?? {
    active: 0,
    paymentReview: 0,
    expiringSoon: 0,
    scheduleIssue: 0,
  };

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (payload?.students ?? []).filter((student) => {
      const matchesSearch =
        !query ||
        student.displayName.toLowerCase().includes(query) ||
        student.legalName.toLowerCase().includes(query) ||
        student.country.toLowerCase().includes(query) ||
        (student.teacherName?.toLowerCase().includes(query) ?? false) ||
        (student.planLabel?.toLowerCase().includes(query) ?? false);
      const matchesTeacher = teacherId === "all" || student.teacherId === teacherId;
      const matchesQuickFilter =
        quickFilter === "all" ||
        (quickFilter === "reported" && student.paymentStatus === "reported") ||
        (quickFilter === "expiring" && student.enrollmentStatus === "expiring_soon") ||
        (quickFilter === "schedule" && student.hasScheduleIssue);
      return matchesSearch && matchesTeacher && matchesQuickFilter;
    });
  }, [payload, quickFilter, search, teacherId]);

  useEffect(() => {
    setPage(1);
  }, [quickFilter, search, teacherId]);

  const pageCount = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleStudents = filteredStudents.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function renderLoading() {
    return (
      <div className="space-y-2 p-4" aria-label="학생 목록 불러오는 중">
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={index} className="h-14 animate-pulse rounded-lg bg-gray-100" />
        ))}
      </div>
    );
  }

  function renderTable(items: AdminStudentListItem[]) {
    if (loadingTab === tab && !payload) return renderLoading();
    if (errors[tab] && !payload) {
      return (
        <div className="px-4 py-14 text-center">
          <p className="text-sm font-medium text-red-700">{errors[tab]}</p>
          <Button className="mt-4" size="sm" variant="outline" onClick={() => void load(tab, true)}>
            다시 시도
          </Button>
        </div>
      );
    }
    if (items.length === 0) {
      return (
        <div className="px-4 py-14 text-center">
          <p className="text-sm font-medium text-gray-700">조건에 맞는 학생이 없습니다.</p>
          <p className="mt-1 text-xs text-gray-500">검색어나 필터를 변경해 주세요.</p>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <Table className="min-w-[1060px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[190px]">학생</TableHead>
              <TableHead className="w-[240px]">정규 수업 일정</TableHead>
              <TableHead>선생님</TableHead>
              <TableHead>플랜 및 잔여 수업</TableHead>
              <TableHead>상태</TableHead>
              <TableHead className="w-[80px]"><span className="sr-only">관리</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((student) => {
              const payment = paymentLabels[student.paymentStatus];
              const enrollment = student.enrollmentStatus ? enrollmentLabels[student.enrollmentStatus] : undefined;
              return (
                <TableRow key={student.id}>
                  <TableCell>
                    <div className="font-semibold text-gray-950">{student.displayName}</div>
                    {student.legalName !== student.displayName && (
                      <div className="mt-0.5 text-xs text-gray-500">{student.legalName}</div>
                    )}
                    <div className="mt-1 text-xs text-gray-500">{student.country} · {genderLabel(student.gender)}</div>
                  </TableCell>
                  <TableCell>
                    <div className={student.hasScheduleIssue ? "font-medium text-amber-700" : "font-medium text-gray-900"}>
                      {student.scheduleLabel ?? "정규 일정 미등록"}
                    </div>
                    {tab === "active" && (
                      <div className="mt-1 text-xs text-gray-500">다음 수업: {formatNextLesson(student.nextLessonAt)}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-gray-900">{student.teacherName ?? "미배정"}</div>
                    {student.activeEnrollmentCount > 1 && (
                      <div className="mt-1 text-xs font-medium text-amber-700">진행 계약 {student.activeEnrollmentCount}건</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-gray-900">{student.planLabel ?? "플랜 정보 없음"}</div>
                    <div className="mt-1 text-xs tabular-nums text-gray-500">
                      {student.sessionsTotal > 0
                        ? formatSessionBalance(student.sessionsRemaining, student.sessionsTotal)
                        : "잔여 수업 없음"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {enrollment && <Badge variant={enrollment.variant}>{enrollment.label}</Badge>}
                      <Badge variant={payment.variant}>{payment.label}</Badge>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/admin/students/${student.id}`}>상세</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {tab === "active" && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="수강 학생 요약">
          <SummaryCard label="수강 중" value={summary.active} description="현재 진행 계약이 있는 학생" active={quickFilter === "all"} onClick={() => setQuickFilter("all")} />
          <SummaryCard label="입금 확인 요청" value={summary.paymentReview} description="관리자 확인이 필요한 건" active={quickFilter === "reported"} onClick={() => setQuickFilter("reported")} />
          <SummaryCard label="종료 임박" value={summary.expiringSoon} description="재등록 확인이 필요한 학생" active={quickFilter === "expiring"} onClick={() => setQuickFilter("expiring")} />
          <SummaryCard label="일정 확인 필요" value={summary.scheduleIssue} description="정규 일정이 비어 있는 학생" active={quickFilter === "schedule"} onClick={() => setQuickFilter("schedule")} />
        </section>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value as (typeof STUDENT_LIST_TABS)[number])}>
        <div className="flex flex-col gap-3 border-b border-gray-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <TabsList>
            <TabsTrigger value="active">수강 중</TabsTrigger>
            <TabsTrigger value="past">과거 수강</TabsTrigger>
          </TabsList>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input aria-label="학생 검색" placeholder="학생, 선생님, 플랜 검색" className="w-full sm:w-72" value={search} onChange={(event) => setSearch(event.target.value)} />
            <select
              aria-label="선생님 필터"
              value={teacherId}
              onChange={(event) => setTeacherId(event.target.value)}
              className="h-11 rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">모든 선생님</option>
              {(payload?.teacherOptions ?? []).map((teacher) => (
                <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
              ))}
            </select>
            <Button variant="outline" onClick={() => void load(tab, true)} disabled={loadingTab === tab}>
              {loadingTab === tab ? "새로고침 중" : "새로고침"}
            </Button>
          </div>
        </div>

        {errors[tab] && payload && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            최신 정보를 가져오지 못했습니다. 현재 화면에는 이전 조회 결과가 표시됩니다.
          </div>
        )}
        <TabsContent value="active"><div className="overflow-hidden rounded-xl border border-gray-200 bg-white">{renderTable(visibleStudents)}</div></TabsContent>
        <TabsContent value="past"><div className="overflow-hidden rounded-xl border border-gray-200 bg-white">{renderTable(visibleStudents)}</div></TabsContent>
      </Tabs>

      {filteredStudents.length > 0 && (
        <div className="flex flex-col gap-3 text-sm text-gray-600 sm:flex-row sm:items-center sm:justify-between">
          <p>총 {filteredStudents.length}명 중 {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, filteredStudents.length)}명 표시</p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>이전</Button>
            <span className="min-w-16 text-center tabular-nums">{currentPage} / {pageCount}</span>
            <Button size="sm" variant="outline" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>다음</Button>
          </div>
        </div>
      )}
    </div>
  );
}

import { NextResponse } from "next/server";
import { guardAdminApi, isAdminGuardResponse } from "@/lib/auth/admin-api-guard";
import { getAdminStudentDetail } from "@/lib/admin/student-detail-store";
import {
  listStudentEnrollmentsInDb,
  listStudentPaymentRecordsInDb,
} from "@/lib/enrollments/repository";
import {
  getNextStudentLessonInDb,
  listStudentLessonsInDb,
  listStudentLessonsPageInDb,
} from "@/lib/lessons/repository";
import {
  listStudentFeedbacksInDb,
  listStudentLearningInDb,
  listStudentReportsInDb,
} from "@/lib/learning/repository";
import { listStudentRescheduleRequestsInDb } from "@/lib/reschedule/repository";
import { getStudentDirectoryEntryInDb } from "@/lib/students/repository";
import { getChatInboxInDb } from "@/lib/chat/repository";

function studentRooms(studentId: string) {
  return getChatInboxInDb(studentId).then((rooms) =>
    rooms.filter((room) => room.studentId === studentId)
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await guardAdminApi();
  if (isAdminGuardResponse(guard)) return guard;

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const section = searchParams.get("section");

  if (section === "summary") {
    const [enrollments, directoryEntry, nextLesson] = await Promise.all([
      listStudentEnrollmentsInDb(id),
      getStudentDirectoryEntryInDb(id),
      getNextStudentLessonInDb(id),
    ]);
    if (!directoryEntry) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const detail = getAdminStudentDetail(id, {
      enrollments,
      payments: [],
      lessons: [],
      feedbacks: [],
      reports: [],
      rescheduleRequests: [],
      chatRooms: [],
    });
    return detail
      ? NextResponse.json({ ...detail, nextLesson })
      : NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (section === "lessons") {
    return NextResponse.json(
      await listStudentLessonsPageInDb(id, {
        before: searchParams.get("before") || undefined,
        limit: 30,
      })
    );
  }
  if (section === "payments") {
    const enrollments = await listStudentEnrollmentsInDb(id);
    return NextResponse.json({ payments: await listStudentPaymentRecordsInDb(id, enrollments) });
  }
  if (section === "feedback") {
    return NextResponse.json({ feedbacks: await listStudentFeedbacksInDb(id) });
  }
  if (section === "reports") {
    return NextResponse.json({ reports: await listStudentReportsInDb(id) });
  }
  if (section === "reschedule") {
    return NextResponse.json({ rescheduleRequests: await listStudentRescheduleRequestsInDb(id, 100) });
  }
  if (section === "chat") {
    return NextResponse.json({ chatRooms: await studentRooms(id) });
  }

  // Backward-compatible aggregate response for diagnostics and existing API checks.
  const enrollments = await listStudentEnrollmentsInDb(id);
  const [directoryEntry, payments, lessons, learning, rescheduleRequests, chatRooms] =
    await Promise.all([
      getStudentDirectoryEntryInDb(id),
      listStudentPaymentRecordsInDb(id, enrollments),
      listStudentLessonsInDb(id),
      listStudentLearningInDb(id),
      listStudentRescheduleRequestsInDb(id),
      studentRooms(id),
    ]);
  if (!directoryEntry) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const detail = getAdminStudentDetail(id, {
    enrollments,
    payments,
    lessons,
    feedbacks: learning.feedbacks,
    reports: learning.reports,
    rescheduleRequests,
    chatRooms,
  });
  return detail
    ? NextResponse.json(detail)
    : NextResponse.json({ error: "not_found" }, { status: 404 });
}

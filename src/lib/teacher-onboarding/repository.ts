import type { TeacherApplication, VideoPlatform } from "@/types";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import {
  classifyTeacherOnboardingState,
  type TeacherOnboardingState,
} from "@/lib/teacher-onboarding/state";

interface TeacherLifecycleRow {
  status: string;
  application_id: string | null;
}

interface TeacherApplicationLifecycleRow {
  id: string;
  full_name: string;
  date_of_birth: string;
  phone: string;
  facebook_messenger_id: string;
  address: string;
  email: string;
  status: TeacherApplication["status"];
  submitted_at: string;
  teacher_id: string | null;
  video_platforms: VideoPlatform[] | null;
}

export interface TeacherOnboardingSnapshot extends TeacherOnboardingState {
  application: TeacherApplication | null;
}

function toApplication(row: TeacherApplicationLifecycleRow): TeacherApplication {
  return {
    id: row.id,
    fullName: row.full_name,
    dateOfBirth: row.date_of_birth,
    phone: row.phone,
    facebookMessengerId: row.facebook_messenger_id,
    address: row.address,
    email: row.email,
    status: row.status,
    submittedAt: row.submitted_at,
    teacherId: row.teacher_id,
    videoPlatforms: row.video_platforms?.length ? row.video_platforms : ["ZOOM"],
  };
}

/**
 * Resolve a teacher's lifecycle with at most two narrow DB reads.
 * Active teachers return after the indexed teachers.id lookup; only applicants
 * without a teacher row need the indexed applicant_user_id lookup.
 */
export async function getTeacherOnboardingSnapshotInDb(
  userId: string
): Promise<TeacherOnboardingSnapshot> {
  const supabase = createPrivilegedClient();
  const { data: teacherData, error: teacherError } = await supabase
    .from("teachers")
    .select("status, application_id")
    .eq("id", userId)
    .maybeSingle();

  if (teacherError) {
    throw new Error(`teacher_onboarding_teacher_fetch_failed: ${teacherError.message}`);
  }

  const teacher = teacherData as TeacherLifecycleRow | null;
  if (teacher?.status === "active") {
    return {
      ...classifyTeacherOnboardingState({
        teacher: { status: teacher.status, applicationId: teacher.application_id },
        application: null,
      }),
      application: null,
    };
  }

  if (teacher) {
    let applicationState: { id: string; status: string } | null = null;
    if (teacher.application_id) {
      const { data, error } = await supabase
        .from("teacher_applications")
        .select("id, status")
        .eq("id", teacher.application_id)
        .maybeSingle();
      if (error) {
        throw new Error(`teacher_onboarding_application_state_fetch_failed: ${error.message}`);
      }
      applicationState = data ? { id: String(data.id), status: String(data.status) } : null;
    }
    return {
      ...classifyTeacherOnboardingState({
        teacher: { status: teacher.status, applicationId: teacher.application_id },
        application: applicationState,
      }),
      application: null,
    };
  }

  const { data: applicationData, error: applicationError } = await supabase
    .from("teacher_applications")
    .select(
      "id, full_name, date_of_birth, phone, facebook_messenger_id, address, email, status, submitted_at, teacher_id, video_platforms"
    )
    .eq("applicant_user_id", userId)
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (applicationError) {
    throw new Error(`teacher_onboarding_application_fetch_failed: ${applicationError.message}`);
  }

  const application = applicationData
    ? toApplication(applicationData as TeacherApplicationLifecycleRow)
    : null;
  return {
    ...classifyTeacherOnboardingState({
      teacher: null,
      application: application ? { id: application.id, status: application.status } : null,
    }),
    application,
  };
}

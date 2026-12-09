import type { AdminReviewLogEntry, Teacher, TeacherApplication } from "@/types";
import { createClient } from "@/lib/supabase/server";
import { createPrivilegedClient } from "@/lib/supabase/admin";
import {
  getTeacherApplicationCache,
  patchTeacherApplicationCache,
  setTeacherApplicationCache,
} from "@/lib/teacher-applications/application-cache";

interface TeacherApplicationRow {
  id: string;
  full_name: string;
  date_of_birth: string;
  phone: string;
  facebook_messenger_id: string;
  address: string;
  email: string;
  status: TeacherApplication["status"];
  submitted_at: string;
  reviewed_at: string | null;
  teacher_id: string | null;
  video_platforms: TeacherApplication["videoPlatforms"] | null;
}

function rowToApplication(row: TeacherApplicationRow): TeacherApplication {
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

async function fetchApplicationRows(): Promise<TeacherApplicationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teacher_applications")
    .select(
      "id, full_name, date_of_birth, phone, facebook_messenger_id, address, email, status, submitted_at, reviewed_at, teacher_id, video_platforms"
    )
    .order("submitted_at", { ascending: false });

  if (error) {
    throw new Error(`teacher_applications_fetch_failed: ${error.message}`);
  }

  return (data ?? []) as TeacherApplicationRow[];
}

async function refreshApplicationCache() {
  const rows = await fetchApplicationRows();
  const applications = rows.map(rowToApplication);
  setTeacherApplicationCache(applications);
  return applications;
}

export async function warmTeacherApplicationCache() {
  return refreshApplicationCache();
}

export async function listTeacherApplicationsInDb() {
  return refreshApplicationCache();
}

export function getPendingTeacherApplicationsSync() {
  return getTeacherApplicationCache()
    .filter((a) => a.status === "pending")
    .map((a) => ({ ...a }));
}

/** Administrator detail views deliberately bypass the process cache. */
export async function getTeacherApplicationByIdFreshInDb(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teacher_applications")
    .select(
      "id, full_name, date_of_birth, phone, facebook_messenger_id, address, email, status, submitted_at, reviewed_at, teacher_id, video_platforms"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`teacher_application_fetch_failed: ${error.message}`);
  }
  if (!data) return null;

  const application = rowToApplication(data as TeacherApplicationRow);
  patchTeacherApplicationCache(application);
  return { ...application };
}

export async function getTeacherApplicationForApplicantInDb(
  applicationId: string,
  userId: string
): Promise<TeacherApplication | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teacher_applications")
    .select(
      "id, full_name, date_of_birth, phone, facebook_messenger_id, address, email, status, submitted_at, reviewed_at, teacher_id, video_platforms"
    )
    .eq("id", applicationId)
    .eq("applicant_user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`teacher_application_fetch_failed: ${error.message}`);
  }
  if (!data) return null;

  const application = rowToApplication(data as TeacherApplicationRow);
  patchTeacherApplicationCache(application);
  return { ...application };
}

interface TeacherApplicationReviewRpcResult {
  application: TeacherApplication;
  teacherId: string | null;
  teacherStatus: Teacher["status"] | null;
  log: AdminReviewLogEntry;
}

export async function reviewTeacherApplicationInDb(
  applicationId: string,
  action: "approve" | "reject",
  adminName: string
): Promise<TeacherApplicationReviewRpcResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_review_teacher_application", {
    p_application_id: applicationId,
    p_action: action,
    p_admin_name: adminName,
  });

  if (error) {
    throw new Error(`teacher_application_review_failed: ${error.message}`);
  }

  const raw = data as unknown as TeacherApplicationReviewRpcResult;
  const result: TeacherApplicationReviewRpcResult = {
    ...raw,
    application: {
      ...raw.application,
      videoPlatforms: raw.application.videoPlatforms?.length
        ? raw.application.videoPlatforms
        : ["ZOOM"],
    },
    log: {
      ...raw.log,
      detail: raw.log.detail ?? undefined,
    },
  };
  patchTeacherApplicationCache(result.application);
  return result;
}

export async function saveTeacherApplicationInDb(
  input: Omit<TeacherApplication, "id" | "status" | "submittedAt"> & {
    applicantUserId: string;
  }
): Promise<TeacherApplication> {
  // Email confirmation can leave the new applicant without a browser session.
  // This server-only write uses the privileged client after the signup route has
  // created and validated the Auth user.
  const supabase = createPrivilegedClient();
  const { data, error } = await supabase
    .from("teacher_applications")
    .insert({
      full_name: input.fullName.trim(),
      date_of_birth: input.dateOfBirth,
      phone: input.phone.trim(),
      facebook_messenger_id: input.facebookMessengerId.trim(),
      address: input.address.trim(),
      email: input.email.trim(),
      applicant_user_id: input.applicantUserId,
      status: "pending",
      video_platforms: input.videoPlatforms,
    })
    .select(
      "id, full_name, date_of_birth, phone, facebook_messenger_id, address, email, status, submitted_at, reviewed_at, teacher_id, video_platforms"
    )
    .single();

  if (error) {
    throw new Error(`teacher_application_create_failed: ${error.message}`);
  }

  const application = rowToApplication(data as TeacherApplicationRow);
  patchTeacherApplicationCache(application);
  return { ...application };
}

export async function linkTeacherApplicationToTeacherInDb(
  applicationId: string,
  teacherId: string
) {
  const supabase = createPrivilegedClient();
  const { error: appError } = await supabase
    .from("teacher_applications")
    .update({ teacher_id: teacherId, applicant_user_id: teacherId })
    .eq("id", applicationId);

  if (appError) {
    throw new Error(`teacher_application_link_failed: ${appError.message}`);
  }

  const cached = getTeacherApplicationCache().find((a) => a.id === applicationId);
  if (cached) {
    patchTeacherApplicationCache({ ...cached, teacherId });
  }
}

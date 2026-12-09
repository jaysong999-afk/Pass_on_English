export type TeacherOnboardingStage =
  | "profile_required"
  | "approval_pending"
  | "active"
  | "on_leave"
  | "rejected"
  | "terminated"
  | "inconsistent";

export interface TeacherOnboardingState {
  stage: TeacherOnboardingStage;
  destination: "/teacher" | "/teacher/onboarding";
  applicationId?: string;
  teacherStatus?: string;
  applicationStatus?: string;
}

export interface TeacherLifecycleInput {
  teacher: { status: string; applicationId?: string | null } | null;
  application: { id: string; status: string } | null;
}

/** Pure lifecycle classifier shared by login, session checks and onboarding. */
export function classifyTeacherOnboardingState(
  input: TeacherLifecycleInput
): TeacherOnboardingState {
  const { teacher, application } = input;

  if (teacher?.status === "active") {
    return {
      stage: "active",
      destination: "/teacher",
      teacherStatus: teacher.status,
      applicationId: teacher.applicationId ?? application?.id ?? undefined,
      applicationStatus: application?.status,
    };
  }

  if (teacher?.status === "pending") {
    if (application?.status === "rejected") {
      return {
        stage: "rejected",
        destination: "/teacher/onboarding",
        teacherStatus: teacher.status,
        applicationId: teacher.applicationId ?? application.id,
        applicationStatus: application.status,
      };
    }
    if (application?.status === "approved") {
      return {
        stage: "inconsistent",
        destination: "/teacher/onboarding",
        teacherStatus: teacher.status,
        applicationId: teacher.applicationId ?? application.id,
        applicationStatus: application.status,
      };
    }
    return {
      stage: "approval_pending",
      destination: "/teacher/onboarding",
      teacherStatus: teacher.status,
      applicationId: teacher.applicationId ?? application?.id ?? undefined,
      applicationStatus: application?.status ?? "pending",
    };
  }

  if (teacher?.status === "on_leave") {
    return {
      stage: "on_leave",
      destination: "/teacher/onboarding",
      teacherStatus: teacher.status,
      applicationId: teacher.applicationId ?? application?.id ?? undefined,
      applicationStatus: application?.status,
    };
  }

  if (teacher?.status === "terminated") {
    return {
      stage: application?.status === "rejected" ? "rejected" : "terminated",
      destination: "/teacher/onboarding",
      teacherStatus: teacher.status,
      applicationId: teacher.applicationId ?? application?.id ?? undefined,
      applicationStatus: application?.status,
    };
  }

  if (!teacher && application?.status === "pending") {
    return {
      stage: "profile_required",
      destination: "/teacher/onboarding",
      applicationId: application.id,
      applicationStatus: application.status,
    };
  }

  if (!teacher && application?.status === "rejected") {
    return {
      stage: "rejected",
      destination: "/teacher/onboarding",
      applicationId: application.id,
      applicationStatus: application.status,
    };
  }

  return {
    stage: "inconsistent",
    destination: "/teacher/onboarding",
    teacherStatus: teacher?.status,
    applicationId: teacher?.applicationId ?? application?.id ?? undefined,
    applicationStatus: application?.status,
  };
}

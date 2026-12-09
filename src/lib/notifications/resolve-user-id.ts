import { assertTeacherIsActive, getAuthContext } from "@/lib/auth/session";

export type NotificationPortalRole = "student" | "teacher";

/** Subscription and notification reads need only identity, never global schedule/account caches. */
export async function resolveNotificationUserId(role: NotificationPortalRole): Promise<string | null> {
  const auth = await getAuthContext();
  if (!auth || auth.profile.role !== role) return null;
  if (role === "teacher") {
    try {
      await assertTeacherIsActive(auth.userId);
    } catch {
      return null;
    }
  }
  return auth.userId;
}

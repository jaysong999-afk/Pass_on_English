export const PASSWORD_RECOVERY_COOKIE_NAME = "poe-password-recovery";
export const PASSWORD_RECOVERY_DESTINATION_COOKIE_NAME = "poe-password-recovery-destination";
export const PASSWORD_RECOVERY_COOKIE_MAX_AGE_SECONDS = 60 * 15;

export function isPasswordRecoveryPath(pathname: string): boolean {
  return (
    pathname === "/teacher/reset-password" ||
    /^\/(ko|zh-CN)\/reset-password$/.test(pathname)
  );
}

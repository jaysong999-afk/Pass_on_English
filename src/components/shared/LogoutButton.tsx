"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { detachPushSubscription } from "@/lib/push";

interface LogoutButtonProps {
  redirectTo: string;
  label?: string;
  variant?: "ghost" | "outline";
  className?: string;
}

export function LogoutButton({
  redirectTo,
  label = "Sign out",
  variant = "ghost",
  className,
}: LogoutButtonProps) {
  async function handleLogout() {
    await detachPushSubscription();
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.replace(redirectTo);
  }

  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      className={className}
      onClick={() => void handleLogout()}
    >
      <LogOut className="mr-2 h-4 w-4" />
      {label}
    </Button>
  );
}

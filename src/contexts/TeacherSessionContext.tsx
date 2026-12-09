"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/api/client";

interface TeacherSessionValue {
  teacherId: string | null;
  teacherName: string | null;
  authenticated: boolean;
  loading: boolean;
}

const TeacherSessionContext = createContext<TeacherSessionValue>({
  teacherId: null,
  teacherName: null,
  authenticated: false,
  loading: true,
});

export function TeacherSessionProvider({ children }: { children: ReactNode }) {
  const refreshInFlight = useRef<Promise<void> | null>(null);
  const [value, setValue] = useState<TeacherSessionValue>({
    teacherId: null,
    teacherName: null,
    authenticated: false,
    loading: true,
  });

  const refreshSession = useCallback(() => {
    if (refreshInFlight.current) return refreshInFlight.current;

    const refresh = (async () => {
      try {
        const data = await apiRequest<{
        authenticated?: boolean;
        user?: { id: string };
        profile?: { role?: string; fullName?: string | null };
        next?: string;
        teacherOnboardingStage?: string;
        }>("/api/auth/session");

        if (data.authenticated && data.profile?.role === "teacher" && data.user?.id) {
          if (data.teacherOnboardingStage !== "active") {
            window.location.replace(data.next ?? "/teacher/onboarding");
            return;
          }
          setValue({
            teacherId: data.user.id,
            teacherName: data.profile.fullName ?? null,
            authenticated: true,
            loading: false,
          });
          return;
        }

        setValue({
          teacherId: null,
          teacherName: null,
          authenticated: false,
          loading: false,
        });
      } catch {
        setValue({
          teacherId: null,
          teacherName: null,
          authenticated: false,
          loading: false,
        });
      }
    })().finally(() => {
      refreshInFlight.current = null;
    });

    refreshInFlight.current = refresh;
    return refresh;
  }, []);

  useEffect(() => {
    void refreshSession();

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refreshSession();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshSession]);

  return (
    <TeacherSessionContext.Provider value={value}>{children}</TeacherSessionContext.Provider>
  );
}

export function useTeacherSession() {
  return useContext(TeacherSessionContext);
}

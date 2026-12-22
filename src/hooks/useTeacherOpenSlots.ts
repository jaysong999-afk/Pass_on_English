"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SortedTeachersForPlan, TeacherScheduleSlot } from "@/lib/teacher-availability";
import type { Teacher } from "@/types";

const EMPTY_SORTED: SortedTeachersForPlan = { available: [], closed: [] };

interface TeacherSlotSummaryResponse {
  teacherId: string;
  openSlotCount: number;
}

interface TeacherSlotSummaryPayload {
  available: TeacherSlotSummaryResponse[];
  closed: TeacherSlotSummaryResponse[];
}

interface TeacherOpenSlotOptions {
  enabled?: boolean;
  loadSelectedSlots?: boolean;
}

function mergeSortedTeachers(
  teachers: Teacher[],
  data: { available: TeacherSlotSummaryResponse[]; closed: TeacherSlotSummaryResponse[] }
): SortedTeachersForPlan {
  const byId = new Map(teachers.map((teacher) => [teacher.id, teacher]));

  const mapEntry = (entry: TeacherSlotSummaryResponse) => {
    const teacher = byId.get(entry.teacherId);
    if (!teacher) return null;
    return { teacher, openSlotCount: entry.openSlotCount };
  };

  return {
    available: data.available.map(mapEntry).filter((entry) => entry != null),
    closed: data.closed.map(mapEntry).filter((entry) => entry != null),
  };
}

export function useTeacherOpenSlots(
  teachers: Teacher[],
  scheduleDays: string[] | undefined,
  sessionMinutes: number,
  selectedTeacherId: string | null,
  options: TeacherOpenSlotOptions = {}
) {
  const { enabled = true, loadSelectedSlots = true } = options;
  const [sortedState, setSortedState] = useState<{
    key: string;
    value: SortedTeachersForPlan;
  }>({ key: "", value: EMPTY_SORTED });
  const [slotState, setSlotState] = useState<{
    key: string;
    value: TeacherScheduleSlot[];
  }>({ key: "", value: [] });
  const [loadingTeacherKey, setLoadingTeacherKey] = useState<string | null>(null);
  const [loadingSlotKey, setLoadingSlotKey] = useState<string | null>(null);
  const [teacherErrorKey, setTeacherErrorKey] = useState<string | null>(null);
  const [slotErrorKey, setSlotErrorKey] = useState<string | null>(null);
  const [teacherRetryToken, setTeacherRetryToken] = useState(0);
  const [slotRetryToken, setSlotRetryToken] = useState(0);
  const summaryCacheRef = useRef(new Map<string, TeacherSlotSummaryPayload>());
  const slotCacheRef = useRef(new Map<string, TeacherScheduleSlot[]>());

  const scheduleKey = useMemo(
    () => (scheduleDays?.length ? scheduleDays.join(",") : ""),
    [scheduleDays]
  );
  const minutes = sessionMinutes > 0 ? sessionMinutes : 20;
  const summaryKey = enabled && scheduleKey ? `${scheduleKey}|${minutes}` : "";
  const selectedSlotKey =
    enabled && selectedTeacherId && scheduleKey
      ? `${selectedTeacherId}|${scheduleKey}|${minutes}`
      : "";

  const sortedTeachers = sortedState.key === summaryKey ? sortedState.value : EMPTY_SORTED;
  const openSlots = slotState.key === selectedSlotKey ? slotState.value : [];
  const teachersError = Boolean(summaryKey && teacherErrorKey === summaryKey);
  const slotsError = Boolean(
    loadSelectedSlots && selectedSlotKey && slotErrorKey === selectedSlotKey
  );
  const loadingTeachers = Boolean(
    summaryKey &&
      (loadingTeacherKey === summaryKey ||
        (sortedState.key !== summaryKey && teacherErrorKey !== summaryKey))
  );
  const loadingSlots = Boolean(
    loadSelectedSlots &&
      selectedSlotKey &&
      (loadingSlotKey === selectedSlotKey ||
        (slotState.key !== selectedSlotKey && slotErrorKey !== selectedSlotKey))
  );

  const retryTeachers = useCallback(() => {
    if (summaryKey) summaryCacheRef.current.delete(summaryKey);
    setTeacherRetryToken((token) => token + 1);
  }, [summaryKey]);

  const retrySlots = useCallback(() => {
    if (selectedSlotKey) slotCacheRef.current.delete(selectedSlotKey);
    setSlotRetryToken((token) => token + 1);
  }, [selectedSlotKey]);

  useEffect(() => {
    if (!summaryKey) {
      setLoadingTeacherKey(null);
      setTeacherErrorKey(null);
      return;
    }

    const cached = summaryCacheRef.current.get(summaryKey);
    if (cached) {
      setSortedState({ key: summaryKey, value: mergeSortedTeachers(teachers, cached) });
      setLoadingTeacherKey(null);
      setTeacherErrorKey(null);
      return;
    }

    const controller = new AbortController();
    setLoadingTeacherKey(summaryKey);
    setTeacherErrorKey(null);

    const params = new URLSearchParams({
      scheduleDays: scheduleKey,
      sessionMinutes: String(minutes),
    });

    fetch(`/api/enrollment/teacher-slots?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("teacher_slots_fetch_failed");
        return res.json() as Promise<TeacherSlotSummaryPayload>;
      })
      .then((data) => {
        summaryCacheRef.current.set(summaryKey, data);
        setSortedState({ key: summaryKey, value: mergeSortedTeachers(teachers, data) });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setSortedState({ key: summaryKey, value: EMPTY_SORTED });
        setTeacherErrorKey(summaryKey);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTeacherKey(null);
      });

    return () => {
      controller.abort();
    };
  }, [minutes, scheduleKey, summaryKey, teacherRetryToken, teachers]);

  useEffect(() => {
    if (!loadSelectedSlots || !selectedSlotKey || !selectedTeacherId) {
      setLoadingSlotKey(null);
      setSlotErrorKey(null);
      return;
    }

    const cached = slotCacheRef.current.get(selectedSlotKey);
    if (cached) {
      setSlotState({ key: selectedSlotKey, value: cached });
      setLoadingSlotKey(null);
      setSlotErrorKey(null);
      return;
    }

    const controller = new AbortController();
    setLoadingSlotKey(selectedSlotKey);
    setSlotErrorKey(null);

    const params = new URLSearchParams({
      scheduleDays: scheduleKey,
      sessionMinutes: String(minutes),
      teacherId: selectedTeacherId,
    });

    fetch(`/api/enrollment/teacher-slots?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("teacher_slots_fetch_failed");
        return res.json() as Promise<{ openSlots?: TeacherScheduleSlot[] }>;
      })
      .then((data) => {
        const nextSlots = data.openSlots ?? [];
        slotCacheRef.current.set(selectedSlotKey, nextSlots);
        setSlotState({ key: selectedSlotKey, value: nextSlots });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setSlotState({ key: selectedSlotKey, value: [] });
        setSlotErrorKey(selectedSlotKey);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSlotKey(null);
      });

    return () => {
      controller.abort();
    };
  }, [
    loadSelectedSlots,
    minutes,
    scheduleKey,
    selectedSlotKey,
    selectedTeacherId,
    slotRetryToken,
  ]);

  return {
    sortedTeachers,
    openSlots,
    loading: loadingTeachers || loadingSlots,
    loadingTeachers,
    loadingSlots,
    teachersError,
    slotsError,
    retryTeachers,
    retrySlots,
  };
}

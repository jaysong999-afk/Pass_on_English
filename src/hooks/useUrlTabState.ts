"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

function currentUrlWithTab(param: string, value: string, defaultValue: string) {
  const url = new URL(window.location.href);
  if (value === defaultValue) url.searchParams.delete(param);
  else url.searchParams.set(param, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function replaceBrowserSearchParams(params: URLSearchParams) {
  const search = params.toString();
  const nextUrl = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", nextUrl);
}

export function useUrlTabState<T extends string>(
  values: readonly T[],
  defaultValue: T,
  param = "tab"
): [T, (value: T) => void] {
  const allowedValues = useMemo(() => new Set(values), [values]);
  const [value, setValue] = useState<T>(defaultValue);

  const readValue = useCallback((): T => {
    if (typeof window === "undefined") return defaultValue;
    const requested = new URLSearchParams(window.location.search).get(param);
    return requested && allowedValues.has(requested as T)
      ? (requested as T)
      : defaultValue;
  }, [allowedValues, defaultValue, param]);

  useEffect(() => {
    const syncFromUrl = () => setValue(readValue());
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [readValue]);

  const selectValue = useCallback((nextValue: T) => {
    if (!allowedValues.has(nextValue)) return;
    setValue(nextValue);
    window.history.pushState(
      window.history.state,
      "",
      currentUrlWithTab(param, nextValue, defaultValue)
    );
  }, [allowedValues, defaultValue, param]);

  return [value, selectValue];
}

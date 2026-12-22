"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { MAX_COURSE_PURPOSES } from "@/lib/student-survey-labels";
import type { CoursePurpose } from "@/types";

interface CoursePurposeOption {
  value: CoursePurpose;
  label: string;
  description: string;
}

export function CoursePurposeSelector({
  value,
  onChange,
  options,
  legend,
  hint,
}: {
  value: CoursePurpose[];
  onChange: (value: CoursePurpose[]) => void;
  options: CoursePurposeOption[];
  legend: string;
  hint: string;
}) {
  function toggle(purpose: CoursePurpose) {
    if (value.includes(purpose)) {
      onChange(value.filter((item) => item !== purpose));
      return;
    }
    if (value.length < MAX_COURSE_PURPOSES) onChange([...value, purpose]);
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const selected = value.includes(option.value);
          const disabled = !selected && value.length >= MAX_COURSE_PURPOSES;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => toggle(option.value)}
              className={cn(
                "relative min-h-20 rounded-xl border p-3 text-left transition-colors",
                selected
                  ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600"
                  : "border-gray-200 bg-white hover:border-brand-300",
                disabled && "cursor-not-allowed opacity-45 hover:border-gray-200"
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                {option.label}
                {selected && <Check className="ml-auto h-4 w-4 text-brand-700" />}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-ink-muted">{hint}</p>
    </fieldset>
  );
}

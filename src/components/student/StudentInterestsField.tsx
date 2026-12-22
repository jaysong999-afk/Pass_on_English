"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_STUDENT_INTERESTS_LENGTH } from "@/lib/student-interests";

interface StudentInterestsFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
  hint: string;
  placeholder: string;
  privacyNotice: string;
  className?: string;
}

export function StudentInterestsField({
  id,
  value,
  onChange,
  label,
  hint,
  placeholder,
  privacyNotice,
  className,
}: StudentInterestsFieldProps) {
  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">
        {hint}
      </p>
      <Textarea
        id={id}
        value={value}
        maxLength={MAX_STUDENT_INTERESTS_LENGTH}
        rows={3}
        placeholder={placeholder}
        aria-describedby={`${id}-hint ${id}-privacy ${id}-count`}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <p id={`${id}-privacy`}>{privacyNotice}</p>
        <span id={`${id}-count`} className="shrink-0 tabular-nums">
          {Array.from(value).length}/{MAX_STUDENT_INTERESTS_LENGTH}
        </span>
      </div>
    </div>
  );
}

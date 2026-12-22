"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CoursePurposeSelector } from "@/components/student/CoursePurposeSelector";
import { useActiveLearner } from "@/contexts/ActiveLearnerContext";
import type { CefrLevel, CoursePurpose } from "@/types";
import { useFormatSurveyLabels, useStudentSurveyOptions } from "@/hooks/useStudentSurveyOptions";
import { studentPath } from "@/lib/student-paths";
import { isFreeTrialProgramEnabled } from "@/lib/free-trial-policy";
import { MAX_COURSE_PURPOSES } from "@/lib/student-survey-labels";

const selectClassName =
  "flex h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500";

export default function StudentOnboardingPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("studentPortal.survey");
  const freeTrialEnabled = isFreeTrialProgramEnabled();
  const { cefrLevels, coursePurposes } = useStudentSurveyOptions();
  const { formatCoursePurposes } = useFormatSurveyLabels();
  const { activeLearner, loading } = useActiveLearner();

  const [englishLevel, setEnglishLevel] = useState<CefrLevel>("A1");
  const [selectedPurposes, setSelectedPurposes] = useState<CoursePurpose[]>([]);
  const [surveyNotes, setSurveyNotes] = useState("");
  const [editingPurposes, setEditingPurposes] = useState(true);
  const [initializedLearnerId, setInitializedLearnerId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!activeLearner || activeLearner.id === initializedLearnerId) return;

    const savedPurposes = activeLearner.purposes ?? [];
    setEnglishLevel(activeLearner.englishLevel ?? "A1");
    setSelectedPurposes(savedPurposes);
    setSurveyNotes(activeLearner.surveyNotes ?? "");
    setEditingPurposes(savedPurposes.length === 0);
    setInitializedLearnerId(activeLearner.id);
  }, [activeLearner, initializedLearnerId]);

  async function handleComplete() {
    setError("");

    if (
      selectedPurposes.length === 0 ||
      selectedPurposes.length > MAX_COURSE_PURPOSES
    ) {
      setError(t("errorPurposes"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          englishLevel,
          purposes: selectedPurposes,
          surveyNotes,
        }),
      });

      if (!res.ok) {
        setError(t("errorSave"));
        return;
      }

      router.push(studentPath(locale, "enrollment/new"));
    } catch {
      setError(t("errorNetwork"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="englishLevel">{t("englishLevel")}</Label>
            <select
              id="englishLevel"
              className={selectClassName}
              value={englishLevel}
              onChange={(e) => setEnglishLevel(e.target.value as CefrLevel)}
            >
              {cefrLevels.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          {editingPurposes ? (
            <div className="space-y-2">
              <CoursePurposeSelector
                value={selectedPurposes}
                onChange={(nextPurposes) => {
                  setSelectedPurposes(nextPurposes);
                  setError("");
                }}
                options={coursePurposes}
                legend={t("purposes")}
                hint={t("purposesHint")}
              />
              {selectedPurposes.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingPurposes(false)}
                >
                  {t("finishEditingPurposes")}
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-ink-muted">
                    {t("selectedPurposes")}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {formatCoursePurposes(selectedPurposes)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingPurposes(true)}
                >
                  {t("editPurposes")}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="surveyNotes">{t("notes")}</Label>
            <Textarea
              id="surveyNotes"
              value={surveyNotes}
              onChange={(e) => setSurveyNotes(e.target.value)}
              placeholder={t("notesPlaceholder")}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button className="w-full" onClick={handleComplete} disabled={submitting || loading}>
            {submitting ? t("saving") : t("complete")}
          </Button>

          <p className="text-center text-sm text-gray-500">
            {t(freeTrialEnabled ? "enrollmentNotice" : "enrollmentNoticePaused")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

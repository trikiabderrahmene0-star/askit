"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  UserCheck,
  XCircle,
} from "lucide-react";
import AllowRetakeButton from "@/components/AllowRetakeButton";
import type { QuestionItem } from "@/components/TrainingStudioClient";
import { evaluateWrittenAnswer, evaluateSummaryAnswer, normalizeBase } from "@/lib/answer-evaluation";

export interface SubmissionReviewItem {
  id: string;
  student_id: string;
  student_name: string;
  answers: Record<string, unknown>;
  score: number | null;
  max_score: number | null;
  submitted_at: string;
  is_validated: boolean;
}

interface ExamCopiesReviewClientProps {
  assessment: {
    id: string;
    title: string;
    subject: string;
    grading_mode: string;
    coefficient?: number;
    questions: QuestionItem[];
  };
  initialSubmissions: SubmissionReviewItem[];
}

export default function ExamCopiesReviewClient({
  assessment,
  initialSubmissions,
}: ExamCopiesReviewClientProps) {
  const router = useRouter();
  const [submissions, setSubmissions] =
    useState<SubmissionReviewItem[]>(initialSubmissions);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(
    initialSubmissions[0]?.id || null
  );
  const [questionDecisions, setQuestionDecisions] = useState<
    Record<string, boolean>
  >(() =>
    initialSubmissions[0]
      ? buildInitialDecisions(assessment.questions || [], initialSubmissions[0])
      : {}
  );
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const selectedSub =
    submissions.find((s) => s.id === selectedSubId) || null;

  function autoCheckQuestion(
    q: QuestionItem,
    studentAnsRaw: unknown
  ): boolean {
    const studentArr = Array.isArray(studentAnsRaw)
      ? studentAnsRaw.map((v) => String(v).trim().toLowerCase())
      : [];
    const correctArr = (q.correctAnswers || []).map((v) =>
      String(v).trim().toLowerCase()
    );
    if (studentArr.length === 0 || correctArr.length === 0) return false;
    if (q.type === "QCM_MULTIPLE") {
      return (
        studentArr.length === correctArr.length &&
        correctArr.every((c) => studentArr.includes(c))
      );
    }
    if (q.type === "ORDRE_IDEES") {
      return (
        studentArr.length === correctArr.length &&
        correctArr.every((c, idx) => normalizeBase(studentArr[idx]) === normalizeBase(c))
      );
    }
    if (q.type === "RESUME_TEXTE") {
      return evaluateSummaryAnswer(studentArr[0] || "", q.correctAnswers || []);
    }
    if (
      q.type === "REPONSE_COURTE" ||
      q.type === "TEXTE_A_TROUS" ||
      q.type === "SYNONYME_OPPOSE"
    ) {
      return evaluateWrittenAnswer(
        studentArr,
        q.correctAnswers || [],
        q.precisionLevel || "SOUPLE"
      );
    }
    return correctArr.includes(studentArr[0]);
  }

  function buildInitialDecisions(
    questions: QuestionItem[],
    sub: SubmissionReviewItem
  ): Record<string, boolean> {
    const saved = (
      sub.answers?.__teacher_review as
        | { questionDecisions?: Record<string, boolean> }
        | undefined
    )?.questionDecisions;

    const result: Record<string, boolean> = {};
    for (const q of questions) {
      if (saved && typeof saved[q.id] === "boolean") {
        result[q.id] = saved[q.id];
      } else {
        result[q.id] = autoCheckQuestion(q, sub.answers?.[q.id]);
      }
    }
    return result;
  }

  function selectSubmission(sub: SubmissionReviewItem) {
    setSelectedSubId(sub.id);
    setQuestionDecisions(buildInitialDecisions(assessment.questions || [], sub));
    setSavedBanner(false);
  }

  function computeScore(decisions: Record<string, boolean>) {
    const qs = assessment.questions || [];
    let earned = 0;
    let total = 0;
    for (const q of qs) {
      const pts = Number(q.points) > 0 ? Number(q.points) : 1;
      total += pts;
      if (decisions[q.id]) earned += pts;
    }
    if (assessment.grading_mode === "PER_QUESTION") {
      return { score: Math.round(earned * 100) / 100, maxScore: total || 20 };
    }
    const scale = Number(assessment.grading_mode) || 20;
    const score =
      total > 0 ? Math.round((earned / total) * scale * 100) / 100 : 0;
    return { score, maxScore: scale };
  }

  async function handleValidateCopy() {
    if (!selectedSub) return;
    setSaving(true);
    setSavedBanner(false);
    const { score, maxScore } = computeScore(questionDecisions);

    try {
      const res = await fetch("/api/admin/validate-submission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: selectedSub.id,
          assessmentId: assessment.id,
          studentId: selectedSub.student_id,
          questionDecisions,
          score,
          maxScore,
        }),
      });

      if (res.ok) {
        setSubmissions((prev) =>
          prev.map((item) =>
            item.id === selectedSub.id
              ? {
                  ...item,
                  score,
                  max_score: maxScore,
                  is_validated: true,
                  answers: {
                    ...item.answers,
                    __teacher_review: {
                      validated: true,
                      questionDecisions,
                    },
                  },
                }
              : item
          )
        );
        setSavedBanner(true);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const liveScore = computeScore(questionDecisions);
  const validatedCount = submissions.filter((s) => s.is_validated).length;

  return (
    <div className="space-y-6 pb-16">
      {/* En-tête */}
      <div className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/examens"
            className="p-2.5 rounded-xl bg-[#F7F4EB] hover:bg-[#E5DFD0] text-[#143628] transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
                {assessment.subject}
              </span>
              <span className="text-xs text-[#6B8277]">
                Coeff. {assessment.coefficient || 1}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#143628] mt-1">
              {assessment.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-bold">
          <span className="px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-[#143628]">
            {submissions.length} copie(s)
          </span>
          <span className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
            {validatedCount} validée(s)
          </span>
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center space-y-2">
          <FileCheck2 className="w-8 h-8 text-[#9AA8A1] mx-auto" />
          <h2 className="text-lg font-bold text-[#143628]">
            Aucune copie rendue pour le moment
          </h2>
          <p className="text-sm text-[#5C7469]">
            Les copies des élèves apparaîtront ici dès qu&apos;ils auront soumis leur examen.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* COLONNE GAUCHE : LISTE DES ÉLÈVES */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-[#E5DFD0] p-4 shadow-xs space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#5C7469] px-2 pb-2 border-b border-[#EFECE2]">
              Élèves ayant rendu ({submissions.length})
            </h2>

            <div className="space-y-2 pt-1">
              {submissions.map((sub) => {
                const active = sub.id === selectedSubId;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => selectSubmission(sub)}
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                      active
                        ? "bg-[#143628] border-[#143628] text-white shadow-xs"
                        : "bg-[#FAF9F5] border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm truncate">
                        {sub.student_name}
                      </span>
                      {sub.is_validated ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Validée
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            active
                              ? "bg-amber-400/25 text-amber-100"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          À valider
                        </span>
                      )}
                    </div>

                    <div
                      className={`mt-1.5 flex items-center justify-between text-xs ${
                        active ? "text-white/80" : "text-[#6B8277]"
                      }`}
                    >
                      <span>
                        Note :{" "}
                        <strong>
                          {sub.score ?? "-"} / {sub.max_score ?? 20}
                        </strong>
                      </span>
                      <span>
                        {new Date(sub.submitted_at).toLocaleDateString("fr-FR")}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* COLONNE DROITE : CORRECTION QUESTION PAR QUESTION */}
          {selectedSub && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E5DFD0] p-6 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFECE2] pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#143628]">
                      Copie de {selectedSub.student_name}
                    </h2>
                    <p className="text-xs text-[#6B8277]">
                      Rendu le{" "}
                      {new Date(selectedSub.submitted_at).toLocaleString(
                        "fr-FR",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}
                    </p>
                  </div>
                </div>

                <AllowRetakeButton
                  assessmentId={assessment.id}
                  studentId={selectedSub.student_id}
                  studentName={selectedSub.student_name}
                  onSuccess={() => {
                    const remaining = submissions.filter(
                      (s) => s.id !== selectedSub.id
                    );
                    setSubmissions(remaining);
                    if (remaining[0]) {
                      selectSubmission(remaining[0]);
                    } else {
                      setSelectedSubId(null);
                    }
                    router.refresh();
                  }}
                />
              </div>

              {/* Liste des questions */}
              <div className="space-y-4">
                {(assessment.questions || []).map((q, idx) => {
                  const isTrue = Boolean(questionDecisions[q.id]);
                  const rawAns = selectedSub.answers?.[q.id];
                  const studentText = Array.isArray(rawAns)
                    ? rawAns.join(", ")
                    : "";

                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-2xl border space-y-3 transition ${
                        isTrue
                          ? "bg-emerald-50/35 border-emerald-200"
                          : "bg-red-50/35 border-red-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-bold text-[#143628]">
                          {idx + 1}. {q.prompt}
                        </p>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E5DFD0] shrink-0">
                          {q.points || 1} pt(s)
                        </span>
                      </div>

                      {q.imageUrl && (
                        <div className="rounded-xl bg-white border border-[#E5DFD0] p-3 flex flex-col items-center gap-1.5">
                          <img
                            src={q.imageUrl}
                            alt={q.imageCaption || "Figure de la question"}
                            className="max-h-48 w-auto object-contain rounded-lg"
                          />
                          {q.imageCaption && (
                            <span className="text-[11px] text-[#5C7469]">
                              {q.imageCaption}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-white border border-[#E5DFD0]">
                          <span className="font-bold text-[#5C7469] block mb-1">
                            Réponse de l&apos;élève :
                          </span>
                          <span className="font-semibold text-[#143628]">
                            {studentText || "Aucune réponse saisie"}
                          </span>
                        </div>

                        <div className="p-3 rounded-xl bg-white border border-[#E5DFD0]">
                          <span className="font-bold text-[#2D6A4F] block mb-1">
                            Réponse attendue :
                          </span>
                          <span className="font-semibold text-[#143628]">
                            {(q.correctAnswers || []).join(", ")}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setQuestionDecisions((prev) => ({
                              ...prev,
                              [q.id]: true,
                            }))
                          }
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            isTrue
                              ? "bg-emerald-700 text-white border-emerald-700"
                              : "bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50"
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Vrai</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setQuestionDecisions((prev) => ({
                              ...prev,
                              [q.id]: false,
                            }))
                          }
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            !isTrue
                              ? "bg-red-600 text-white border-red-600"
                              : "bg-white text-red-700 border-red-200 hover:bg-red-50"
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Faux</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Barre de validation finale */}
              <div className="pt-4 border-t border-[#EFECE2] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#5C7469]">
                    Note calculée :{" "}
                    <strong className="text-base text-[#143628]">
                      {liveScore.score} / {liveScore.maxScore}
                    </strong>
                  </p>
                  {savedBanner && (
                    <p className="text-xs font-bold text-emerald-700 mt-0.5">
                      ✓ Note validée et publiée dans le bulletin de l&apos;élève.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleValidateCopy}
                  className="px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? "Validation en cours..."
                    : `Valider et publier (${liveScore.score} / ${liveScore.maxScore})`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

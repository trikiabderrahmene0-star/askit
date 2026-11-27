"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Lock,
  Award,
  ShieldCheck,
  Clock,
} from "lucide-react";

interface QuestionItem {
  id: string;
  type: string;
  prompt: string;
  options?: string[];
  correctAnswers: string[];
  explanation?: string;
  points?: number;
}

interface ExamRecapViewProps {
  assessment: {
    id: string;
    title: string;
    subject: string;
    coefficient?: number;
    result_release: "IMMEDIATE" | "DEFERRED" | string;
    questions: QuestionItem[];
  };
  submission: {
    id: string;
    answers: Record<string, string[] | string>;
    score: number | null;
    max_score: number | null;
    submitted_at: string;
  };
  backHref?: string;
}

function normalizeText(str: string) {
  return str
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function ExamRecapView({
  assessment,
  submission,
  backHref = "/eleve/examens",
}: ExamRecapViewProps) {
  const showCorrection = assessment.result_release === "IMMEDIATE";
  const answersMap = submission.answers || {};
  const questions = Array.isArray(assessment.questions)
    ? assessment.questions
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Barre supérieure */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs sm:text-sm font-bold text-[#143628] hover:bg-[#E6F2EC] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour aux sessions d&apos;examen</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
          <ShieldCheck className="w-4 h-4" />
          <span>Copie verrouillée (Tentative unique)</span>
        </span>
      </div>

      {/* En-tête de l'examen + Note */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
              {assessment.subject}
            </span>
            {assessment.coefficient && (
              <span className="text-xs font-semibold text-[#5C7469]">
                • Coeff. {assessment.coefficient}
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-[#143628]">
            {assessment.title}
          </h1>

          <p className="text-xs text-[#6B8277] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Copie rendue le{" "}
              {new Date(submission.submitted_at).toLocaleString("fr-FR", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </p>
        </div>

        {showCorrection && submission.score !== null ? (
          <div className="px-5 py-3.5 rounded-2xl bg-[#143628] text-white text-center shrink-0">
            <span className="text-[10px] uppercase tracking-wider text-[#A7D7C5] flex items-center justify-center gap-1">
              <Award className="w-3.5 h-3.5" />
              Note obtenue
            </span>
            <span className="text-2xl font-extrabold block mt-0.5">
              {submission.score} / {submission.max_score ?? 20}
            </span>
          </div>
        ) : (
          <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2 shrink-0">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Note masquée jusqu&apos;à publication par le prof</span>
          </div>
        )}
      </div>

      {/* Liste des réponses en lecture seule */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[#5C7469]">
          Récapitulatif de tes réponses ({questions.length} questions)
        </h2>

        {questions.map((q, index) => {
          const rawAns = answersMap[q.id];
          const userAns: string[] = Array.isArray(rawAns)
            ? rawAns
            : rawAns
            ? [String(rawAns)]
            : [];

          const expectedArr = Array.isArray(q.correctAnswers)
            ? q.correctAnswers
            : [];

          let isCorrect = false;
          if (showCorrection && expectedArr.length > 0) {
            if (q.type === "QCM_MULTIPLE") {
              const expected = [...expectedArr].map(normalizeText).sort();
              const given = [...userAns].map(normalizeText).sort();
              isCorrect =
                expected.length === given.length &&
                expected.every((val, idx) => val === given[idx]);
            } else {
              const expected = normalizeText(expectedArr[0] || "");
              const given = normalizeText(userAns[0] || "");
              isCorrect = expected !== "" && expected === given;
            }
          }

          return (
            <div
              key={q.id || index}
              className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-2xs space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm sm:text-base font-bold text-[#143628]">
                  <span className="text-[#2D6A4F] mr-2">Q{index + 1}.</span>
                  {q.prompt}
                </p>

                {showCorrection && expectedArr.length > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                      isCorrect
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Incorrect</span>
                      </>
                    )}
                  </span>
                )}
              </div>

              {/* Réponse enregistrée */}
              <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#EFECE2] text-xs sm:text-sm">
                <span className="font-bold text-[#5C7469] block mb-1">
                  Ta réponse enregistrée :
                </span>
                <span className="font-semibold text-[#143628]">
                  {userAns.length > 0 ? userAns.join(", ") : "Aucune réponse"}
                </span>
              </div>

              {/* Correction (uniquement si autorisée par le professeur) */}
              {showCorrection && expectedArr.length > 0 && !isCorrect && (
                <div className="p-3.5 rounded-xl bg-[#E6F2EC]/70 border border-[#C6E0D3] text-xs sm:text-sm space-y-1">
                  <span className="font-bold text-[#143628] block">
                    Réponse attendue : {expectedArr.join(", ")}
                  </span>
                  {q.explanation && (
                    <p className="text-[#2E4A3E] text-xs">{q.explanation}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
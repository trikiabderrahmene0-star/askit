"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  XCircle,
  GraduationCap,
  Send,
  RotateCcw,
  Award,
  Lock,
  CloudCheck,
  WifiOff,
  ShieldAlert,
} from "lucide-react";
import type { QuestionItem } from "./TrainingStudioClient";

interface SessionData {
  source_content?: string | null;
  language?: string | null;
  exercise_type?: string | null;
  id: string;
  mode: string;
  title: string;
  subject: string;
  difficulty: string;
  grading_mode: string;
  timer_mode: "NONE" | "GLOBAL" | "PER_QUESTION";
  timer_value: number;
  result_release: "IMMEDIATE" | "DEFERRED";
  questions: QuestionItem[];
}

interface CorrectionDetail {
  questionId: string;
  isCorrect: boolean;
  userAnswers: string[];
  correctAnswers: string[];
  explanation: string;
  pointsEarned: number;
  maxPoints: number;
}

interface InitialDraft {
  answers?: Record<string, string[]>;
  current_index?: number;
  seconds_left?: number;
}

interface InteractiveSessionPlayerProps {
  sessionData: SessionData;
  previewMode?: boolean;
  backHref: string;
  initialDraft?: InitialDraft | null;
}

export default function InteractiveSessionPlayer({
  sessionData,
  previewMode = false,
  backHref,
  initialDraft = null,
}: InteractiveSessionPlayerProps) {
  const questions = sessionData.questions || [];
  const isExam = sessionData.mode === "EXAM";
  const storageKey = `askit_draft_${sessionData.id}`;

  const defaultSeconds =
    sessionData.timer_mode === "GLOBAL"
      ? sessionData.timer_value * 60
      : sessionData.timer_mode === "PER_QUESTION"
      ? sessionData.timer_value
      : 0;

  const [currentIndex, setCurrentIndex] = useState(
    initialDraft?.current_index || 0
  );
  const [answers, setAnswers] = useState<Record<string, string[]>>(
    initialDraft?.answers || {}
  );
  const [secondsLeft, setSecondsLeft] = useState(
    initialDraft?.seconds_left && initialDraft.seconds_left > 0
      ? initialDraft.seconds_left
      : defaultSeconds
  );

  const [submitting, setSubmitting] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"IDLE" | "SAVING" | "SAVED">(
    "IDLE"
  );
  const [submitError, setSubmitError] = useState("");

  const [result, setResult] = useState<{
    score: number;
    maxScore: number;
    resultRelease: "IMMEDIATE" | "DEFERRED";
    details: CorrectionDetail[];
  } | null>(null);

  // Restauration depuis localStorage si la coupure a eu lieu avant sync cloud
  useEffect(() => {
    if (previewMode) return;
    try {
      const localRaw = localStorage.getItem(storageKey);
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (parsed.answers && Object.keys(parsed.answers).length > 0) {
          setAnswers((prev) => ({ ...prev, ...parsed.answers }));
        }
        if (typeof parsed.currentIndex === "number") {
          setCurrentIndex(parsed.currentIndex);
        }
        if (typeof parsed.secondsLeft === "number" && parsed.secondsLeft > 0) {
          setSecondsLeft(parsed.secondsLeft);
        }
      }
    } catch {
      // Ignore erreur localStorage
    }
  }, [previewMode, storageKey]);

  // Surveillance connexion internet en temps réel
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    setIsOffline(!navigator.onLine);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  // Sauvegarde automatique locale + cloud à chaque modification
  useEffect(() => {
    if (previewMode || result) return;

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ answers, currentIndex, secondsLeft })
      );
    } catch {
      // Ignore quota
    }

    if (isOffline) return;

    setSaveStatus("SAVING");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/assessments/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assessmentId: sessionData.id,
            answers,
            currentIndex,
            secondsLeft,
          }),
        });
        if (res.ok) {
          setSaveStatus("SAVED");
        }
      } catch {
        setIsOffline(true);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    answers,
    currentIndex,
    secondsLeft,
    previewMode,
    result,
    isOffline,
    sessionData.id,
    storageKey,
  ]);

  const [showReadingText, setShowReadingText] = useState(true);

  function moveIdeaAnswer(
    questionId: string,
    initialOptions: string[],
    idx: number,
    dir: -1 | 1
  ) {
    setAnswers((prev) => {
      const currentList =
        Array.isArray(prev[questionId]) &&
        prev[questionId].length === initialOptions.length
          ? [...prev[questionId]]
          : [...initialOptions];
      const target = idx + dir;
      if (target < 0 || target >= currentList.length) return prev;
      [currentList[idx], currentList[target]] = [
        currentList[target],
        currentList[idx],
      ];
      return { ...prev, [questionId]: currentList };
    });
  }

  const currentQuestion = questions[currentIndex];

  const handleSubmit = useCallback(async () => {
    if (submitting || result) return;
    setSubmitting(true);
    setSubmitError("");

    try {
      const res = await fetch("/api/assessments/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessmentId: sessionData.id,
          answers,
          preview: previewMode,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // Ignore
        }
        setResult(data);
      } else {
        setSubmitError(data.error || "Erreur lors de l'envoi de la copie.");
      }
    } catch {
      setIsOffline(true);
      setSubmitError(
        "Coupure internet détectée : vos réponses sont conservées en sécurité sur votre appareil. Cliquez sur « Valider mes réponses » dès le retour de la connexion."
      );
    } finally {
      setSubmitting(false);
    }
  }, [submitting, result, sessionData.id, answers, previewMode, storageKey]);

  useEffect(() => {
    if (sessionData.timer_mode === "NONE" || result) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (sessionData.timer_mode === "GLOBAL") {
            handleSubmit();
            return 0;
          }
          if (sessionData.timer_mode === "PER_QUESTION") {
            if (currentIndex < questions.length - 1) {
              setCurrentIndex((idx) => idx + 1);
              return sessionData.timer_value;
            } else {
              handleSubmit();
              return 0;
            }
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    sessionData.timer_mode,
    sessionData.timer_value,
    currentIndex,
    questions.length,
    result,
    handleSubmit,
  ]);

  function selectSingleOption(qId: string, option: string) {
    setAnswers((prev) => ({ ...prev, [qId]: [option] }));
  }

  function toggleMultiOption(qId: string, option: string) {
    setAnswers((prev) => {
      const current = prev[qId] || [];
      const exists = current.includes(option);
      return {
        ...prev,
        [qId]: exists
          ? current.filter((item) => item !== option)
          : [...current, option],
      };
    });
  }

  function setTextAnswer(qId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [qId]: [value] }));
  }

  function formatTime(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function handleRetry() {
    setAnswers({});
    setCurrentIndex(0);
    setResult(null);
    setSecondsLeft(defaultSeconds);
  }

  if (result) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl border border-[#E5DFD0] p-8 text-center shadow-sm space-y-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto">
            {result.resultRelease === "DEFERRED" && !previewMode ? (
              <Lock className="w-8 h-8" />
            ) : (
              <Award className="w-8 h-8" />
            )}
          </div>

          <h1 className="text-2xl font-bold text-[#143628]">
            {result.resultRelease === "DEFERRED" && !previewMode
              ? "Copie d'examen enregistrée !"
              : isExam
              ? "Examen terminé & Note inscrite au bulletin !"
              : "Session terminée !"}
          </h1>

          {result.resultRelease === "DEFERRED" && !previewMode ? (
            <p className="text-sm text-[#5C7469] max-w-md mx-auto">
              Vos réponses ont été transmises à votre professeur. Votre note et le corrigé détaillé apparaîtront dans « Mes notes » après validation.
            </p>
          ) : (
            <div>
              <p className="text-4xl font-extrabold text-[#143628]">
                {result.score}{" "}
                <span className="text-xl font-semibold text-[#6B8277]">
                  / {result.maxScore}
                </span>
              </p>
              <p className="text-xs text-[#5C7469] mt-1">
                {isExam && !previewMode
                  ? "Note synchronisée automatiquement avec votre bulletin scolaire."
                  : "Correction automatique instantanée"}
              </p>
            </div>
          )}

          <div className="pt-3 flex flex-wrap justify-center gap-3">
            <a
              href={backHref}
              className="px-5 py-2.5 rounded-xl bg-[#143628] text-white text-sm font-semibold hover:bg-[#1E4D3B] transition"
            >
              Retour
            </a>
            {(!isExam || previewMode) && (
              <button
                onClick={handleRetry}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F7F4EB] border border-[#DFD8C8] text-[#143628] text-sm font-semibold hover:bg-[#E5DFD0] transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Recommencer</span>
              </button>
            )}
          </div>
        </motion.div>

        {result.details.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#143628]">
              Correction détaillée & Explications
            </h2>

            {questions.map((q, idx) => {
              const det = result.details.find((d) => d.questionId === q.id);
              if (!det) return null;

              return (
                <div
                  key={q.id}
                  className={`p-5 rounded-2xl border bg-white space-y-3 ${
                    det.isCorrect ? "border-emerald-200" : "border-red-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold text-[#143628]">
                      {idx + 1}. {q.prompt}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                        det.isCorrect
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {det.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> Incorrect
                        </>
                      )}
                    </span>
                  </div>

                  <div className="text-xs space-y-1">
                    <p className="text-[#5C7469]">
                      Ta réponse :{" "}
                      <span className="font-semibold text-[#143628]">
                        {det.userAnswers.length > 0
                          ? det.userAnswers.join(", ")
                          : "Aucune réponse"}
                      </span>
                    </p>
                    {!det.isCorrect && (
                      <p className="text-emerald-700">
                        Bonne réponse :{" "}
                        <span className="font-bold">
                          {det.correctAnswers.join(", ")}
                        </span>
                      </p>
                    )}
                  </div>

                  {det.explanation && (
                    <div className="p-3 rounded-xl bg-[#F7F4EB] text-xs text-[#2E4A3E] flex items-start gap-2">
                      <GraduationCap className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" />
                      <span>{det.explanation}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const progressPct = ((currentIndex + 1) / questions.length) * 100;
  const currentAnswers = answers[currentQuestion.id] || [];

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {previewMode && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center justify-between">
          <span>
            Mode Aperçu Professeur ({isExam ? "Examen" : "Entraînement"}) — Vue exacte côté élève
          </span>
          <a href={backHref} className="underline">
            Quitter l&apos;aperçu
          </a>
        </div>
      )}

      {/* Bandeau statut sauvegarde automatique / coupure internet */}
      {!previewMode && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
            isOffline
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-[#E6F2EC] border-[#C6E0D3] text-[#143628]"
          }`}
        >
          <div className="flex items-center gap-2">
            {isOffline ? (
              <>
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>
                  Hors ligne — Vos réponses sont sauvegardées localement et seront synchronisées dès le retour d&apos;internet.
                </span>
              </>
            ) : (
              <>
                <CloudCheck className="w-4 h-4 shrink-0 text-[#2D6A4F]" />
                <span>
                  {isExam
                    ? "Examen officiel (tentative unique) • Sauvegarde automatique active"
                    : "Sauvegarde automatique active"}
                </span>
              </>
            )}
          </div>

          {!isOffline && saveStatus === "SAVED" && (
            <span className="text-[11px] text-[#2D6A4F]">Synchronisé</span>
          )}
        </div>
      )}

      {submitError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

            {sessionData.source_content && sessionData.source_content.trim() && (
        <div className="bg-white rounded-3xl border border-[#C6E0D3] p-5 sm:p-7 shadow-xs space-y-3 mb-6">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
              {sessionData.language === "Anglais" || sessionData.exercise_type === "ETUDE_DE_TEXTE"
                ? "Reading Text — Texte d'étude"
                : "Document / Texte support"}
            </span>
            <button
              type="button"
              onClick={() => setShowReadingText((v) => !v)}
              className="text-xs font-bold text-[#2D6A4F] hover:underline cursor-pointer"
            >
              {showReadingText ? "Masquer le texte" : "Afficher le texte"}
            </button>
          </div>

          {showReadingText && (
            <div className="max-h-80 overflow-y-auto pr-2 space-y-3 text-sm sm:text-base leading-relaxed text-[#143628] whitespace-pre-line">
              {sessionData.source_content}
            </div>
          )}
        </div>
      )}

<div className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F]">
              {isExam ? "EXAMEN • " : ""}
              {sessionData.subject} • {sessionData.difficulty}
            </span>
            <h1 className="text-lg sm:text-xl font-bold text-[#143628]">
              {sessionData.title}
            </h1>
          </div>

          {sessionData.timer_mode !== "NONE" && (
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-mono text-sm font-bold ${
                secondsLeft <= 15
                  ? "bg-red-100 text-red-700 animate-pulse"
                  : "bg-[#F7F4EB] text-[#143628]"
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTime(secondsLeft)}</span>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-[#5C7469]">
            <span>
              Question {currentIndex + 1} sur {questions.length}
            </span>
            <span>{Math.round(progressPct)}%</span>
          </div>
          <div className="h-2 w-full bg-[#F7F4EB] rounded-full overflow-hidden">
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.3 }}
              className="h-full bg-[#143628] rounded-full"
            />
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-3xl border border-[#E5DFD0] p-6 sm:p-8 shadow-sm space-y-6"
        >
          {currentQuestion.imageUrl && (
            <div className="rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] p-4 flex flex-col items-center gap-2">
              <img
                src={currentQuestion.imageUrl}
                alt={currentQuestion.imageCaption || "Illustration de la question"}
                className="max-h-72 w-auto object-contain rounded-xl"
              />
              {currentQuestion.imageCaption && (
                <p className="text-xs font-medium text-[#5C7469] text-center">
                  {currentQuestion.imageCaption}
                </p>
              )}
            </div>
          )}

          {currentQuestion.type === "IN_WHICH_PARAGRAPH" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(currentQuestion.options || []).map((opt) => {
                const selected = (answers[currentQuestion.id] || [])[0] === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: [opt],
                      }))
                    }
                    className={`p-4 rounded-2xl border text-left font-semibold text-sm transition cursor-pointer ${
                      selected
                        ? "bg-[#143628] text-white border-[#143628]"
                        : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:border-[#2D6A4F]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === "SYNONYME_OPPOSE" && (
            <div className="space-y-2">
              <input
                type="text"
                value={(answers[currentQuestion.id] || [])[0] || ""}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQuestion.id]: [e.target.value],
                  }))
                }
                placeholder="Write the word from the text..."
                className="w-full px-4 py-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-base font-semibold text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>
          )}

          {currentQuestion.type === "ORDRE_IDEES" && (() => {
            const baseOpts = currentQuestion.options || [];
            const orderedList =
              Array.isArray(answers[currentQuestion.id]) &&
              answers[currentQuestion.id].length === baseOpts.length
                ? answers[currentQuestion.id]
                : baseOpts;

            return (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#5C7469]">
                  Utilisez les flèches ↑ et ↓ pour placer les idées dans l&apos;ordre du texte (1 = première idée) :
                </p>
                {orderedList.map((idea, idx) => (
                  <div
                    key={`${idea}_${idx}`}
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8]"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#143628] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="flex-1 text-sm font-medium text-[#143628]">
                      {idea}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          if (!answers[currentQuestion.id]) {
                            setAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.id]: [...baseOpts],
                            }));
                          }
                          moveIdeaAnswer(currentQuestion.id, baseOpts, idx, -1);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD8C8] text-xs font-bold text-[#143628] hover:bg-[#E6F2EC] disabled:opacity-30 cursor-pointer"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedList.length - 1}
                        onClick={() => {
                          if (!answers[currentQuestion.id]) {
                            setAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.id]: [...baseOpts],
                            }));
                          }
                          moveIdeaAnswer(currentQuestion.id, baseOpts, idx, 1);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD8C8] text-xs font-bold text-[#143628] hover:bg-[#E6F2EC] disabled:opacity-30 cursor-pointer"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}

          {currentQuestion.type === "RESUME_TEXTE" && (() => {
            const currentText = (answers[currentQuestion.id] || [])[0] || "";
            const wordsCount = currentText.trim()
              ? currentText.trim().split(/\s+/).length
              : 0;
            return (
              <div className="space-y-2">
                <textarea
                  rows={4}
                  value={currentText}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [currentQuestion.id]: [e.target.value],
                    }))
                  }
                  placeholder="Write a short summary (2-3 sentences) of the text in your own words..."
                  className="w-full p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm leading-relaxed text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
                <div className="flex justify-end text-xs text-[#6B8277]">
                  {wordsCount} mot(s)
                </div>
              </div>
            );
          })()}

          {currentQuestion.type === "TEXTE_A_TROUS" &&
          currentQuestion.prompt.includes("___") ? (
            <div className="text-lg sm:text-xl font-semibold text-[#143628] leading-relaxed">
              {currentQuestion.prompt.split("___").map((part, idx, arr) => (
                <span key={idx}>
                  {part}
                  {idx < arr.length - 1 && (
                    <input
                      type="text"
                      value={currentAnswers[0] || ""}
                      onChange={(e) =>
                        setTextAnswer(currentQuestion.id, e.target.value)
                      }
                      placeholder="ta réponse..."
                      className="mx-2 px-3 py-1 rounded-xl bg-[#FAF9F5] border-2 border-[#2D6A4F] text-[#143628] font-bold text-base focus:outline-none focus:ring-2 focus:ring-[#40916C] w-44 inline-block"
                    />
                  )}
                </span>
              ))}
            </div>
          ) : (
            <h2 className="text-lg sm:text-xl font-bold text-[#143628] leading-snug">
              {currentQuestion.prompt}
            </h2>
          )}

          {currentQuestion.type === "QCM_UNIQUE" && (
            <div className="space-y-3">
              {currentQuestion.options.map((opt, idx) => {
                const selected = currentAnswers[0] === opt;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectSingleOption(currentQuestion.id, opt)}
                    className={`w-full p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 transition cursor-pointer ${
                      selected
                        ? "bg-[#143628] border-[#143628] text-white shadow-md"
                        : "bg-[#FAF9F5] border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        selected
                          ? "bg-white text-[#143628]"
                          : "bg-white border border-[#DFD8C8] text-[#5C7469]"
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-sm font-medium">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === "QCM_MULTIPLE" && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#5C7469]">
                Plusieurs réponses possibles :
              </p>
              {currentQuestion.options.map((opt, idx) => {
                const selected = currentAnswers.includes(opt);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleMultiOption(currentQuestion.id, opt)}
                    className={`w-full p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 transition cursor-pointer ${
                      selected
                        ? "bg-[#E6F2EC] border-[#143628] text-[#143628]"
                        : "bg-[#FAF9F5] border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
                    }`}
                  >
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 ${
                        selected ? "text-[#143628]" : "text-[#B5C2BC]"
                      }`}
                    />
                    <span className="text-sm font-medium">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === "VRAI_FAUX" && (
            <div className="grid grid-cols-2 gap-4">
              {["Vrai", "Faux"].map((choice) => {
                const selected = currentAnswers[0] === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => selectSingleOption(currentQuestion.id, choice)}
                    className={`py-5 rounded-2xl border-2 font-bold text-base transition cursor-pointer ${
                      selected
                        ? "bg-[#143628] border-[#143628] text-white shadow-md"
                        : "bg-[#FAF9F5] border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
          )}

          {(currentQuestion.type === "REPONSE_COURTE" ||
            (currentQuestion.type === "TEXTE_A_TROUS" &&
              !currentQuestion.prompt.includes("___"))) && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C7469] mb-2">
                Votre réponse
              </label>
              <input
                type="text"
                value={currentAnswers[0] || ""}
                onChange={(e) =>
                  setTextAnswer(currentQuestion.id, e.target.value)
                }
                placeholder="Saisissez votre réponse ici..."
                className="w-full px-4 py-3.5 rounded-2xl bg-[#FAF9F5] border-2 border-[#DFD8C8] text-[#143628] font-medium focus:outline-none focus:border-[#143628]"
              />
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          disabled={currentIndex === 0 || sessionData.timer_mode === "PER_QUESTION"}
          onClick={() => setCurrentIndex((prev) => prev - 1)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm font-semibold text-[#143628] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Précédent</span>
        </button>

        {currentIndex < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => {
              setCurrentIndex((prev) => prev + 1);
              if (sessionData.timer_mode === "PER_QUESTION") {
                setSecondsLeft(sessionData.timer_value);
              }
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold transition cursor-pointer"
          >
            <span>Question suivante</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2D6A4F] hover:bg-[#143628] text-white text-sm font-bold shadow-lg transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? "Envoi..."
                : isExam
                ? "Rendre ma copie définitive"
                : "Valider mes réponses"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
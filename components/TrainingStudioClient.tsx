"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap,
  Plus,
  ArrowLeft,
  FileText,
  Users,
  UserCheck,
  Clock,
  Award,
  Eye,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Send,
  Layers,
  AlertCircle,
  ShieldCheck,
  Unlock,
  Pencil,
  Save,
  X,
  SlidersHorizontal,
  Image as ImageIcon,
  Sparkles,
  Upload,
  Link2,
} from "lucide-react";
import SubjectSelect from "@/components/SubjectSelect";
import {
  PRECISION_OPTIONS,
  type PrecisionLevel,
} from "@/lib/answer-evaluation";
import type { VisualStylePreference } from "@/lib/question-visuals";

export interface QuestionItem {
  id: string;
  type:
    | "QCM_UNIQUE"
    | "QCM_MULTIPLE"
    | "VRAI_FAUX"
    | "REPONSE_COURTE"
    | "TEXTE_A_TROUS";
  prompt: string;
  options: string[];
  correctAnswers: string[];
  precisionLevel?: PrecisionLevel;
  imageUrl?: string;
  imageCaption?: string;
  explanation: string;
  points: number;
}

export interface AssessmentRecord {
  id: string;
  mode?: "TRAINING" | "EXAM";
  title: string;
  subject: string;
  language?: string;
  difficulty: string;
  exercise_type: string;
  instructions?: string;
  source_content?: string;
  grading_mode: string;
  coefficient?: number;
  timer_mode: string;
  timer_value: number;
  result_release: string;
  target_type: string;
  target_ids: string[];
  questions: QuestionItem[];
  submissions_count?: number;
  created_at: string;
}

interface TrainingStudioClientProps {
  mode?: "TRAINING" | "EXAM";
  initialSessions: AssessmentRecord[];
  classes: { id: string; name: string }[];
  students: { id: string; full_name: string; class_id: string | null }[];
}

const EXERCISE_TYPES = [
  { id: "QCM_UNIQUE", label: "QCM (Choix unique)" },
  { id: "QCM_MULTIPLE", label: "QCM (Choix multiple)" },
  { id: "REPONSE_COURTE", label: "Réponses courtes" },
  { id: "VRAI_FAUX", label: "Vrai / Faux" },
  { id: "TEXTE_A_TROUS", label: "Texte à trous" },
  { id: "MIXTE", label: "Format Mixte" },
];

const QUESTION_TYPE_OPTIONS: { id: QuestionItem["type"]; label: string }[] = [
  { id: "QCM_UNIQUE", label: "QCM (Choix unique)" },
  { id: "QCM_MULTIPLE", label: "QCM (Choix multiple)" },
  { id: "VRAI_FAUX", label: "Vrai / Faux" },
  { id: "REPONSE_COURTE", label: "Réponse courte (écrite)" },
  { id: "TEXTE_A_TROUS", label: "Texte à trous (écrit)" },
];

const VISUAL_STYLE_OPTIONS: { id: VisualStylePreference; label: string }[] = [
  { id: "AUTO", label: "Auto (Schéma ou Photo selon matière)" },
  { id: "SCHEMA", label: "Schémas & Figures (Maths, Sciences)" },
  { id: "PHOTO", label: "Photos réelles (Histoire, Géo, SVT)" },
];

const DIFFICULTIES = ["Facile", "Intermédiaire", "Difficile", "Adaptatif"];
const LANGUAGES = ["Français", "Anglais", "Espagnol", "Allemand", "Arabe"];

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/webp", 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function TrainingStudioClient({
  mode = "TRAINING",
  initialSessions,
  classes,
  students,
}: TrainingStudioClientProps) {
  const router = useRouter();
  const isExam = mode === "EXAM";

  const [sessions, setSessions] = useState<AssessmentRecord[]>(initialSessions);
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  // Paramètres pédagogiques
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [language, setLanguage] = useState("Français");
  const [difficulty, setDifficulty] = useState("Intermédiaire");
  const [exerciseType, setExerciseType] = useState("MIXTE");
  const [questionCount, setQuestionCount] = useState(5);
  const [defaultPrecision, setDefaultPrecision] =
    useState<PrecisionLevel>("SOUPLE");

  // Options images / schémas
  const [includeImages, setIncludeImages] = useState(false);
  const [imageQuestionCount, setImageQuestionCount] = useState(2);
  const [imageStyle, setImageStyle] = useState<VisualStylePreference>("AUTO");
  const [visualLoadingId, setVisualLoadingId] = useState<string | null>(null);
  const [urlInputOpenId, setUrlInputOpenId] = useState<string | null>(null);
  const [tempImageUrl, setTempImageUrl] = useState("");

  // Instructions & Ancrage cours
  const [instructions, setInstructions] = useState("");
  const [sourceContent, setSourceContent] = useState("");

  // Ciblage & règles
  const [targetType, setTargetType] = useState<"CLASSES" | "STUDENTS">("CLASSES");
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [gradingMode, setGradingMode] = useState("20");
  const [coefficient, setCoefficient] = useState(1);
  const [timerMode, setTimerMode] = useState<"NONE" | "GLOBAL" | "PER_QUESTION">(
    isExam ? "GLOBAL" : "NONE"
  );
  const [timerValue, setTimerValue] = useState(isExam ? 30 : 15);
  const [resultRelease, setResultRelease] = useState<"IMMEDIATE" | "DEFERRED">(
    isExam ? "DEFERRED" : "IMMEDIATE"
  );

  // État & Questions
  const [generating, setGenerating] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);

  function resetStudio() {
    setEditingSessionId(null);
    setTitle("");
    setSubject("");
    setLanguage("Français");
    setDifficulty("Intermédiaire");
    setExerciseType("MIXTE");
    setQuestionCount(5);
    setDefaultPrecision("SOUPLE");
    setIncludeImages(false);
    setImageQuestionCount(2);
    setImageStyle("AUTO");
    setVisualLoadingId(null);
    setUrlInputOpenId(null);
    setTempImageUrl("");
    setInstructions("");
    setSourceContent("");
    setTargetType("CLASSES");
    setSelectedTargets([]);
    setGradingMode("20");
    setCoefficient(1);
    setTimerMode(isExam ? "GLOBAL" : "NONE");
    setTimerValue(isExam ? 30 : 15);
    setResultRelease(isExam ? "DEFERRED" : "IMMEDIATE");
    setQuestions([]);
    setErrorMsg("");
  }

  function startEditSession(item: AssessmentRecord) {
    setEditingSessionId(item.id);
    setTitle(item.title || "");
    setSubject(item.subject || "");
    setLanguage(item.language || "Français");
    setDifficulty(item.difficulty || "Intermédiaire");
    setExerciseType(item.exercise_type || "MIXTE");
    const qLen =
      Array.isArray(item.questions) && item.questions.length > 0
        ? item.questions.length
        : 5;
    setQuestionCount(qLen);
    setInstructions(item.instructions || "");
    setSourceContent(item.source_content || "");
    setTargetType(item.target_type === "STUDENTS" ? "STUDENTS" : "CLASSES");
    setSelectedTargets(
      Array.isArray(item.target_ids) ? [...item.target_ids] : []
    );
    setGradingMode(item.grading_mode || "20");
    setCoefficient(Number(item.coefficient) || 1);
    setTimerMode(
      item.timer_mode === "GLOBAL" || item.timer_mode === "PER_QUESTION"
        ? item.timer_mode
        : "NONE"
    );
    setTimerValue(
      Number(item.timer_value) > 0
        ? Number(item.timer_value)
        : isExam
        ? 30
        : 15
    );
    setResultRelease(
      item.result_release === "DEFERRED" ? "DEFERRED" : "IMMEDIATE"
    );

    const clonedQuestions: QuestionItem[] = (item.questions || []).map(
      (q, idx) => ({
        id: q.id || `q_${Date.now()}_${idx}`,
        type: q.type || "QCM_UNIQUE",
        prompt: q.prompt || "",
        options: Array.isArray(q.options) ? [...q.options] : [],
        correctAnswers:
          Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0
            ? [...q.correctAnswers]
            : [""],
        precisionLevel: q.precisionLevel || "SOUPLE",
        imageUrl: q.imageUrl || undefined,
        imageCaption: q.imageCaption || "",
        explanation: q.explanation || "",
        points: Number(q.points) || 1,
      })
    );

    const imagesCount = clonedQuestions.filter((q) => Boolean(q.imageUrl)).length;
    setIncludeImages(imagesCount > 0);
    setImageQuestionCount(imagesCount > 0 ? imagesCount : Math.min(2, qLen));

    const firstWritten = clonedQuestions.find(
      (q) => q.type === "REPONSE_COURTE" || q.type === "TEXTE_A_TROUS"
    );
    setDefaultPrecision(firstWritten?.precisionLevel || "SOUPLE");

    setQuestions(clonedQuestions);
    setErrorMsg("");
    setStudioOpen(true);
  }

  function applyGlobalPrecision(level: PrecisionLevel) {
    setDefaultPrecision(level);
    setQuestions((prev) =>
      prev.map((q) =>
        q.type === "REPONSE_COURTE" || q.type === "TEXTE_A_TROUS"
          ? { ...q, precisionLevel: level }
          : q
      )
    );
  }

  function toggleTarget(id: string) {
    setSelectedTargets((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleGenerateAll() {
    if (!subject.trim()) {
      setErrorMsg("Veuillez renseigner la matière avant de générer.");
      return;
    }

    setGenerating(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/ai/generate-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          language,
          difficulty,
          exerciseType,
          questionCount,
          instructions,
          sourceContent,
          includeImages,
          imageQuestionCount: includeImages ? imageQuestionCount : 0,
          imageStyle,
          singleRegenerate: false,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la génération");
      } else {
        const enriched = (data.questions || []).map((q: QuestionItem) => ({
          ...q,
          precisionLevel: defaultPrecision,
        }));
        setQuestions(enriched);
        if (!title.trim()) {
          setTitle(
            isExam ? `Examen — ${subject}` : `Entraînement — ${subject}`
          );
        }
      }
    } catch {
      setErrorMsg("Erreur réseau pendant la génération.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleRegenerateSingle(qId: string, withImage = false) {
    setRegeneratingId(qId);
    setErrorMsg("");

    try {
      const res = await fetch("/api/ai/generate-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          language,
          difficulty,
          exerciseType,
          instructions,
          sourceContent,
          includeImages: withImage,
          imageQuestionCount: withImage ? 1 : 0,
          imageStyle,
          singleRegenerate: true,
          existingQuestions: questions,
        }),
      });

      const data = await res.json();
      if (res.ok && data.questions?.[0]) {
        const replacement = {
          ...data.questions[0],
          precisionLevel: defaultPrecision,
        };
        setQuestions((prev) =>
          prev.map((item) => (item.id === qId ? replacement : item))
        );
      } else {
        setErrorMsg(data.error || "Impossible de régénérer cette question.");
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la régénération.");
    } finally {
      setRegeneratingId(null);
    }
  }

  async function handleGenerateVisualForQuestion(q: QuestionItem) {
    setVisualLoadingId(q.id);
    setErrorMsg("");
    try {
      const res = await fetch("/api/ai/generate-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generateVisualOnly: true,
          subject: subject || "Mathématiques",
          targetPrompt: q.prompt,
          imageStyle,
        }),
      });
      const data = await res.json();
      if (res.ok && data.imageUrl) {
        updateQuestion(q.id, {
          imageUrl: data.imageUrl,
          imageCaption: data.imageCaption || q.imageCaption || "",
        });
      } else {
        setErrorMsg(data.error || "Échec de la génération du visuel.");
      }
    } catch {
      setErrorMsg("Erreur réseau pendant la création du visuel.");
    } finally {
      setVisualLoadingId(null);
    }
  }

  async function handleUploadImageForQuestion(qId: string, file?: File) {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      updateQuestion(qId, { imageUrl: dataUrl });
    } catch {
      setErrorMsg("Impossible de lire le fichier image sélectionné.");
    }
  }

  function updateQuestion(id: string, patch: Partial<QuestionItem>) {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch } : q))
    );
  }

  function changeQuestionType(qId: string, newType: QuestionItem["type"]) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        if (newType === "VRAI_FAUX") {
          return {
            ...q,
            type: newType,
            options: ["Vrai", "Faux"],
            correctAnswers: ["Vrai"],
          };
        }
        if (newType === "QCM_UNIQUE" || newType === "QCM_MULTIPLE") {
          const isOldVf =
            q.options.length === 2 &&
            q.options[0] === "Vrai" &&
            q.options[1] === "Faux";
          const opts =
            q.options.length >= 2 && !isOldVf
              ? q.options
              : ["Choix A", "Choix B", "Choix C", "Choix D"];
          const validCorrect = q.correctAnswers.filter((c) => opts.includes(c));
          return {
            ...q,
            type: newType,
            options: opts,
            correctAnswers: validCorrect.length > 0 ? validCorrect : [opts[0]],
          };
        }
        return {
          ...q,
          type: newType,
          options: [],
          correctAnswers:
            q.correctAnswers.length > 0 ? q.correctAnswers : [""],
          precisionLevel: q.precisionLevel || defaultPrecision,
        };
      })
    );
  }

  function updateOption(qId: string, optIndex: number, newValue: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const oldVal = q.options[optIndex];
        const nextOptions = [...q.options];
        nextOptions[optIndex] = newValue;
        const nextCorrect = q.correctAnswers.map((c) =>
          c === oldVal ? newValue : c
        );
        return { ...q, options: nextOptions, correctAnswers: nextCorrect };
      })
    );
  }

  function addOption(qId: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const nextNum = q.options.length + 1;
        return {
          ...q,
          options: [...q.options, `Choix ${nextNum}`],
        };
      })
    );
  }

  function removeOption(qId: string, optIndex: number) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId || q.options.length <= 2) return q;
        const removedVal = q.options[optIndex];
        const nextOptions = q.options.filter((_, idx) => idx !== optIndex);
        const nextCorrect = q.correctAnswers.filter((c) => c !== removedVal);
        return {
          ...q,
          options: nextOptions,
          correctAnswers:
            nextCorrect.length > 0 ? nextCorrect : [nextOptions[0]],
        };
      })
    );
  }

  function toggleCorrectOption(qId: string, optionValue: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        if (q.type === "QCM_UNIQUE" || q.type === "VRAI_FAUX") {
          return { ...q, correctAnswers: [optionValue] };
        }
        const exists = q.correctAnswers.includes(optionValue);
        return {
          ...q,
          correctAnswers: exists
            ? q.correctAnswers.filter((c) => c !== optionValue)
            : [...q.correctAnswers, optionValue],
        };
      })
    );
  }

  function updateAcceptedAnswer(qId: string, ansIdx: number, val: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const next = [...q.correctAnswers];
        next[ansIdx] = val;
        return { ...q, correctAnswers: next };
      })
    );
  }

  function addAcceptedAnswer(qId: string) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, correctAnswers: [...q.correctAnswers, ""] }
          : q
      )
    );
  }

  function removeAcceptedAnswer(qId: string, ansIdx: number) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId || q.correctAnswers.length <= 1) return q;
        return {
          ...q,
          correctAnswers: q.correctAnswers.filter((_, idx) => idx !== ansIdx),
        };
      })
    );
  }

  function addManualQuestion() {
    const newQ: QuestionItem = {
      id: `manual_${Date.now()}`,
      type: "QCM_UNIQUE",
      prompt: "Nouvelle question...",
      options: ["Choix A", "Choix B", "Choix C", "Choix D"],
      correctAnswers: ["Choix A"],
      precisionLevel: defaultPrecision,
      explanation: "Explication pédagogique...",
      points: 2,
    };
    setQuestions((prev) => [...prev, newQ]);
  }

  async function handlePublishOrSave() {
    if (!title.trim() || !subject.trim()) {
      setErrorMsg("Le titre et la matière sont obligatoires.");
      return;
    }
    if (questions.length === 0) {
      setErrorMsg(
        "Générez ou ajoutez au moins une question avant d'enregistrer."
      );
      return;
    }

    const cleanedQuestions = questions.map((q) => {
      if (q.type === "REPONSE_COURTE" || q.type === "TEXTE_A_TROUS") {
        const filtered = q.correctAnswers
          .map((a) => String(a || "").trim())
          .filter(Boolean);
        return {
          ...q,
          correctAnswers: filtered.length > 0 ? filtered : [""],
          precisionLevel: q.precisionLevel || defaultPrecision,
        };
      }
      return q;
    });

    setPublishing(true);
    setErrorMsg("");

    try {
      const isEditing = Boolean(editingSessionId);
      const res = await fetch("/api/assessments", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEditing ? { id: editingSessionId } : { mode }),
          title,
          subject,
          language,
          difficulty,
          exerciseType,
          instructions,
          sourceContent,
          targetType,
          targetIds: selectedTargets,
          gradingMode,
          coefficient: isExam ? coefficient : 1,
          timerMode,
          timerValue: timerMode === "NONE" ? 0 : Number(timerValue) || 0,
          resultRelease,
          questions: cleanedQuestions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'enregistrement");
        setPublishing(false);
        return;
      }

      if (isEditing && data.assessment) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === editingSessionId
              ? {
                  ...data.assessment,
                  submissions_count: s.submissions_count || 0,
                }
              : s
          )
        );
      } else if (data.assessment) {
        setSessions((prev) => [
          { ...data.assessment, submissions_count: 0 },
          ...prev,
        ]);
      }

      resetStudio();
      setStudioOpen(false);
      router.refresh();
    } catch {
      setErrorMsg("Erreur réseau lors de l'enregistrement.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleReleaseResults(id: string) {
    const res = await fetch("/api/assessments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, resultRelease: "IMMEDIATE" }),
    });

    if (res.ok) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, result_release: "IMMEDIATE" } : s
        )
      );
    }
  }

  async function handleDeleteSession(id: string) {
    const res = await fetch(`/api/assessments?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== id));
    }
  }

  // =========================================================================
  // VUE 1 : LISTE DES SESSIONS
  // =========================================================================
  if (!studioOpen) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
              {isExam ? "Sessions d'examen" : "Sessions d'entraînement"}
            </h1>
            <p className="text-sm text-[#5C7469] mt-1">
              {isExam
                ? "Évaluations officielles à tentative unique, figures/schémas intégrés et synchronisation avec le bulletin."
                : "Créez des exercices interactifs avec schémas mathématiques, photos, réponses multiples et précision réglable."}
            </p>
          </div>

          <button
            onClick={() => {
              resetStudio();
              setStudioOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold shadow-lg shadow-[#143628]/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4"/>
            <span>{isExam ? "Nouvel examen" : "Nouvelle session"}</span>
          </button>
        </div>

        {isExam && (
          <div className="p-4 rounded-2xl bg-[#E6F2EC] border border-[#C6E0D3] flex flex-wrap items-center gap-4 text-xs text-[#143628]">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F]"/>
              <span>Mode Examen sécurisé :</span>
            </div>
            <span>• Tentative unique par élève</span>
            <span>• Sauvegarde automatique en cas de coupure internet</span>
            <span>• Inscription automatique dans « Mes notes »</span>
          </div>
        )}

        {sessions.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto mb-4">
              {isExam ? (
                <ShieldCheck className="w-7 h-7"/>
              ) : (
                <GraduationCap className="w-7 h-7"/>
              )}
            </div>
            <h2 className="text-lg font-bold text-[#143628]">
              {isExam
                ? "Aucune session d'examen programmée"
                : "Aucune session d'entraînement créée"}
            </h2>
            <p className="text-sm text-[#5C7469] max-w-md mx-auto mt-1 mb-6">
              {isExam
                ? "Créez votre premier examen noté avec figures géométriques ou photos."
                : "Cliquez sur « Nouvelle session » pour générer des exercices avec ou sans schémas et photos."}
            </p>
            <button
              onClick={() => {
                resetStudio();
                setStudioOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] text-white text-sm font-semibold hover:bg-[#1E4D3B] transition cursor-pointer"
            >
              <Plus className="w-4 h-4"/>
              <span>Lancer le studio</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {sessions.map((item) => {
              const imgCount = (item.questions || []).filter((q) =>
                Boolean(q.imageUrl)
              ).length;
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
                        {item.subject}
                      </span>
                      <span className="text-xs font-medium text-[#6B8277]">
                        {isExam
                          ? `Coeff. ${item.coefficient || 1}`
                          : item.difficulty}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#143628] line-clamp-1">
                      {item.title}
                    </h3>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#4A6358]">
                      <span className="px-2.5 py-1 rounded-md bg-[#F7F4EB]">
                        {item.questions?.length || 0} questions
                      </span>
                      {imgCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#E6F2EC] text-[#143628] font-semibold">
                          <ImageIcon className="w-3 h-3"/>
                          {imgCount} visuel(s)
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-md bg-[#F7F4EB]">
                        Barème :{" "}
                        {item.grading_mode === "PER_QUESTION"
                          ? "Par question"
                          : `/${item.grading_mode}`}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-[#F7F4EB]">
                        {item.timer_mode === "NONE"
                          ? "Sans chrono"
                          : item.timer_mode === "GLOBAL"
                          ? `${item.timer_value} min`
                          : `${item.timer_value}s / quest.`}
                      </span>
                      {isExam && (
                        <Link className="px-2.5 py-1 rounded-md bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] font-semibold underline underline-offset-2 transition" href={`/admin/examens/${item.id}/copies`}>
                          {item.submissions_count || 0} copie(s) • Corriger
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#EFECE2] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[#6B8277]">
                      {item.target_ids?.length || 0}{" "}
                      {item.target_type === "CLASSES" ? "classe(s)" : "élève(s)"}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isExam && item.result_release === "DEFERRED" && (
                        <button
                          onClick={() => handleReleaseResults(item.id)}
                          title="Publier les notes et corrigés aux élèves"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold transition cursor-pointer"
                        >
                          <Unlock className="w-3.5 h-3.5"/>
                          <span>Publier notes</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => startEditSession(item)}
                        title="Modifier le temps, les paramètres, les questions et les images"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F4EB] hover:bg-[#E5DFD0] text-[#143628] text-xs font-semibold transition cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5"/>
                        <span>Modifier</span>
                      </button>

                      <Link className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-semibold transition" href={`/admin/entrainements/preview/${item.id}`}>
                        <Eye className="w-3.5 h-3.5"/>
                        <span>Tester</span>
                      </Link>

                      <button
                        onClick={() => handleDeleteSession(item.id)}
                        title="Supprimer"
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4"/>
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VUE 2 : STUDIO DE CRÉATION & ÉDITION
  // =========================================================================
  const isEditing = Boolean(editingSessionId);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-[#E5DFD0] shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              resetStudio();
              setStudioOpen(false);
            }}
            className="p-2 rounded-xl bg-[#F7F4EB] hover:bg-[#E5DFD0] text-[#143628] transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5"/>
          </button>
          <div>
            <h1 className="text-xl font-bold text-[#143628]">
              {isEditing
                ? isExam
                  ? "Modifier l'examen"
                  : "Modifier la session d'entraînement"
                : isExam
                ? "Studio de création — Examen officiel"
                : "Studio de création — Entraînement"}
            </h1>
            <p className="text-xs text-[#5C7469]">
              Choisissez le nombre de questions illustrées (figures géométriques, graphiques ou photos) et éditez chaque visuel librement.
            </p>
          </div>
        </div>

        {questions.length > 0 && (
          <button
            onClick={handlePublishOrSave}
            disabled={publishing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold shadow-md transition cursor-pointer disabled:opacity-50"
          >
            {isEditing ? (
              <Save className="w-4 h-4"/>
            ) : (
              <Send className="w-4 h-4"/>
            )}
            <span>
              {publishing
                ? isEditing
                  ? "Enregistrement..."
                  : "Publication..."
                : isEditing
                ? "Enregistrer les modifications"
                : isExam
                ? "Publier l'examen"
                : "Publier la session"}
            </span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0"/>
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLONNE GAUCHE */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5DFD0] p-6 space-y-5 shadow-xs">
            <h2 className="text-base font-bold text-[#143628] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#2D6A4F]"/>
              1. Paramètres pédagogiques & Format
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  {isExam ? "Titre de l'examen" : "Titre de la session"}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isExam
                      ? "ex: Contrôle Bilan — Géométrie & Triangles"
                      : "ex: Révisions — Théorème de Pythagore"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Matière *
                </label>
                <SubjectSelect value={subject} onChange={setSubject} required />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Langue
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Niveau de difficulté
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                >
                  {DIFFICULTIES.map((diff) => (
                    <option key={diff} value={diff}>
                      {diff}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                  Type d&apos;exercice
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#5C7469] font-medium">
                    Nb questions :
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={questionCount}
                    onChange={(e) => {
                      const nextCount = Math.max(
                        1,
                        Math.min(25, Number(e.target.value) || 1)
                      );
                      setQuestionCount(nextCount);
                      if (imageQuestionCount > nextCount) {
                        setImageQuestionCount(nextCount);
                      }
                    }}
                    className="w-16 px-2 py-1 rounded-lg bg-[#FAF9F5] border border-[#DFD8C8] text-center font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EXERCISE_TYPES.map((t) => {
                  const selected = exerciseType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setExerciseType(t.id)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border text-left transition cursor-pointer ${
                        selected
                          ? "bg-[#143628] text-white border-[#143628]"
                          : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:bg-[#F1ECE0]"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* BLOC : QUESTIONS AVEC IMAGE / SCHÉMA */}
            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center shrink-0">
                    <ImageIcon className="w-4 h-4"/>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                      Questions avec image ou schéma
                    </p>
                    <p className="text-[11px] text-[#5C7469]">
                      Figures géométriques, courbes, graphiques ou photos générés automatiquement par l&apos;IA.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !includeImages;
                    setIncludeImages(next);
                    if (next && imageQuestionCount < 1) {
                      setImageQuestionCount(Math.min(2, questionCount));
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    includeImages
                      ? "bg-[#143628] text-white border-[#143628]"
                      : "bg-white text-[#143628] border-[#DFD8C8] hover:border-[#2D6A4F]"
                  }`}
                >
                  {includeImages ? "Activé" : "Désactivé"}
                </button>
              </div>

              {includeImages && (
                <div className="pt-2 border-t border-[#E5DFD0] grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#143628] mb-1">
                      Combien de questions avec image ? (sur {questionCount})
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={questionCount}
                        value={imageQuestionCount}
                        onChange={(e) =>
                          setImageQuestionCount(
                            Math.max(
                              1,
                              Math.min(
                                questionCount,
                                Number(e.target.value) || 1
                              )
                            )
                          )
                        }
                        className="w-20 px-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-sm font-bold text-center text-[#143628]"
                      />
                      <span className="text-xs text-[#5C7469]">
                        question(s) illustrée(s)
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#143628] mb-1">
                      Type de visuel privilégié
                    </label>
                    <select
                      value={imageStyle}
                      onChange={(e) =>
                        setImageStyle(e.target.value as VisualStylePreference)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                    >
                      {VISUAL_STYLE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* DEGRÉ DE PRÉCISION GLOBAL POUR LES RÉPONSES ÉCRITES */}
            <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143628]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                  <span>Degré de précision des réponses écrites</span>
                </label>
                <span className="text-[11px] font-semibold text-[#2D6A4F]">
                  Appliqué à toutes les questions écrites
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PRECISION_OPTIONS.map((opt) => {
                  const active = defaultPrecision === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyGlobalPrecision(opt.id)}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        active
                          ? "bg-[#143628] text-white border-[#143628]"
                          : "bg-white text-[#143628] border-[#DFD8C8] hover:border-[#2D6A4F]"
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-[#5C7469]">
                {
                  PRECISION_OPTIONS.find((o) => o.id === defaultPrecision)
                    ?.description
                }
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5DFD0] p-6 space-y-5 shadow-xs">
            <h2 className="text-base font-bold text-[#143628] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#2D6A4F]"/>
              2. Instructions & Ancrage exclusif sur le cours
            </h2>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Consignes & Objectifs pédagogiques
              </label>
              <textarea
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Décrivez les notions précises à évaluer, les figures à tracer ou les pièges à éviter..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Contenu du cours (optionnel — collez votre texte ici)
              </label>
              <textarea
                rows={5}
                value={sourceContent}
                onChange={(e) => setSourceContent(e.target.value)}
                placeholder="Collez ici le texte ou le résumé de votre cours. L'outil générera les questions exclusivement à partir de ce contenu..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>
          </div>
        </div>

        {/* COLONNE DROITE */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E5DFD0] p-6 space-y-5 shadow-xs">
            <h2 className="text-base font-bold text-[#143628]">
              3. Ciblage & Règles {isExam ? "de l'examen" : "de la session"}
            </h2>

            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628]">
                Destinataires
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTargetType("CLASSES");
                    setSelectedTargets([]);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    targetType === "CLASSES"
                      ? "bg-[#143628] text-white border-[#143628]"
                      : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                  }`}
                >
                  <Users className="w-3.5 h-3.5"/>
                  <span>Par classe(s)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTargetType("STUDENTS");
                    setSelectedTargets([]);
                  }}
                  className={`flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    targetType === "STUDENTS"
                      ? "bg-[#143628] text-white border-[#143628]"
                      : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5"/>
                  <span>Élève(s) précis</span>
                </button>
              </div>

              <div className="max-h-36 overflow-y-auto p-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] space-y-1.5">
                {targetType === "CLASSES" ? (
                  classes.length === 0 ? (
                    <p className="text-xs text-[#6B8277] text-center py-2">
                      Aucune classe disponible. Créez-en dans « Classes & Élèves ».
                    </p>
                  ) : (
                    classes.map((c) => (
                      <label
                        key={c.id}
                        className="flex items-center gap-2.5 text-xs font-medium text-[#143628] cursor-pointer p-1 hover:bg-white rounded-lg"
                      >
                        <input
                          type="checkbox"
                          checked={selectedTargets.includes(c.id)}
                          onChange={() => toggleTarget(c.id)}
                          className="accent-[#143628]"
                        />
                        <span>{c.name}</span>
                      </label>
                    ))
                  )
                ) : students.length === 0 ? (
                  <p className="text-xs text-[#6B8277] text-center py-2">
                    Aucun élève inscrit pour le moment.
                  </p>
                ) : (
                  students.map((st) => (
                    <label
                      key={st.id}
                      className="flex items-center gap-2.5 text-xs font-medium text-[#143628] cursor-pointer p-1 hover:bg-white rounded-lg"
                    >
                      <input
                        type="checkbox"
                        checked={selectedTargets.includes(st.id)}
                        onChange={() => toggleTarget(st.id)}
                        className="accent-[#143628]"
                      />
                      <span>{st.full_name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  <Award className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                  Barème
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: "10", label: "/10" },
                    { id: "20", label: "/20" },
                    { id: "100", label: "/100" },
                    { id: "PER_QUESTION", label: "Par quest." },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setGradingMode(b.id)}
                      className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                        gradingMode === b.id
                          ? "bg-[#143628] text-white border-[#143628]"
                          : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {isExam && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8]">
                  <span className="text-xs font-bold text-[#143628]">
                    Coefficient dans « Mes notes » :
                  </span>
                  <input
                    type="number"
                    min={0.5}
                    max={10}
                    step={0.5}
                    value={coefficient}
                    onChange={(e) => setCoefficient(Number(e.target.value))}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD8C8] text-center text-sm font-bold text-[#143628]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143628]">
                <Clock className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                Chronomètre / Durée
              </label>
              <select
                value={timerMode}
                onChange={(e) =>
                  setTimerMode(
                    e.target.value as "NONE" | "GLOBAL" | "PER_QUESTION"
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold"
              >
                <option value="NONE">Pas de limite de temps</option>
                <option value="GLOBAL">
                  Temps global pour la session (minutes)
                </option>
                <option value="PER_QUESTION">
                  Temps par question (secondes)
                </option>
              </select>

              {timerMode !== "NONE" && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={timerValue}
                    onChange={(e) => setTimerValue(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold"
                  />
                  <span className="text-xs text-[#5C7469]">
                    {timerMode === "GLOBAL"
                      ? "minutes au total"
                      : "secondes par question"}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                <Eye className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                Affichage des résultats
              </label>
              <div
                className={`grid gap-2 ${
                  isExam ? "grid-cols-2" : "grid-cols-1"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setResultRelease("IMMEDIATE")}
                  className={`p-2.5 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
                    resultRelease === "IMMEDIATE"
                      ? "bg-[#143628] text-white border-[#143628]"
                      : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                  }`}
                >
                  Immédiat + Explications
                </button>

                {isExam && (
                  <button
                    type="button"
                    onClick={() => setResultRelease("DEFERRED")}
                    className={`p-2.5 rounded-xl text-xs font-semibold border text-left cursor-pointer ${
                      resultRelease === "DEFERRED"
                        ? "bg-[#143628] text-white border-[#143628]"
                        : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                    }`}
                  >
                    Différé (après validation prof)
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleGenerateAll}
                disabled={generating}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#143628] to-[#2D6A4F] hover:opacity-95 text-white font-bold text-sm shadow-lg shadow-[#143628]/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin"/>
                    <span>Génération en cours...</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="w-4 h-4"/>
                    <span>
                      {isEditing
                        ? "Régénérer toutes les questions"
                        : isExam
                        ? "Générer l'examen"
                        : "Générer la session"}
                    </span>
                  </>
                )}
              </button>

              {questions.length === 0 && (
                <button
                  type="button"
                  onClick={addManualQuestion}
                  className="w-full py-2.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] border border-[#DFD8C8] text-[#143628] font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5"/>
                  <span>Ajouter une question manuellement</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ÉDITEUR INTERACTIF DES QUESTIONS, VISUELS & CHOIX */}
      <AnimatePresence>
        {questions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl border border-[#DFD8C8] p-6 sm:p-8 shadow-sm space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFECE2] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#143628]">
                  Édition des questions & visuels ({questions.length} questions)
                </h2>
                <p className="text-xs text-[#5C7469]">
                  Ajoutez, régénérez ou importez une figure/photo sur n&apos;importe quelle question, et modifiez les réponses attendues.
                </p>
              </div>

              <button
                type="button"
                onClick={addManualQuestion}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F7F4EB] hover:bg-[#E5DFD0] text-[#143628] text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-4 h-4"/>
                <span>Ajouter une question</span>
              </button>
            </div>

            <div className="space-y-5">
              {questions.map((q, index) => {
                const isRegenerating = regeneratingId === q.id;
                const isVisualLoading = visualLoadingId === q.id;
                const isMultipleChoice =
                  q.type === "QCM_UNIQUE" || q.type === "QCM_MULTIPLE";
                const isWrittenQuestion =
                  q.type === "REPONSE_COURTE" || q.type === "TEXTE_A_TROUS";
                const currentPrecision: PrecisionLevel =
                  q.precisionLevel || defaultPrecision;

                return (
                  <div
                    key={q.id}
                    className="p-5 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-[#143628] text-white text-xs font-bold flex items-center justify-center">
                          {index + 1}
                        </span>
                        <select
                          value={q.type}
                          onChange={(e) =>
                            changeQuestionType(
                              q.id,
                              e.target.value as QuestionItem["type"]
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold border border-[#C6E0D3] focus:outline-none cursor-pointer"
                        >
                          {QUESTION_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        {isWrittenQuestion && (
                          <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-[#DFD8C8]">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                            <span className="text-[11px] font-semibold text-[#5C7469]">
                              Précision :
                            </span>
                            <select
                              value={currentPrecision}
                              onChange={(e) =>
                                updateQuestion(q.id, {
                                  precisionLevel: e.target
                                    .value as PrecisionLevel,
                                })
                              }
                              className="text-xs font-bold text-[#143628] bg-transparent focus:outline-none cursor-pointer"
                            >
                              {PRECISION_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 text-xs bg-white px-2.5 py-1 rounded-lg border border-[#DFD8C8]">
                          <span className="text-[#5C7469]">Points :</span>
                          <input
                            type="number"
                            min={0.5}
                            step={0.5}
                            value={q.points}
                            onChange={(e) =>
                              updateQuestion(q.id, {
                                points: Number(e.target.value),
                              })
                            }
                            className="w-12 font-bold text-center text-[#143628] focus:outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={isRegenerating}
                          onClick={() =>
                            handleRegenerateSingle(q.id, Boolean(q.imageUrl))
                          }
                          title="Régénérer uniquement cette question"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E6F2EC] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? "animate-spin" : ""}`} />
                          <span>Régénérer</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.filter((item) => item.id !== q.id)
                            )
                          }
                          title="Supprimer cette question"
                          className="p-1.5 rounded-lg bg-white hover:bg-red-50 border border-[#DFD8C8] text-red-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5"/>
                        </button>
                      </div>
                    </div>

                    {/* GESTION DU VISUEL / SCHÉMA / PHOTO DE LA QUESTION */}
                    {q.imageUrl ? (
                      <div className="p-3.5 rounded-2xl bg-white border border-[#DFD8C8] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#143628]">
                            <ImageIcon className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                            <span>Visuel / Figure associée</span>
                          </span>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isVisualLoading}
                              onClick={() => handleGenerateVisualForQuestion(q)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-[11px] font-bold transition cursor-pointer"
                            >
                              <Sparkles className={`w-3 h-3 ${isVisualLoading ? "animate-spin" : ""}`} />
                              <span>
                                {isVisualLoading
                                  ? "Création..."
                                  : "Régénérer le visuel"}
                              </span>
                            </button>

                            <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF9F5] hover:bg-[#EFECE2] border border-[#DFD8C8] text-[#143628] text-[11px] font-bold transition cursor-pointer">
                              <Upload className="w-3 h-3"/>
                              <span>Importer</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleUploadImageForQuestion(
                                    q.id,
                                    e.target.files?.[0]
                                  )
                                }
                              />
                            </label>

                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, {
                                  imageUrl: undefined,
                                  imageCaption: "",
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold transition cursor-pointer"
                            >
                              <X className="w-3 h-3"/>
                              <span>Retirer</span>
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#FAF9F5] border border-[#EFECE2] p-3 flex justify-center">
                          <img
                            src={q.imageUrl}
                            alt={q.imageCaption || `Illustration question ${index + 1}`}
                            className="max-h-60 w-auto object-contain rounded-lg"
                          />
                        </div>

                        <input
                          type="text"
                          value={q.imageCaption || ""}
                          onChange={(e) =>
                            updateQuestion(q.id, {
                              imageCaption: e.target.value,
                            })
                          }
                          placeholder="Légende optionnelle sous l'image (ex: Triangle ABC rectangle en A)..."
                          className="w-full px-3 py-1.5 rounded-lg bg-[#FAF9F5] border border-[#DFD8C8] text-xs text-[#4A6358]"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isVisualLoading}
                          onClick={() => handleGenerateVisualForQuestion(q)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#E6F2EC] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
                        >
                          <Sparkles className={`w-3.5 h-3.5 text-[#2D6A4F] ${isVisualLoading ? "animate-spin" : ""}`} />
                          <span>
                            {isVisualLoading
                              ? "Génération du visuel..."
                              : "Générer un schéma / photo IA"}
                          </span>
                        </button>

                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFECE2] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer">
                          <Upload className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                          <span>Importer une image</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleUploadImageForQuestion(
                                q.id,
                                e.target.files?.[0]
                              )
                            }
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setUrlInputOpenId(
                              urlInputOpenId === q.id ? null : q.id
                            );
                            setTempImageUrl("");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFECE2] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#2D6A4F]"/>
                          <span>Coller un lien</span>
                        </button>

                        {urlInputOpenId === q.id && (
                          <div className="w-full flex items-center gap-2 pt-1">
                            <input
                              type="url"
                              value={tempImageUrl}
                              onChange={(e) => setTempImageUrl(e.target.value)}
                              placeholder="[https://exemple.com/figure.png](https://exemple.com/figure.png)"
                              className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#DFD8C8] text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (tempImageUrl.trim()) {
                                  updateQuestion(q.id, {
                                    imageUrl: tempImageUrl.trim(),
                                  });
                                }
                                setUrlInputOpenId(null);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-[#143628] text-white text-xs font-bold cursor-pointer"
                            >
                              Valider
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
                        Énoncé de la question
                      </label>
                      <input
                        type="text"
                        value={q.prompt}
                        onChange={(e) =>
                          updateQuestion(q.id, { prompt: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm font-medium text-[#143628]"
                      />
                    </div>

                    {(isMultipleChoice || q.type === "VRAI_FAUX") && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                            Choix (cliquez sur la coche verte pour définir la bonne réponse)
                          </label>
                          {isMultipleChoice && (
                            <button
                              type="button"
                              onClick={() => addOption(q.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#E6F2EC] border border-[#DFD8C8] text-[11px] font-bold text-[#143628] transition cursor-pointer"
                            >
                              <Plus className="w-3 h-3"/>
                              <span>Ajouter un choix</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = q.correctAnswers.includes(opt);
                            return (
                              <div
                                key={optIdx}
                                className={`flex items-center gap-2 p-2 rounded-xl border transition ${
                                  isCorrect
                                    ? "bg-[#E6F2EC] border-[#2D6A4F]"
                                    : "bg-white border-[#DFD8C8]"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleCorrectOption(q.id, opt)}
                                  title="Marquer comme bonne réponse"
                                  className={`p-1 rounded-lg cursor-pointer ${
                                    isCorrect
                                      ? "text-[#143628]"
                                      : "text-[#9AA8A1] hover:text-[#143628]"
                                  }`}
                                >
                                  <CheckCircle2 className="w-4 h-4"/>
                                </button>
                                <input
                                  type="text"
                                  value={opt}
                                  disabled={q.type === "VRAI_FAUX"}
                                  onChange={(e) =>
                                    updateOption(q.id, optIdx, e.target.value)
                                  }
                                  className="flex-1 bg-transparent text-xs font-medium text-[#143628] focus:outline-none"
                                />
                                {isMultipleChoice && q.options.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => removeOption(q.id, optIdx)}
                                    title="Supprimer ce choix"
                                    className="p-1 rounded-lg text-[#9AA8A1] hover:text-red-600 transition cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5"/>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {isWrittenQuestion && (
                      <div className="space-y-2.5 p-3.5 rounded-xl bg-white border border-[#DFD8C8]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#143628]">
                              Réponse(s) acceptée(s) ({q.correctAnswers.length})
                            </label>
                            <p className="text-[11px] text-[#6B8277]">
                              Si l&apos;élève saisit l&apos;une de ces réponses (ou une variante selon le degré de précision choisi), sa réponse est validée.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => addAcceptedAnswer(q.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5"/>
                            <span>Ajouter une réponse acceptée</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          {q.correctAnswers.map((ans, ansIdx) => (
                            <div
                              key={ansIdx}
                              className="flex items-center gap-2"
                            >
                              <span className="text-[11px] font-bold text-[#2D6A4F] px-2 py-1 rounded-md bg-[#E6F2EC] shrink-0">
                                #{ansIdx + 1}
                              </span>
                              <input
                                type="text"
                                value={ans}
                                onChange={(e) =>
                                  updateAcceptedAnswer(
                                    q.id,
                                    ansIdx,
                                    e.target.value
                                  )
                                }
                                placeholder={
                                  ansIdx === 0
                                    ? "Réponse principale attendue..."
                                    : "Autre formulation ou synonyme accepté..."
                                }
                                className="flex-1 px-3.5 py-2 rounded-xl bg-[#E6F2EC]/60 border border-[#2D6A4F]/50 text-sm font-semibold text-[#143628] focus:outline-none focus:border-[#143628]"
                              />
                              {q.correctAnswers.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeAcceptedAnswer(q.id, ansIdx)
                                  }
                                  title="Retirer cette variante"
                                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer"
                                >
                                  <X className="w-4 h-4"/>
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
                        Explication pédagogique (affichée à l&apos;élève)
                      </label>
                      <input
                        type="text"
                        value={q.explanation}
                        onChange={(e) =>
                          updateQuestion(q.id, { explanation: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs text-[#4A6358]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={handlePublishOrSave}
                disabled={publishing}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white font-bold text-sm shadow-lg shadow-[#143628]/20 transition cursor-pointer disabled:opacity-50"
              >
                {isEditing ? (
                  <Save className="w-4 h-4"/>
                ) : (
                  <Send className="w-4 h-4"/>
                )}
                <span>
                  {publishing
                    ? isEditing
                      ? "Enregistrement en cours..."
                      : "Publication en cours..."
                    : isEditing
                    ? "Enregistrer les modifications"
                    : isExam
                    ? "Valider et publier l'examen"
                    : "Valider et publier aux destinataires"}
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

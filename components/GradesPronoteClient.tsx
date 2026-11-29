"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Calculator,
  CheckCircle2,
  Trash2,
  Search,
  Award,
  Calendar,
  BookOpen,
  X,
  AlertCircle,
  ShieldCheck,
  PenTool,
  GraduationCap,
  Pencil,
  Save,
  Users,
  Sparkles,
  Loader2,
} from "lucide-react";

import SubjectSelect from "@/components/SubjectSelect";
import AiRemarkInput from "@/components/AiRemarkInput";

export interface GradeRecord {
  id: string;
  student_id: string;
  class_id: string | null;
  assessment_id?: string | null;
  subject: string;
  title: string;
  score: number;
  max_score: number;
  coefficient: number;
  type: string;
  trimester?: string | null;
  period_month?: string | null;
  comment?: string | null;
  created_at: string;
}

export interface PublishedAverageRecord {
  id: string;
  student_id: string;
  class_id: string | null;
  period_type: "MONTHLY" | "TRIMESTER" | string;
  period_key: string;
  period_label: string;
  average_20: number;
  appreciation?: string | null;
  published_at: string;
}

interface GradesPronoteClientProps {
  initialGrades: GradeRecord[];
  initialPublishedAverages: PublishedAverageRecord[];
  classes: { id: string; name: string; level: string }[];
  students: { id: string; full_name: string; class_id: string | null }[];
}

interface EvaluationGroup {
  key: string;
  classId: string;
  subject: string;
  title: string;
  type: string;
  maxScore: number;
  coefficient: number;
  trimester: string;
  periodMonth: string;
  grades: GradeRecord[];
}

const TRIMESTERS = [
  { id: "T1", label: "Trimestre 1 (Sept – Déc)" },
  { id: "T2", label: "Trimestre 2 (Jan – Mars)" },
  { id: "T3", label: "Trimestre 3 (Avr – Juin)" },
];

const MONTHS_OPTIONS = [
  { key: "2026-09", label: "Septembre 2026", trimester: "T1" },
  { key: "2026-10", label: "Octobre 2026", trimester: "T1" },
  { key: "2026-11", label: "Novembre 2026", trimester: "T1" },
  { key: "2026-12", label: "Décembre 2026", trimester: "T1" },
  { key: "2027-01", label: "Janvier 2027", trimester: "T2" },
  { key: "2027-02", label: "Février 2027", trimester: "T2" },
  { key: "2027-03", label: "Mars 2027", trimester: "T2" },
  { key: "2027-04", label: "Avril 2027", trimester: "T3" },
  { key: "2027-05", label: "Mai 2027", trimester: "T3" },
  { key: "2027-06", label: "Juin 2027", trimester: "T3" },
];

const GRADE_TYPES = [
  { id: "DEVOIR_TABLE", label: "Devoir sur table" },
  { id: "INTERRO", label: "Interrogation écrite" },
  { id: "ORAL", label: "Évaluation orale" },
  { id: "TP", label: "Travaux pratiques / Projet" },
];

function inferMonth(g: GradeRecord): string {
  if (g.period_month) return g.period_month;
  return (g.created_at || new Date().toISOString()).slice(0, 7);
}

function inferTrimester(g: GradeRecord): string {
  if (g.trimester) return g.trimester;
  const mStr = inferMonth(g).split("-")[1];
  const m = Number(mStr);
  if (m >= 9 && m <= 12) return "T1";
  if (m >= 1 && m <= 3) return "T2";
  return "T3";
}

function buildEvaluationKey(g: GradeRecord): string {
  return `${g.class_id || ""}||${g.subject.trim()}||${g.title.trim()}||${g.type}||${inferTrimester(g)}||${inferMonth(g)}`;
}

function computeWeightedAverage20(gradesList: GradeRecord[]): number | null {
  if (gradesList.length === 0) return null;
  let weightedSum = 0;
  let totalCoeff = 0;

  for (const g of gradesList) {
    const max = Number(g.max_score) > 0 ? Number(g.max_score) : 20;
    const coeff = Number(g.coefficient) > 0 ? Number(g.coefficient) : 1;
    const norm20 = (Number(g.score) / max) * 20;
    weightedSum += norm20 * coeff;
    totalCoeff += coeff;
  }

  if (totalCoeff === 0) return null;
  return Math.round((weightedSum / totalCoeff) * 100) / 100;
}

function scoreColorClass(avg20: number | null) {
  if (avg20 === null) return "bg-[#F7F4EB] text-[#6B8277]";
  if (avg20 >= 14) return "bg-emerald-50 text-emerald-800 border border-emerald-200";
  if (avg20 >= 10) return "bg-amber-50 text-amber-800 border border-amber-200";
  return "bg-red-50 text-red-700 border border-red-200";
}

export default function GradesPronoteClient({
  initialGrades,
  initialPublishedAverages,
  classes,
  students,
}: GradesPronoteClientProps) {
  const [grades, setGrades] = useState<GradeRecord[]>(initialGrades);
  const [publishedAverages, setPublishedAverages] = useState<
    PublishedAverageRecord[]
  >(initialPublishedAverages);

  // Filtres actifs Pronote
  const [selectedClassId, setSelectedClassId] = useState<string>(
    classes[0]?.id || "ALL"
  );
  const [selectedTrimester, setSelectedTrimester] = useState<string>("T1");
  const [selectedMonth, setSelectedMonth] = useState<string>("2026-11");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"BULLETIN" | "HISTORY">(
    "BULLETIN"
  );

  // Panneau de saisie / édition par lot façon Pronote
  const [entryOpen, setEntryOpen] = useState(false);
  const [editingGroupKey, setEditingGroupKey] = useState<string | null>(null);
  const [entryClassId, setEntryClassId] = useState<string>(
    classes[0]?.id || ""
  );
  const [entrySubject, setEntrySubject] = useState("");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryType, setEntryType] = useState("DEVOIR_TABLE");
  const [entryMaxScore, setEntryMaxScore] = useState(20);
  const [entryBringTo20, setEntryBringTo20] = useState(false);
  const [entryCoeff, setEntryCoeff] = useState(1);
  const [entryTrimester, setEntryTrimester] = useState("T1");
  const [entryMonth, setEntryMonth] = useState("2026-11");
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [draftComments, setDraftComments] = useState<Record<string, string>>(
    {}
  );
  const [existingGradeIds, setExistingGradeIds] = useState<
    Record<string, string>
  >({});
  const [savingGrades, setSavingGrades] = useState(false);

  // Modale d'édition rapide d'une note individuelle
  const [editingSingleGrade, setEditingSingleGrade] =
    useState<GradeRecord | null>(null);
  const [singleScore, setSingleScore] = useState("");
  const [singleMaxScore, setSingleMaxScore] = useState(20);
  const [singleCoeff, setSingleCoeff] = useState(1);
  const [singleTitle, setSingleTitle] = useState("");
  const [singleSubject, setSingleSubject] = useState("");
  const [singleComment, setSingleComment] = useState("");
  const [savingSingleGrade, setSavingSingleGrade] = useState(false);

  // Modale de délibération (Calculer & Finaliser)
  const [deliberationModal, setDeliberationModal] = useState<
    "MONTHLY" | "TRIMESTER" | null
  >(null);
  const [appreciations, setAppreciations] = useState<Record<string, string>>(
    {}
  );
  const [batchRefiningBulletins, setBatchRefiningBulletins] = useState(false);
  const [publishingAvg, setPublishingAvg] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  // Regroupement des évaluations existantes pour pouvoir revenir compléter les cases vides
  const evaluationGroups = useMemo<EvaluationGroup[]>(() => {
    const map = new Map<string, EvaluationGroup>();
    for (const g of grades) {
      const key = buildEvaluationKey(g);
      const existing = map.get(key);
      if (existing) {
        existing.grades.push(g);
      } else {
        map.set(key, {
          key,
          classId: g.class_id || "",
          subject: g.subject,
          title: g.title,
          type: g.type,
          maxScore: Number(g.max_score) || 20,
          coefficient: Number(g.coefficient) || 1,
          trimester: inferTrimester(g),
          periodMonth: inferMonth(g),
          grades: [g],
        });
      }
    }
    return Array.from(map.values());
  }, [grades]);

  // Élèves filtrés pour le tableau principal
  const displayedStudents = useMemo(() => {
    return students.filter((st) => {
      const matchesClass =
        selectedClassId === "ALL" || st.class_id === selectedClassId;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || st.full_name.toLowerCase().includes(q);
      return matchesClass && matchesSearch;
    });
  }, [students, selectedClassId, searchQuery]);

  // Élèves concernés par le formulaire de saisie
  const entryStudents = useMemo(() => {
    if (!entryClassId) return students;
    return students.filter((s) => s.class_id === entryClassId);
  }, [students, entryClassId]);

  const currentMonthObj =
    MONTHS_OPTIONS.find((m) => m.key === selectedMonth) || MONTHS_OPTIONS[2];
  const currentTrimesterObj =
    TRIMESTERS.find((t) => t.id === selectedTrimester) || TRIMESTERS[0];

  // Calcul des lignes du tableau Pronote
  const studentRows = useMemo(() => {
    return displayedStudents.map((st) => {
      const studentAllGrades = grades.filter((g) => g.student_id === st.id);

      const trimesterGrades = studentAllGrades.filter(
        (g) => inferTrimester(g) === selectedTrimester
      );
      const monthGrades = studentAllGrades.filter(
        (g) => inferMonth(g) === selectedMonth
      );

      const computedMonthly = computeWeightedAverage20(monthGrades);
      const computedTrimester = computeWeightedAverage20(trimesterGrades);

      const publishedMonthly = publishedAverages.find(
        (p) =>
          p.student_id === st.id &&
          p.period_type === "MONTHLY" &&
          p.period_key === selectedMonth
      );

      const publishedTrimester = publishedAverages.find(
        (p) =>
          p.student_id === st.id &&
          p.period_type === "TRIMESTER" &&
          p.period_key === selectedTrimester
      );

      return {
        student: st,
        trimesterGrades,
        monthGrades,
        computedMonthly,
        computedTrimester,
        publishedMonthly,
        publishedTrimester,
      };
    });
  }, [
    displayedStudents,
    grades,
    publishedAverages,
    selectedTrimester,
    selectedMonth,
  ]);

  // Moyenne générale de la classe (mensuelle & trimestrielle)
  const classSummary = useMemo(() => {
    const validM = studentRows
      .map((r) => r.computedMonthly)
      .filter((v): v is number => v !== null);
    const validT = studentRows
      .map((r) => r.computedTrimester)
      .filter((v): v is number => v !== null);

    const avgM =
      validM.length > 0
        ? Math.round((validM.reduce((a, b) => a + b, 0) / validM.length) * 100) /
          100
        : null;
    const avgT =
      validT.length > 0
        ? Math.round((validT.reduce((a, b) => a + b, 0) / validT.length) * 100) /
          100
        : null;

    return { avgM, avgT };
  }, [studentRows]);

  // =========================================================================
  // OUVRIR / CHARGER UNE ÉVALUATION (NOUVELLE OU EXISTANTE AVEC CASES VIDES)
  // =========================================================================
  function openNewEntryForm() {
    setErrorMsg("");
    setEditingGroupKey(null);
    setExistingGradeIds({});
    setDraftScores({});
    setDraftComments({});
    setEntryTitle("");
    setEntryMaxScore(20);
    setEntryBringTo20(false);
    setEntryCoeff(1);
    setEntryType("DEVOIR_TABLE");
    if (selectedClassId !== "ALL") {
      setEntryClassId(selectedClassId);
    }
    setEntryTrimester(selectedTrimester);
    setEntryMonth(selectedMonth);
    setEntryOpen(true);
  }

  function loadEvaluationGroupForEdit(group: EvaluationGroup) {
    setErrorMsg("");
    setEditingGroupKey(group.key);
    setEntryClassId(group.classId || "");
    setEntrySubject(group.subject);
    setEntryTitle(group.title);
    setEntryType(
      GRADE_TYPES.some((t) => t.id === group.type) ? group.type : "DEVOIR_TABLE"
    );
    setEntryMaxScore(group.maxScore);
    setEntryBringTo20(false);
    setEntryCoeff(group.coefficient);
    setEntryTrimester(group.trimester);
    setEntryMonth(group.periodMonth);

    const scoresMap: Record<string, string> = {};
    const commentsMap: Record<string, string> = {};
    const idsMap: Record<string, string> = {};

    for (const g of group.grades) {
      scoresMap[g.student_id] = String(g.score);
      commentsMap[g.student_id] = g.comment || "";
      idsMap[g.student_id] = g.id;
    }

    setDraftScores(scoresMap);
    setDraftComments(commentsMap);
    setExistingGradeIds(idsMap);
    setEditingSingleGrade(null);
    setEntryOpen(true);
  }

  function openSingleGradeEditor(g: GradeRecord) {
    setErrorMsg("");
    setEditingSingleGrade(g);
    setSingleScore(String(g.score));
    setSingleMaxScore(Number(g.max_score) || 20);
    setSingleCoeff(Number(g.coefficient) || 1);
    setSingleTitle(g.title);
    setSingleSubject(g.subject);
    setSingleComment(g.comment || "");
  }

  // =========================================================================
  // SAISIE & MISE À JOUR PAR LOT (AVEC POSSIBILITÉ DE LAISSER VIDE)
  // =========================================================================
  async function handleSaveManualGrades(e: React.FormEvent) {
    e.preventDefault();
    setSavingGrades(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const entries = entryStudents.map((st) => ({
        gradeId: existingGradeIds[st.id] || null,
        studentId: st.id,
        classId: st.class_id,
        score: draftScores[st.id] ?? "",
        comment: draftComments[st.id] || "",
      }));

      const res = await fetch("/api/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: entryClassId || null,
          subject: entrySubject,
          title: entryTitle,
          type: entryType,
          maxScore: entryMaxScore,
          bringTo20: entryBringTo20 && entryMaxScore !== 20,
          coefficient: entryCoeff,
          trimester: entryTrimester,
          periodMonth: entryMonth,
          entries,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'enregistrement des notes.");
      } else {
        const newlyInserted: GradeRecord[] = data.grades || [];
        const updatedList: GradeRecord[] = data.updatedGrades || [];
        const deletedIds: string[] = data.deletedIds || [];

        setGrades((prev) => {
          const updatedMap = new Map(updatedList.map((u) => [u.id, u]));
          const filtered = prev
            .filter((g) => !deletedIds.includes(g.id))
            .map((g) => updatedMap.get(g.id) || g);
          return [...newlyInserted, ...filtered];
        });

        const emptyCount = entryStudents.filter((st) => {
          const val = draftScores[st.id];
          return val === undefined || val === "" || Number.isNaN(Number(val));
        }).length;

        setDraftScores({});
        setDraftComments({});
        setExistingGradeIds({});
        setEditingGroupKey(null);
        setEntryTitle("");
        setEntryOpen(false);
        setSuccessMsg(
          `Notes enregistrées (${newlyInserted.length} ajoutée(s), ${updatedList.length} modifiée(s)${
            emptyCount > 0
              ? ` • ${emptyCount} élève(s) laissé(s) vide(s) à compléter plus tard`
              : ""
          }).`
        );
      }
    } catch {
      setErrorMsg("Erreur réseau pendant l'enregistrement des notes.");
    } finally {
      setSavingGrades(false);
    }
  }

  async function handleSaveSingleGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSingleGrade) return;

    setSavingSingleGrade(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/grades", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingSingleGrade.id,
          score: singleScore,
          maxScore: singleMaxScore,
          coefficient: singleCoeff,
          title: singleTitle,
          subject: singleSubject,
          comment: singleComment,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible de modifier la note.");
      } else if (data.grade) {
        setGrades((prev) =>
          prev.map((g) => (g.id === data.grade.id ? data.grade : g))
        );
        setEditingSingleGrade(null);
        setSuccessMsg("La note a bien été modifiée.");
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la modification de la note.");
    } finally {
      setSavingSingleGrade(false);
    }
  }

  async function handleDeleteGrade(id: string) {
    const res = await fetch(`/api/grades?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setGrades((prev) => prev.filter((g) => g.id !== id));
    }
  }

  // =========================================================================
  // CALCUL & FINALISATION (DÉLIBÉRATION MENSUELLE OU TRIMESTRIELLE)
  // =========================================================================
  function openDeliberation(type: "MONTHLY" | "TRIMESTER") {
    setErrorMsg("");
    setSuccessMsg("");
    const prefilled: Record<string, string> = {};
    studentRows.forEach((row) => {
      const existing =
        type === "MONTHLY" ? row.publishedMonthly : row.publishedTrimester;
      if (existing?.appreciation) {
        prefilled[row.student.id] = existing.appreciation;
      }
    });
    setAppreciations(prefilled);
    setDeliberationModal(type);
  }

  async function handleBatchRefineBulletinAppreciations() {
    if (!deliberationModal) return;
    const entriesToRefine = studentRows
      .map((row) => {
        const avg =
          deliberationModal === "MONTHLY"
            ? row.computedMonthly
            : row.computedTrimester;
        const text = (appreciations[row.student.id] || "").trim();
        if (avg === null || text.length < 3) return null;
        return {
          studentId: row.student.id,
          studentName: row.student.full_name,
          avg,
          text,
        };
      })
      .filter(Boolean) as {
      studentId: string;
      studentName: string;
      avg: number;
      text: string;
    }[];

    if (entriesToRefine.length === 0) return;

    setBatchRefiningBulletins(true);
    try {
      await Promise.all(
        entriesToRefine.map(async (item) => {
          const res = await fetch("/api/ai/refine-remark", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: item.text,
              context: "BULLETIN",
              studentName: item.studentName,
              scoreInfo: `${item.avg.toFixed(2)}/20`,
            }),
          });
          const data = await res.json();
          if (res.ok && typeof data.improvedText === "string") {
            setAppreciations((prev) => ({
              ...prev,
              [item.studentId]: data.improvedText.trim(),
            }));
          }
        })
      );
    } finally {
      setBatchRefiningBulletins(false);
    }
  }

  async function handleConfirmDeliberation() {
    if (!deliberationModal) return;

    const isMonthly = deliberationModal === "MONTHLY";
    const items = studentRows
      .map((row) => {
        const avg = isMonthly ? row.computedMonthly : row.computedTrimester;
        if (avg === null) return null;
        return {
          studentId: row.student.id,
          classId: row.student.class_id,
          average20: avg,
          appreciation: appreciations[row.student.id] || "",
        };
      })
      .filter(Boolean);

    if (items.length === 0) {
      setErrorMsg(
        "Aucune note disponible sur cette période pour calculer une moyenne."
      );
      return;
    }

    setPublishingAvg(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/grades/deliberate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          periodType: deliberationModal,
          periodKey: isMonthly ? selectedMonth : selectedTrimester,
          periodLabel: isMonthly
            ? currentMonthObj.label
            : currentTrimesterObj.label,
          items,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la finalisation.");
      } else {
        const newRecords: PublishedAverageRecord[] = data.published || [];
        setPublishedAverages((prev) => {
          const filtered = prev.filter(
            (existing) =>
              !newRecords.some(
                (nr) =>
                  nr.student_id === existing.student_id &&
                  nr.period_type === existing.period_type &&
                  nr.period_key === existing.period_key
              )
          );
          return [...newRecords, ...filtered];
        });
        setDeliberationModal(null);
        setSuccessMsg(
          isMonthly
            ? `Moyennes mensuelles (${currentMonthObj.label}) calculées et publiées sur les bulletins !`
            : `Moyennes trimestrielles (${currentTrimesterObj.label}) finalisées et publiées !`
        );
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la délibération.");
    } finally {
      setPublishingAvg(false);
    }
  }

  return (
    <div className="space-y-8 pb-16">
      {/* En-tête */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Mes notes & Bulletins
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Saisissez vos évaluations, modifiez vos notes après coup et profitez de la correction + reformulation IA automatique sur toutes vos remarques.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (entryOpen) {
                setEntryOpen(false);
              } else {
                openNewEntryForm();
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-semibold shadow-md shadow-[#143628]/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Saisir / Compléter un devoir</span>
          </button>

          <button
            type="button"
            onClick={() => openDeliberation("MONTHLY")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] border border-[#B9D8C8] text-[#143628] text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Calculator className="w-4 h-4 text-[#2D6A4F]" />
            <span>Calculer & Finaliser Moy. Mensuelle</span>
          </button>

          <button
            type="button"
            onClick={() => openDeliberation("TRIMESTER")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Award className="w-4 h-4 text-amber-800" />
            <span>Calculer & Finaliser Moy. Trimestrielle</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg("")}
            className="text-xs underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* =====================================================================
          PANNEAU DE SAISIE & ÉDITION PAR LOT (STYLE PRONOTE)
         ===================================================================== */}
      <AnimatePresence>
        {entryOpen && (
          <motion.form
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            onSubmit={handleSaveManualGrades}
            className="bg-white rounded-3xl border border-[#DFD8C8] p-6 sm:p-8 shadow-sm space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFECE2] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#143628] flex items-center gap-2">
                  <PenTool className="w-5 h-5 text-[#2D6A4F]" />
                  <span>
                    {editingGroupKey
                      ? "Modifier ou compléter les notes du devoir"
                      : "Nouvelle évaluation & Saisie des notes"}
                  </span>
                </h2>
                <p className="text-xs text-[#5C7469]">
                  Dès que vous terminez d&apos;écrire un commentaire, l&apos;IA corrige automatiquement les fautes et reformule la remarque si nécessaire.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEntryOpen(false)}
                className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sélecteur rapide pour reprendre un devoir existant et remplir les cases vides */}
            {evaluationGroups.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-[#143628]">
                    Reprendre une évaluation déjà créée (pour compléter les notes vides ou corriger) :
                  </p>
                  <p className="text-[#6B8277]">
                    Sélectionnez un devoir existant pour charger automatiquement les notes déjà saisies et les élèves restants.
                  </p>
                </div>

                <select
                  value={editingGroupKey || ""}
                  onChange={(e) => {
                    const key = e.target.value;
                    if (!key) {
                      openNewEntryForm();
                      return;
                    }
                    const found = evaluationGroups.find((g) => g.key === key);
                    if (found) loadEvaluationGroupForEdit(found);
                  }}
                  className="sm:max-w-xs w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-xs font-bold text-[#143628]"
                >
                  <option value="">+ Créer une nouvelle évaluation</option>
                  {evaluationGroups.map((g) => {
                    const clsStudentsCount = g.classId
                      ? students.filter((s) => s.class_id === g.classId).length
                      : students.length;
                    const clsLabel = g.classId
                      ? classMap.get(g.classId) || "Classe"
                      : "Tous";
                    return (
                      <option key={g.key} value={g.key}>
                        {g.subject} — {g.title} ({clsLabel} • {g.grades.length}/
                        {clsStudentsCount} notés)
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Classe concernée
                </label>
                <select
                  value={entryClassId}
                  onChange={(e) => setEntryClassId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-semibold text-[#143628]"
                >
                  <option value="">Tous les élèves</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Matière *
                </label>
                <SubjectSelect
                  value={entrySubject}
                  onChange={setEntrySubject}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Intitulé du devoir *
                </label>
                <input
                  type="text"
                  required
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  placeholder="ex: DST n°2 — Dérivation"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Type d&apos;évaluation
                </label>
                <select
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm"
                >
                  {GRADE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Noté sur (Barème)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={entryMaxScore}
                  onChange={(e) => setEntryMaxScore(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Coefficient
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={entryCoeff}
                  onChange={(e) => setEntryCoeff(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Mois de rattachement
                </label>
                <select
                  value={entryMonth}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEntryMonth(val);
                    const found = MONTHS_OPTIONS.find((m) => m.key === val);
                    if (found) setEntryTrimester(found.trimester);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm"
                >
                  {MONTHS_OPTIONS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label} ({m.trimester})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Trimestre
                </label>
                <select
                  value={entryTrimester}
                  onChange={(e) => setEntryTrimester(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-semibold text-[#143628]"
                >
                  {TRIMESTERS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {entryMaxScore !== 20 && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#143628] cursor-pointer bg-[#FAF9F5] px-3.5 py-2 rounded-xl border border-[#DFD8C8]">
                <input
                  type="checkbox"
                  checked={entryBringTo20}
                  onChange={(e) => setEntryBringTo20(e.target.checked)}
                  className="accent-[#143628]"
                />
                <span>Convertir automatiquement toutes les notes sur /20</span>
              </label>
            )}

            {/* Tableau de saisie élève par élève */}
            <div className="overflow-x-auto rounded-2xl border border-[#E5DFD0]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#EFECE2] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                    <th className="py-3 px-4">Élève</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4">Note (/ {entryMaxScore})</th>
                    <th className="py-3 px-4 min-w-[270px]">
                      Commentaire / Appréciation (Correction IA auto)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2] text-sm">
                  {entryStudents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-8 text-center text-xs text-[#6B8277]"
                      >
                        Aucun élève dans cette classe.
                      </td>
                    </tr>
                  ) : (
                    entryStudents.map((st) => {
                      const val = draftScores[st.id] ?? "";
                      const hasNumericVal =
                        val !== "" && !Number.isNaN(Number(val));
                      const converted20 =
                        hasNumericVal && entryMaxScore > 0
                          ? Math.round(
                              (Number(val) / entryMaxScore) * 20 * 100
                            ) / 100
                          : null;

                      return (
                        <tr
                          key={st.id}
                          className="hover:bg-[#FAF9F5]/60 align-top"
                        >
                          <td className="py-3 px-4 font-bold text-[#143628]">
                            {st.full_name}
                          </td>
                          <td className="py-3 px-4">
                            {hasNumericVal ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                Noté
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                                Vide (à compléter)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                step="0.25"
                                min={0}
                                max={entryMaxScore}
                                value={val}
                                onChange={(e) =>
                                  setDraftScores((prev) => ({
                                    ...prev,
                                    [st.id]: e.target.value,
                                  }))
                                }
                                placeholder="Vide"
                                className="w-24 px-3 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold text-[#143628] focus:outline-none focus:border-[#143628]"
                              />
                              {entryBringTo20 &&
                                entryMaxScore !== 20 &&
                                converted20 !== null && (
                                  <span className="px-2 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-extrabold whitespace-nowrap">
                                    → {converted20}/20
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <AiRemarkInput
                              value={draftComments[st.id] ?? ""}
                              onChange={(newVal) =>
                                setDraftComments((prev) => ({
                                  ...prev,
                                  [st.id]: newVal,
                                }))
                              }
                              context="GRADE"
                              studentName={st.full_name}
                              subject={entrySubject}
                              scoreInfo={
                                hasNumericVal
                                  ? `${val}/${entryMaxScore}`
                                  : undefined
                              }
                              placeholder="Écrivez votre remarque... (correction IA automatique)"
                              className="w-full px-3 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs text-[#4A6358]"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEntryOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-[#F7F4EB] text-xs font-semibold text-[#143628] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingGrades}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingGrades
                    ? "Enregistrement..."
                    : editingGroupKey
                    ? "Enregistrer les modifications"
                    : "Publier les notes dans le relevé"}
                </span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* =====================================================================
          BARRE DE FILTRES PRONOTE & INDICATEURS DE MOYENNE DE CLASSE
         ===================================================================== */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
              Classe
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-bold text-[#143628]"
            >
              <option value="ALL">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.level})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
              Trimestre actif
            </label>
            <select
              value={selectedTrimester}
              onChange={(e) => {
                const t = e.target.value;
                setSelectedTrimester(t);
                const firstMonthOfT = MONTHS_OPTIONS.find(
                  (m) => m.trimester === t
                );
                if (firstMonthOfT) setSelectedMonth(firstMonthOfT.key);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-semibold text-[#143628]"
            >
              {TRIMESTERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
              Mois affiché
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => {
                const m = e.target.value;
                setSelectedMonth(m);
                const found = MONTHS_OPTIONS.find((item) => item.key === m);
                if (found) setSelectedTrimester(found.trimester);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-semibold text-[#143628]"
            >
              {MONTHS_OPTIONS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.trimester})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
              Rechercher un élève
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nom de l'élève..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm"
              />
            </div>
          </div>
        </div>

        {/* Bandeau synthèse + Onglets */}
        <div className="pt-3 border-t border-[#EFECE2] flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2 bg-[#F7F4EB] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab("BULLETIN")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === "BULLETIN"
                  ? "bg-[#143628] text-white"
                  : "text-[#5C7469] hover:text-[#143628]"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Tableau des notes & Moyennes</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("HISTORY")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === "HISTORY"
                  ? "bg-[#143628] text-white"
                  : "text-[#5C7469] hover:text-[#143628]"
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Toutes les évaluations ({grades.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8]">
              <span className="text-[#5C7469]">
                Moy. classe ({currentMonthObj.label}) :{" "}
              </span>
              <strong className="text-[#143628]">
                {classSummary.avgM !== null ? `${classSummary.avgM} / 20` : "—"}
              </strong>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8]">
              <span className="text-[#5C7469]">
                Moy. classe ({selectedTrimester}) :{" "}
              </span>
              <strong className="text-[#143628]">
                {classSummary.avgT !== null ? `${classSummary.avgT} / 20` : "—"}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          VUE 1 : TABLEAU FAÇON PRONOTE (NOTES + MOYENNE MENSUELLE + TRIMESTRIELLE)
         ===================================================================== */}
      {activeTab === "BULLETIN" && (
        <div className="bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden">
          <div className="px-5 py-3 bg-[#FAF9F5] border-b border-[#EFECE2] flex items-center justify-between text-xs text-[#5C7469]">
            <span>
              Astuce : cliquez sur une pastille de note pour la modifier ou compléter le devoir de la classe.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF9F5] border-b border-[#EFECE2] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                  <th className="py-4 px-5 min-w-[180px]">Élève</th>
                  <th className="py-4 px-5">
                    Notes du trimestre ({selectedTrimester}) — Examens & Devoirs
                  </th>
                  <th className="py-4 px-5 text-center min-w-[165px]">
                    Moyenne Mensuelle
                    <span className="block text-[10px] font-normal normal-case text-[#6B8277]">
                      {currentMonthObj.label}
                    </span>
                  </th>
                  <th className="py-4 px-5 text-center min-w-[175px]">
                    Moyenne Trimestrielle
                    <span className="block text-[10px] font-normal normal-case text-[#6B8277]">
                      {currentTrimesterObj.label}
                    </span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EFECE2] text-sm">
                {studentRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 text-center text-sm text-[#6B8277]"
                    >
                      Aucun élève dans cette sélection. Ajoutez des élèves dans « Mes élèves et mes classes ».
                    </td>
                  </tr>
                ) : (
                  studentRows.map((row) => {
                    const st = row.student;
                    const displayMonthly = row.publishedMonthly
                      ? Number(row.publishedMonthly.average_20)
                      : row.computedMonthly;
                    const displayTrimester = row.publishedTrimester
                      ? Number(row.publishedTrimester.average_20)
                      : row.computedTrimester;

                    return (
                      <tr
                        key={st.id}
                        className="hover:bg-[#FAF9F5]/60 transition align-top"
                      >
                        <td className="py-4 px-5">
                          <p className="font-bold text-[#143628]">
                            {st.full_name}
                          </p>
                          <p className="text-[11px] text-[#6B8277]">
                            {st.class_id
                              ? classMap.get(st.class_id) || "—"
                              : "Sans classe"}
                          </p>
                        </td>

                        {/* Liste des notes (Badges cliquables pour modifier) */}
                        <td className="py-4 px-5">
                          {row.trimesterGrades.length === 0 ? (
                            <span className="text-xs italic text-[#9AA8A1]">
                              Aucune note enregistrée sur {selectedTrimester}
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {row.trimesterGrades.map((g) => {
                                const isAutoExam = g.type === "EXAM";
                                return (
                                  <div
                                    key={g.id}
                                    onClick={() => openSingleGradeEditor(g)}
                                    title={`Cliquer pour modifier : ${g.subject} — ${g.title} (Coeff. ${g.coefficient})`}
                                    className={`group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer transition hover:shadow-xs ${
                                      isAutoExam
                                        ? "bg-[#E6F2EC] border-[#B9D8C8] text-[#143628] hover:bg-[#D4E9DE]"
                                        : "bg-[#FAF9F5] border-[#DFD8C8] text-[#143628] hover:bg-[#F1ECE0]"
                                    }`}
                                  >
                                    {isAutoExam && (
                                      <GraduationCap className="w-3 h-3 text-[#2D6A4F] shrink-0" />
                                    )}
                                    <span className="font-bold">
                                      {g.score}/{g.max_score}
                                    </span>
                                    <span className="text-[10px] text-[#5C7469]">
                                      ({g.subject.slice(0, 8)} • c.{g.coefficient})
                                    </span>
                                    <Pencil className="w-3 h-3 text-[#2D6A4F] opacity-70 group-hover:opacity-100" />
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteGrade(g.id);
                                      }}
                                      title="Supprimer cette note"
                                      className="hidden group-hover:inline-flex text-red-600 hover:text-red-800 ml-0.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        {/* Colonne Moyenne Mensuelle */}
                        <td className="py-4 px-5 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span
                              className={`px-3 py-1.5 rounded-xl text-sm font-extrabold ${scoreColorClass(
                                displayMonthly
                              )}`}
                            >
                              {displayMonthly !== null
                                ? `${displayMonthly.toFixed(2)} / 20`
                                : "—"}
                            </span>

                            {row.publishedMonthly ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <ShieldCheck className="w-3 h-3" />
                                Finalisée
                              </span>
                            ) : displayMonthly !== null ? (
                              <span className="text-[10px] text-[#6B8277]">
                                Provisoire
                              </span>
                            ) : null}
                          </div>
                        </td>

                        {/* Colonne Moyenne Trimestrielle */}
                        <td className="py-4 px-5 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span
                              className={`px-3.5 py-1.5 rounded-xl text-sm font-extrabold ${scoreColorClass(
                                displayTrimester
                              )}`}
                            >
                              {displayTrimester !== null
                                ? `${displayTrimester.toFixed(2)} / 20`
                                : "—"}
                            </span>

                            {row.publishedTrimester ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3 h-3" />
                                Délibérée & Publiée
                              </span>
                            ) : displayTrimester !== null ? (
                              <span className="text-[10px] text-[#6B8277]">
                                En cours
                              </span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          VUE 2 : DEVOIRS REGROUPÉS + HISTORIQUE DÉTAILLÉ DES NOTES
         ===================================================================== */}
      {activeTab === "HISTORY" && (
        <div className="space-y-6">
          {evaluationGroups.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-[#143628] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#2D6A4F]" />
                <span>
                  Devoirs & Évaluations par classe (compléter ou modifier)
                </span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {evaluationGroups.map((g) => {
                  const totalStudents = g.classId
                    ? students.filter((s) => s.class_id === g.classId).length
                    : students.length;
                  const missingCount = Math.max(
                    0,
                    totalStudents - g.grades.length
                  );
                  return (
                    <div
                      key={g.key}
                      className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-[#2D6A4F]">
                            {g.subject}
                          </span>
                          <span className="text-[11px] text-[#6B8277]">
                            {g.classId
                              ? classMap.get(g.classId) || "Classe"
                              : "Tous"}{" "}
                            • {g.trimester}
                          </span>
                        </div>
                        <p className="font-bold text-sm text-[#143628] line-clamp-1">
                          {g.title}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#DFD8C8] font-semibold text-[#143628]">
                            {g.grades.length}/{totalStudents} notés
                          </span>
                          {missingCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold">
                              {missingCount} case(s) vide(s)
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => loadEvaluationGroupForEdit(g)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-semibold transition cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>
                          {missingCount > 0
                            ? "Compléter / Modifier les notes"
                            : "Modifier les notes"}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tableau individuel */}
          <div className="bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#EFECE2] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                    <th className="py-3.5 px-5">Élève</th>
                    <th className="py-3.5 px-5">Source</th>
                    <th className="py-3.5 px-5">Matière & Évaluation</th>
                    <th className="py-3.5 px-5">Note</th>
                    <th className="py-3.5 px-5">Coeff.</th>
                    <th className="py-3.5 px-5">Période</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE2] text-sm">
                  {grades.map((g) => {
                    const st = students.find((s) => s.id === g.student_id);
                    const isAutoExam = g.type === "EXAM";

                    return (
                      <tr key={g.id} className="hover:bg-[#FAF9F5]/60">
                        <td className="py-3.5 px-5 font-bold text-[#143628]">
                          {st?.full_name || "Élève"}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                              isAutoExam
                                ? "bg-[#E6F2EC] text-[#143628]"
                                : "bg-[#F7F4EB] text-[#4A6358]"
                            }`}
                          >
                            {isAutoExam ? "Examen Auto" : g.type}
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#143628]">
                            {g.subject}
                          </p>
                          <p className="text-xs text-[#6B8277]">{g.title}</p>
                        </td>
                        <td className="py-3.5 px-5 font-extrabold text-[#143628]">
                          {g.score} / {g.max_score}
                        </td>
                        <td className="py-3.5 px-5 text-xs font-semibold text-[#5C7469]">
                          {g.coefficient}
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#6B8277]">
                          {inferTrimester(g)} • {inferMonth(g)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSingleGradeEditor(g)}
                              title="Modifier cette note"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7F4EB] hover:bg-[#E5DFD0] text-[#143628] text-xs font-semibold transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Modifier</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGrade(g.id)}
                              title="Supprimer cette note"
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODALE D'ÉDITION RAPIDE D'UNE NOTE INDIVIDUELLE
         ===================================================================== */}
      <AnimatePresence>
        {editingSingleGrade && (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.form
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onSubmit={handleSaveSingleGrade}
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-lg w-full shadow-2xl overflow-hidden"
            >
              <div className="p-5 border-b border-[#EFECE2] flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                    Modifier la note
                  </span>
                  <h3 className="text-lg font-bold text-[#143628]">
                    {students.find(
                      (s) => s.id === editingSingleGrade.student_id
                    )?.full_name || "Élève"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSingleGrade(null)}
                  className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Note obtenue *
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min={0}
                      max={singleMaxScore}
                      required
                      value={singleScore}
                      onChange={(e) => setSingleScore(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-base font-extrabold text-[#143628]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Noté sur (Barème)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={singleMaxScore}
                      onChange={(e) =>
                        setSingleMaxScore(Number(e.target.value))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-base font-bold text-[#143628]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Matière
                    </label>
                    <input
                      type="text"
                      required
                      value={singleSubject}
                      onChange={(e) => setSingleSubject(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Coefficient
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0.5}
                      max={10}
                      required
                      value={singleCoeff}
                      onChange={(e) => setSingleCoeff(Number(e.target.value))}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Intitulé de l&apos;évaluation
                  </label>
                  <input
                    type="text"
                    required
                    value={singleTitle}
                    onChange={(e) => setSingleTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Commentaire / Appréciation (Correction & reformulation IA)
                  </label>
                  <AiRemarkInput
                    context="GRADE"
                    value={singleComment}
                    onChange={setSingleComment}
                    studentName={
                      students.find(
                        (s) => s.id === editingSingleGrade.student_id
                      )?.full_name
                    }
                    subject={singleSubject}
                    scoreInfo={`${singleScore}/${singleMaxScore}`}
                    placeholder="Commentaire sur la copie... (corrigé automatiquement)"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs"
                  />
                </div>

                {editingSingleGrade.type !== "EXAM" && (
                  <button
                    type="button"
                    onClick={() => {
                      const group = evaluationGroups.find(
                        (g) => g.key === buildEvaluationKey(editingSingleGrade)
                      );
                      if (group) loadEvaluationGroupForEdit(group);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      Ouvrir tout le devoir de la classe (compléter les notes vides)
                    </span>
                  </button>
                )}
              </div>

              <div className="p-4 border-t border-[#EFECE2] bg-[#FAF9F5] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingSingleGrade(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingSingleGrade}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savingSingleGrade ? "Enregistrement..." : "Enregistrer"}
                  </span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          MODALE DE DÉLIBÉRATION : CALCULER & FINALISER LES MOYENNES
         ===================================================================== */}
      <AnimatePresence>
        {deliberationModal && (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="p-5 sm:p-6 border-b border-[#EFECE2] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                    Délibération & Publication Bulletin
                  </span>
                  <h3 className="text-lg font-bold text-[#143628]">
                    {deliberationModal === "MONTHLY"
                      ? `Finaliser les moyennes mensuelles — ${currentMonthObj.label}`
                      : `Finaliser les moyennes trimestrielles — ${currentTrimesterObj.label}`}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={batchRefiningBulletins}
                    onClick={handleBatchRefineBulletinAppreciations}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] border border-[#B9D8C8] text-[#143628] text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    {batchRefiningBulletins ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    )}
                    <span>
                      {batchRefiningBulletins
                        ? "Reformulation IA..."
                        : "Corriger tout avec l'IA"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliberationModal(null)}
                    className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 bg-[#FAF9F5]">
                <p className="text-xs text-[#5C7469]">
                  Écrivez vos appréciations pour le bulletin : dès que vous terminez d&apos;écrire, l&apos;IA corrige automatiquement les fautes d&apos;orthographe et reformule la remarque de manière professionnelle si besoin.
                </p>

                <div className="bg-white rounded-2xl border border-[#E5DFD0] overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF9F5] border-b border-[#EFECE2] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                        <th className="py-3 px-4">Élève</th>
                        <th className="py-3 px-4 text-center">
                          Moyenne calculée (/20)
                        </th>
                        <th className="py-3 px-4 min-w-[300px]">
                          Appréciation du bulletin (Correction IA auto)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE2] text-sm">
                      {studentRows.map((row) => {
                        const avg =
                          deliberationModal === "MONTHLY"
                            ? row.computedMonthly
                            : row.computedTrimester;

                        return (
                          <tr key={row.student.id} className="align-top">
                            <td className="py-3.5 px-4 font-bold text-[#143628]">
                              {row.student.full_name}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`px-3 py-1 rounded-xl text-xs font-extrabold ${scoreColorClass(
                                  avg
                                )}`}
                              >
                                {avg !== null
                                  ? `${avg.toFixed(2)} / 20`
                                  : "Aucune note"}
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              <AiRemarkInput
                                disabled={avg === null}
                                value={appreciations[row.student.id] || ""}
                                onChange={(newVal) =>
                                  setAppreciations((prev) => ({
                                    ...prev,
                                    [row.student.id]: newVal,
                                  }))
                                }
                                context="BULLETIN"
                                studentName={row.student.full_name}
                                scoreInfo={
                                  avg !== null
                                    ? `${avg.toFixed(2)}/20`
                                    : undefined
                                }
                                placeholder={
                                  avg === null
                                    ? "En attente de notes"
                                    : "Écrivez votre appréciation... (corrigée et reformulée par l'IA)"
                                }
                                className="w-full px-3 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs disabled:opacity-40"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="p-5 border-t border-[#EFECE2] bg-white flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeliberationModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#F7F4EB] text-xs font-semibold text-[#143628] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={publishingAvg}
                  onClick={handleConfirmDeliberation}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {publishingAvg
                      ? "Publication..."
                      : "Confirmer et publier sur les bulletins"}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Plus,
  CheckSquare,
  Square,
  Paperclip,
  FileText,
  Link2,
  Upload,
  ClipboardPaste,
  ClipboardList,
  Trash2,
  Pencil,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  Download,
  X,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ListChecks,
} from "lucide-react";
import SubjectSelect from "@/components/SubjectSelect";
import type {
  CourseChapter,
  CoursePoint,
  CourseResource,
} from "@/lib/courses";

interface AdminCoursesClientProps {
  initialChapters: CourseChapter[];
  classes: { id: string; name: string }[];
  dbError?: string | null;
}

async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminCoursesClient({
  initialChapters,
  classes,
  dbError = null,
}: AdminCoursesClientProps) {
  const [chapters, setChapters] = useState<CourseChapter[]>(
    initialChapters.map((c) => ({
      ...c,
      points: Array.isArray(c.points) ? c.points : [],
      resources: Array.isArray(c.resources) ? c.resources : [],
    }))
  );
  const [selectedSubjectFilter, setSelectedSubjectFilter] =
    useState<string>("ALL");
  const [errorMsg, setErrorMsg] = useState<string>(dbError || "");

  // Chapitres dépliés/repliés (dépliés par défaut)
  const [collapsedChapters, setCollapsedChapters] = useState<
    Record<string, boolean>
  >({});

  // Saisie rapide d'un nouveau point de cours à l'intérieur d'un chapitre
  const [quickPointText, setQuickPointText] = useState<Record<string, string>>(
    {}
  );
  const [quickPointDetails, setQuickPointDetails] = useState<
    Record<string, string>
  >({});
  const [showQuickDetails, setShowQuickDetails] = useState<
    Record<string, boolean>
  >({});

  // Édition d'un point de cours existant
  const [editingPoint, setEditingPoint] = useState<{
    chapterId: string;
    pointId: string;
    title: string;
    details: string;
  } | null>(null);

  // Modal Ajout / Édition manuelle d'un chapitre
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<CourseChapter | null>(
    null
  );
  const [formSubject, setFormSubject] = useState("");
  const [formNumber, setFormNumber] = useState(1);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCompleted, setFormCompleted] = useState(false);
  const [formClassId, setFormClassId] = useState("");
  const [savingChapter, setSavingChapter] = useState(false);

  // Modal "Coller un cours complet" (extraction automatique + prévisualisation modifiable)
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteSubject, setPasteSubject] = useState("");
  const [pasteNumber, setPasteNumber] = useState(1);
  const [pasteClassId, setPasteClassId] = useState("");
  const [pasteRawText, setPasteRawText] = useState("");
  const [parsingCourse, setParsingCourse] = useState(false);
  const [parsedDraft, setParsedDraft] = useState<{
    chapter_number: number;
    title: string;
    description: string;
    points: CoursePoint[];
  } | null>(null);
  const [savingParsedChapter, setSavingParsedChapter] = useState(false);

  // Modal Ressources d'un chapitre
  const [resourceChapterId, setResourceChapterId] = useState<string | null>(
    null
  );
  const [resType, setResType] = useState<"FILE" | "LINK" | "NOTE">("FILE");
  const [resTitle, setResTitle] = useState("");
  const [resUrl, setResUrl] = useState("");
  const [resFileName, setResFileName] = useState("");
  const [resContent, setResContent] = useState("");
  const [savingResource, setSavingResource] = useState(false);

  // Modal "Créer résumé devoir" (ADMIN UNIQUEMENT)
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [summarySubject, setSummarySubject] = useState("ALL");
  const [summaryPeriod, setSummaryPeriod] = useState<"ALL" | "WEEK">("ALL");
  const [summaryCustomNote, setSummaryCustomNote] = useState("");
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [generatedSummary, setGeneratedSummary] = useState("");
  const [summaryMeta, setSummaryMeta] = useState("");
  const [copiedSummary, setCopiedSummary] = useState(false);

  const subjectsList = useMemo(() => {
    const unique = Array.from(
      new Set(chapters.map((c) => c.subject).filter(Boolean))
    );
    return unique.sort((a, b) => a.localeCompare(b, "fr"));
  }, [chapters]);

  const groupedChapters = useMemo(() => {
    const filtered =
      selectedSubjectFilter === "ALL"
        ? chapters
        : chapters.filter((c) => c.subject === selectedSubjectFilter);

    const groups: Record<string, CourseChapter[]> = {};
    for (const ch of filtered) {
      if (!groups[ch.subject]) groups[ch.subject] = [];
      groups[ch.subject].push(ch);
    }
    for (const subj of Object.keys(groups)) {
      groups[subj].sort((a, b) => a.chapter_number - b.chapter_number);
    }
    return groups;
  }, [chapters, selectedSubjectFilter]);

  const activeResourceChapter = useMemo(
    () => chapters.find((c) => c.id === resourceChapterId) || null,
    [chapters, resourceChapterId]
  );

  // -------------------------------------------------------------------------
  // Gestion des points de cours à l'intérieur d'un chapitre
  // -------------------------------------------------------------------------
  async function persistChapterPoints(
    chapter: CourseChapter,
    nextPoints: CoursePoint[],
    explicitCompleted?: boolean
  ) {
    const allPointsCompleted =
      nextPoints.length > 0 && nextPoints.every((p) => p.is_completed);
    const nextChapterCompleted =
      typeof explicitCompleted === "boolean"
        ? explicitCompleted
        : nextPoints.length > 0
        ? allPointsCompleted
        : chapter.is_completed;

    const optimistic: CourseChapter = {
      ...chapter,
      points: nextPoints,
      is_completed: nextChapterCompleted,
      completed_at: nextChapterCompleted
        ? chapter.completed_at || new Date().toISOString()
        : null,
    };

    setChapters((prev) =>
      prev.map((c) => (c.id === chapter.id ? optimistic : c))
    );

    try {
      const res = await fetch("/api/courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: chapter.id,
          points: nextPoints,
          is_completed: nextChapterCompleted,
        }),
      });
      const data = await res.json();
      if (res.ok && data.chapter) {
        setChapters((prev) =>
          prev.map((c) => (c.id === chapter.id ? data.chapter : c))
        );
      } else if (!res.ok) {
        setErrorMsg(
          data.error ||
            "Erreur lors de la sauvegarde des points. Vérifiez que la colonne « points » existe dans Supabase."
        );
      }
    } catch {
      setChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? chapter : c))
      );
    }
  }

  async function handleAddPointToChapter(chapter: CourseChapter) {
    const title = (quickPointText[chapter.id] || "").trim();
    const details = (quickPointDetails[chapter.id] || "").trim();
    if (!title) return;

    const newPoint: CoursePoint = {
      id: `pt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      details,
      is_completed: false,
      completed_at: null,
    };

    setQuickPointText((prev) => ({ ...prev, [chapter.id]: "" }));
    setQuickPointDetails((prev) => ({ ...prev, [chapter.id]: "" }));
    setShowQuickDetails((prev) => ({ ...prev, [chapter.id]: false }));

    const nextPoints = [...(chapter.points || []), newPoint];
    await persistChapterPoints(chapter, nextPoints);
  }

  async function handleTogglePoint(chapter: CourseChapter, pointId: string) {
    const nextPoints = (chapter.points || []).map((pt) => {
      if (pt.id !== pointId) return pt;
      const nextDone = !pt.is_completed;
      return {
        ...pt,
        is_completed: nextDone,
        completed_at: nextDone ? new Date().toISOString() : null,
      };
    });
    await persistChapterPoints(chapter, nextPoints);
  }

  async function handleSaveEditedPoint(chapter: CourseChapter) {
    if (!editingPoint || !editingPoint.title.trim()) return;
    const nextPoints = (chapter.points || []).map((pt) =>
      pt.id === editingPoint.pointId
        ? {
            ...pt,
            title: editingPoint.title.trim(),
            details: editingPoint.details.trim(),
          }
        : pt
    );
    setEditingPoint(null);
    await persistChapterPoints(chapter, nextPoints);
  }

  async function handleDeletePoint(chapter: CourseChapter, pointId: string) {
    const nextPoints = (chapter.points || []).filter((pt) => pt.id !== pointId);
    await persistChapterPoints(chapter, nextPoints);
  }

  // -------------------------------------------------------------------------
  // Gestion des chapitres (Ajout / Édition / Cochage global / Suppression)
  // -------------------------------------------------------------------------
  function openNewChapterModal(presetSubject = "") {
    setEditingChapter(null);
    const subj =
      presetSubject ||
      (selectedSubjectFilter !== "ALL" ? selectedSubjectFilter : "");
    setFormSubject(subj);
    const existingForSubj = chapters.filter((c) => c.subject === subj);
    setFormNumber(existingForSubj.length + 1);
    setFormTitle("");
    setFormDescription("");
    setFormCompleted(false);
    setFormClassId("");
    setErrorMsg("");
    setChapterModalOpen(true);
  }

  function openEditChapterModal(ch: CourseChapter) {
    setEditingChapter(ch);
    setFormSubject(ch.subject);
    setFormNumber(ch.chapter_number);
    setFormTitle(ch.title);
    setFormDescription(ch.description || "");
    setFormCompleted(ch.is_completed);
    setFormClassId(ch.class_id || "");
    setErrorMsg("");
    setChapterModalOpen(true);
  }

  async function handleSaveChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!formSubject.trim() || !formTitle.trim()) {
      setErrorMsg("Veuillez renseigner la matière et le titre du chapitre.");
      return;
    }

    setSavingChapter(true);
    setErrorMsg("");

    try {
      const isEdit = Boolean(editingChapter);
      const res = await fetch("/api/courses", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingChapter!.id } : {}),
          subject: formSubject.trim(),
          chapter_number: Number(formNumber) || 1,
          title: formTitle.trim(),
          description: formDescription.trim(),
          is_completed: formCompleted,
          class_id: formClassId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'enregistrement");
      } else if (data.chapter) {
        if (isEdit) {
          setChapters((prev) =>
            prev.map((c) => (c.id === editingChapter!.id ? data.chapter : c))
          );
        } else {
          setChapters((prev) => [...prev, data.chapter]);
        }
        setChapterModalOpen(false);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de l'enregistrement.");
    } finally {
      setSavingChapter(false);
    }
  }

  async function handleToggleChapterComplete(ch: CourseChapter) {
    const nextState = !ch.is_completed;
    const nowIso = new Date().toISOString();
    const updatedPoints = (ch.points || []).map((pt) => ({
      ...pt,
      is_completed: nextState,
      completed_at: nextState ? pt.completed_at || nowIso : null,
    }));

    await persistChapterPoints(ch, updatedPoints, nextState);
  }

  async function handleDeleteChapter(id: string) {
    const res = await fetch(`/api/courses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setChapters((prev) => prev.filter((c) => c.id !== id));
    }
  }

  // -------------------------------------------------------------------------
  // Importation par collage d'un cours complet
  // -------------------------------------------------------------------------
  function openPasteCourseModal() {
    const presetSubj =
      selectedSubjectFilter !== "ALL" ? selectedSubjectFilter : "";
    setPasteSubject(presetSubj);
    const existingCount = chapters.filter((c) => c.subject === presetSubj).length;
    setPasteNumber(existingCount + 1);
    setPasteClassId("");
    setPasteRawText("");
    setParsedDraft(null);
    setErrorMsg("");
    setPasteModalOpen(true);
  }

  async function handleAnalyzePastedCourse() {
    if (!pasteSubject.trim()) {
      setErrorMsg("Choisissez d'abord la matière du cours.");
      return;
    }
    if (!pasteRawText.trim()) {
      setErrorMsg("Collez le contenu complet du chapitre dans la zone de texte.");
      return;
    }

    setParsingCourse(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/ai/parse-course", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: pasteSubject.trim(),
          chapterNumber: Number(pasteNumber) || 1,
          rawText: pasteRawText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la découpe du cours.");
      } else if (data.parsed) {
        setParsedDraft(data.parsed);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de l'analyse du cours.");
    } finally {
      setParsingCourse(false);
    }
  }

  async function handleConfirmSaveParsedCourse() {
    if (!parsedDraft || !pasteSubject.trim() || !parsedDraft.title.trim()) {
      setErrorMsg("Le titre du chapitre et la matière sont obligatoires.");
      return;
    }

    setSavingParsedChapter(true);
    setErrorMsg("");

    try {
      const cleanPoints = parsedDraft.points
        .filter((p) => p.title.trim().length > 0)
        .map((p) => ({
          ...p,
          title: p.title.trim(),
          details: (p.details || "").trim(),
          is_completed: false,
          completed_at: null,
        }));

      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: pasteSubject.trim(),
          chapter_number: Number(parsedDraft.chapter_number) || 1,
          title: parsedDraft.title.trim(),
          description: parsedDraft.description.trim(),
          is_completed: false,
          points: cleanPoints,
          class_id: pasteClassId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la création du chapitre.");
      } else if (data.chapter) {
        setChapters((prev) => [...prev, data.chapter]);
        setPasteModalOpen(false);
        setParsedDraft(null);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de l'enregistrement.");
    } finally {
      setSavingParsedChapter(false);
    }
  }

  // -------------------------------------------------------------------------
  // Gestion des ressources du chapitre
  // -------------------------------------------------------------------------
  function openResourcesModal(ch: CourseChapter) {
    setResourceChapterId(ch.id);
    setResType("FILE");
    setResTitle("");
    setResUrl("");
    setResFileName("");
    setResContent("");
    setErrorMsg("");
  }

  async function handleResourceFilePick(file?: File) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg(
        "Fichier trop volumineux (maximum 4 Mo). Utilisez un lien externe pour les fichiers lourds."
      );
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setResUrl(dataUrl);
      setResFileName(file.name);
      if (!resTitle.trim()) {
        setResTitle(file.name.replace(/\.[^/.]+$/, ""));
      }
    } catch {
      setErrorMsg("Impossible de lire ce fichier.");
    }
  }

  async function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    if (!activeResourceChapter) return;
    if (!resTitle.trim()) {
      setErrorMsg("Donnez un titre à la ressource.");
      return;
    }
    if (resType === "FILE" && !resUrl) {
      setErrorMsg("Sélectionnez un document à importer.");
      return;
    }
    if (resType === "LINK" && !resUrl.trim()) {
      setErrorMsg("Collez le lien de la ressource.");
      return;
    }
    if (resType === "NOTE" && !resContent.trim()) {
      setErrorMsg("Saisissez le contenu de la fiche.");
      return;
    }

    setSavingResource(true);
    setErrorMsg("");

    const newItem: CourseResource = {
      id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: resTitle.trim(),
      type: resType,
      ...(resType !== "NOTE" ? { url: resUrl.trim() } : {}),
      ...(resType === "FILE" ? { fileName: resFileName } : {}),
      ...(resType === "NOTE" ? { content: resContent.trim() } : {}),
      createdAt: new Date().toISOString(),
    };

    const nextResources = [
      ...(activeResourceChapter.resources || []),
      newItem,
    ];

    try {
      const res = await fetch("/api/courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeResourceChapter.id,
          resources: nextResources,
        }),
      });
      const data = await res.json();
      if (res.ok && data.chapter) {
        setChapters((prev) =>
          prev.map((c) =>
            c.id === activeResourceChapter.id ? data.chapter : c
          )
        );
        setResTitle("");
        setResUrl("");
        setResFileName("");
        setResContent("");
      } else {
        setErrorMsg(data.error || "Erreur lors de l'ajout de la ressource.");
      }
    } catch {
      setErrorMsg("Erreur réseau.");
    } finally {
      setSavingResource(false);
    }
  }

  async function handleRemoveResource(resId: string) {
    if (!activeResourceChapter) return;
    const nextResources = (activeResourceChapter.resources || []).filter(
      (r) => r.id !== resId
    );
    const res = await fetch("/api/courses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: activeResourceChapter.id,
        resources: nextResources,
      }),
    });
    const data = await res.json();
    if (res.ok && data.chapter) {
      setChapters((prev) =>
        prev.map((c) => (c.id === activeResourceChapter.id ? data.chapter : c))
      );
    }
  }

  // -------------------------------------------------------------------------
  // Résumé devoir hebdomadaire (Admin)
  // -------------------------------------------------------------------------
  async function handleGenerateHomeworkSummary() {
    setGeneratingSummary(true);
    setErrorMsg("");
    setCopiedSummary(false);

    try {
      const res = await fetch("/api/ai/homework-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectFilter: summarySubject,
          periodFilter: summaryPeriod,
          customNote: summaryCustomNote,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible de générer le résumé.");
      } else {
        setGeneratedSummary(data.summary || "");
        setSummaryMeta(
          `Basé sur ${data.chaptersCount} chapitre(s) avec des éléments cochés comme faits`
        );
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la génération du résumé.");
    } finally {
      setGeneratingSummary(false);
    }
  }

  function handleCopySummary() {
    if (!generatedSummary) return;
    navigator.clipboard.writeText(generatedSummary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  }

  const totalCompleted = chapters.filter((c) => c.is_completed).length;

  return (
    <div className="space-y-8 pb-16">
      {/* EN-TÊTE ADMIN */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Cours & Cahier de texte
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Gérez vos chapitres et points de cours par matière, cochez votre avancement et préparez vos résumés de devoirs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* BOUTON ADMIN : CRÉER RÉSUMÉ DEVOIR */}
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setSummaryModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer"
          >
            <ClipboardList className="w-4 h-4" />
            <span>Créer résumé devoir</span>
          </button>

          {/* BOUTON ADMIN : COLLER UN COURS COMPLET */}
          <button
            type="button"
            onClick={openPasteCourseModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] border border-[#2D6A4F]/30 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Coller un cours complet</span>
          </button>

          {/* BOUTON ADMIN : AJOUT MANUEL D'UN CHAPITRE */}
          <button
            type="button"
            onClick={() => openNewChapterModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-semibold shadow-md shadow-[#143628]/15 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau chapitre</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg("")}
            className="p-1 hover:bg-red-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BARRE DE FILTRE PAR MATIÈRE */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#E5DFD0] shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedSubjectFilter("ALL")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedSubjectFilter === "ALL"
                ? "bg-[#143628] text-white"
                : "bg-[#FAF9F5] text-[#143628] hover:bg-[#EFECE2]"
            }`}
          >
            Toutes les matières ({chapters.length})
          </button>

          {subjectsList.map((subj) => {
            const count = chapters.filter((c) => c.subject === subj).length;
            const active = selectedSubjectFilter === subj;
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSelectedSubjectFilter(subj)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#143628] text-white"
                    : "bg-[#FAF9F5] text-[#143628] hover:bg-[#EFECE2]"
                }`}
              >
                {subj} ({count})
              </button>
            );
          })}
        </div>

        <div className="text-xs font-bold text-[#2D6A4F] bg-[#E6F2EC] px-3 py-1.5 rounded-lg">
          {totalCompleted} chapitre(s) fait(s) •{" "}
          {chapters.length - totalCompleted} à faire
        </div>
      </div>

      {/* LISTE DES MATIÈRES ET CHAPITRES */}
      {Object.keys(groupedChapters).length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#143628]">
            Aucun chapitre enregistré
          </h2>
          <p className="text-sm text-[#5C7469] max-w-md mx-auto mt-1 mb-6">
            Créez un chapitre manuellement ou collez directement le contenu complet d&apos;un cours pour générer automatiquement son plan.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openPasteCourseModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E6F2EC] text-[#143628] border border-[#2D6A4F]/30 text-sm font-bold hover:bg-[#D4E9DE] transition cursor-pointer"
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>Coller un cours complet</span>
            </button>
            <button
              type="button"
              onClick={() => openNewChapterModal()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] text-white text-sm font-semibold hover:bg-[#1E4D3B] transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter un chapitre</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedChapters).map(([subj, list]) => {
            const doneCount = list.filter((c) => c.is_completed).length;
            const pct = Math.round((doneCount / list.length) * 100);

            return (
              <div
                key={subj}
                className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE2] pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="px-3 py-1 rounded-xl bg-[#143628] text-white text-sm font-bold">
                        {subj}
                      </span>
                      <span className="text-xs font-semibold text-[#5C7469]">
                        {doneCount} / {list.length} chapitre(s) fait(s) ({pct}%)
                      </span>
                    </div>
                    <div className="w-48 h-1.5 rounded-full bg-[#EFECE2] overflow-hidden">
                      <div
                        className="h-full bg-[#2D6A4F] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openNewChapterModal(subj)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter dans {subj}</span>
                  </button>
                </div>

                {/* CARTES DE CHAPITRES */}
                <div className="space-y-4">
                  {list.map((ch) => {
                    const points = Array.isArray(ch.points) ? ch.points : [];
                    const donePtsCount = points.filter(
                      (p) => p.is_completed
                    ).length;
                    const resCount = Array.isArray(ch.resources)
                      ? ch.resources.length
                      : 0;
                    const isCollapsed = Boolean(collapsedChapters[ch.id]);

                    return (
                      <div
                        key={ch.id}
                        className={`rounded-2xl border transition overflow-hidden ${
                          ch.is_completed
                            ? "bg-[#E6F2EC]/35 border-[#C6E0D3]"
                            : "bg-[#FAF9F5] border-[#E5DFD0]"
                        }`}
                      >
                        {/* EN-TÊTE DU CHAPITRE */}
                        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-start gap-3.5 flex-1">
                            {/* CASE À COCHER DU CHAPITRE */}
                            <button
                              type="button"
                              onClick={() => handleToggleChapterComplete(ch)}
                              title={
                                ch.is_completed
                                  ? "Marquer tout le chapitre comme à faire"
                                  : "Cocher tout le chapitre comme fait"
                              }
                              className={`mt-0.5 p-1 rounded-lg transition cursor-pointer shrink-0 ${
                                ch.is_completed
                                  ? "text-[#143628] hover:text-[#2D6A4F]"
                                  : "text-[#8FA399] hover:text-[#143628]"
                              }`}
                            >
                              {ch.is_completed ? (
                                <CheckSquare className="w-6 h-6" />
                              ) : (
                                <Square className="w-6 h-6" />
                              )}
                            </button>

                            <div className="space-y-1 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-white border border-[#DFD8C8] text-[#143628]">
                                  Chapitre {ch.chapter_number}
                                </span>

                                {ch.is_completed ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#143628] text-white">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Chapitre fait
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                                    <Clock className="w-3 h-3" />
                                    {points.length > 0
                                      ? `En cours (${donePtsCount}/${points.length} points)`
                                      : "À faire"}
                                  </span>
                                )}
                              </div>

                              <h3 className="text-base sm:text-lg font-bold text-[#143628]">
                                {ch.title}
                              </h3>

                              {ch.description && (
                                <p className="text-xs text-[#4A6358] leading-relaxed whitespace-pre-line">
                                  {ch.description}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* BOUTONS D'ACTION DU CHAPITRE */}
                          <div className="flex flex-wrap items-center gap-2 self-end lg:self-center shrink-0">
                            <button
                              type="button"
                              onClick={() => openResourcesModal(ch)}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                resCount > 0
                                  ? "bg-[#E6F2EC] border-[#2D6A4F]/40 text-[#143628] hover:bg-[#D4E9DE]"
                                  : "bg-white border-[#DFD8C8] text-[#4A6358] hover:bg-[#F7F4EB]"
                              }`}
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                              <span>
                                Ressources{resCount > 0 ? ` (${resCount})` : ""}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditChapterModal(ch)}
                              title="Modifier ce chapitre"
                              className="p-2 rounded-xl bg-white hover:bg-[#EFECE2] border border-[#DFD8C8] text-[#143628] transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteChapter(ch.id)}
                              title="Supprimer ce chapitre"
                              className="p-2 rounded-xl bg-white hover:bg-red-50 border border-[#DFD8C8] text-red-600 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedChapters((prev) => ({
                                  ...prev,
                                  [ch.id]: !prev[ch.id],
                                }))
                              }
                              title={
                                isCollapsed
                                  ? "Afficher les points du chapitre"
                                  : "Masquer les points du chapitre"
                              }
                              className="p-2 rounded-xl bg-white hover:bg-[#EFECE2] border border-[#DFD8C8] text-[#143628] transition cursor-pointer"
                            >
                              {isCollapsed ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronUp className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* INTÉRIEUR DU CHAPITRE : POINTS DE COURS COCHABLES */}
                        {!isCollapsed && (
                          <div className="border-t border-[#E5DFD0]/80 bg-white/85 p-4 sm:p-5 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D6A4F]">
                                <ListChecks className="w-4 h-4" />
                                <span>
                                  Points de cours du chapitre ({donePtsCount}/
                                  {points.length} fait{donePtsCount > 1 ? "s" : ""})
                                </span>
                              </span>
                            </div>

                            {points.length > 0 && (
                              <div className="space-y-2">
                                {points.map((pt) => {
                                  const isEditingThis =
                                    editingPoint?.chapterId === ch.id &&
                                    editingPoint?.pointId === pt.id;

                                  if (isEditingThis && editingPoint) {
                                    return (
                                      <div
                                        key={pt.id}
                                        className="p-3 rounded-xl bg-[#FAF9F5] border border-[#2D6A4F] space-y-2"
                                      >
                                        <input
                                          type="text"
                                          value={editingPoint.title}
                                          onChange={(e) =>
                                            setEditingPoint({
                                              ...editingPoint,
                                              title: e.target.value,
                                            })
                                          }
                                          className="w-full px-3 py-2 rounded-lg bg-white border border-[#DFD8C8] text-xs font-bold text-[#143628]"
                                          placeholder="Titre du point de cours..."
                                        />
                                        <input
                                          type="text"
                                          value={editingPoint.details}
                                          onChange={(e) =>
                                            setEditingPoint({
                                              ...editingPoint,
                                              details: e.target.value,
                                            })
                                          }
                                          className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#DFD8C8] text-xs text-[#4A6358]"
                                          placeholder="Détails / sous-notions (optionnel)..."
                                        />
                                        <div className="flex justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setEditingPoint(null)}
                                            className="px-3 py-1.5 rounded-lg bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628] cursor-pointer"
                                          >
                                            Annuler
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleSaveEditedPoint(ch)
                                            }
                                            className="px-3 py-1.5 rounded-lg bg-[#143628] text-white text-xs font-bold cursor-pointer"
                                          >
                                            Enregistrer
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  }

                                  return (
                                    <div
                                      key={pt.id}
                                      className={`flex items-start justify-between gap-3 p-3 rounded-xl border transition ${
                                        pt.is_completed
                                          ? "bg-[#E6F2EC]/55 border-[#C6E0D3]"
                                          : "bg-[#FAF9F5] border-[#ECE7DA]"
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleTogglePoint(ch, pt.id)
                                        }
                                        className="flex items-start gap-2.5 text-left flex-1 cursor-pointer group"
                                      >
                                        <span
                                          className={`mt-0.5 shrink-0 ${
                                            pt.is_completed
                                              ? "text-[#143628]"
                                              : "text-[#8FA399] group-hover:text-[#143628]"
                                          }`}
                                        >
                                          {pt.is_completed ? (
                                            <CheckSquare className="w-4 h-4" />
                                          ) : (
                                            <Square className="w-4 h-4" />
                                          )}
                                        </span>
                                        <div className="space-y-0.5">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span
                                              className={`text-xs sm:text-sm font-semibold ${
                                                pt.is_completed
                                                  ? "text-[#143628]"
                                                  : "text-[#143628]"
                                              }`}
                                            >
                                              {pt.title}
                                            </span>
                                            {pt.is_completed ? (
                                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#143628] text-white">
                                                Fait
                                              </span>
                                            ) : (
                                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100/80 text-amber-900">
                                                À faire
                                              </span>
                                            )}
                                          </div>
                                          {pt.details && (
                                            <p className="text-xs text-[#5C7469]">
                                              {pt.details}
                                            </p>
                                          )}
                                        </div>
                                      </button>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingPoint({
                                              chapterId: ch.id,
                                              pointId: pt.id,
                                              title: pt.title,
                                              details: pt.details || "",
                                            })
                                          }
                                          title="Modifier ce point"
                                          className="p-1.5 rounded-lg text-[#4A6358] hover:bg-white hover:text-[#143628] cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeletePoint(ch, pt.id)
                                          }
                                          title="Supprimer ce point"
                                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* AJOUT RAPIDE D'UN POINT DE COURS DANS CE CHAPITRE */}
                            <div className="pt-1 space-y-2">
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                <input
                                  type="text"
                                  value={quickPointText[ch.id] || ""}
                                  onChange={(e) =>
                                    setQuickPointText((prev) => ({
                                      ...prev,
                                      [ch.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleAddPointToChapter(ch);
                                    }
                                  }}
                                  placeholder="Ajouter un point de cours dans ce chapitre (ex: I. Définition et propriétés)..."
                                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowQuickDetails((prev) => ({
                                        ...prev,
                                        [ch.id]: !prev[ch.id],
                                      }))
                                    }
                                    className="px-2.5 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] border border-[#DFD8C8] text-[11px] font-semibold text-[#5C7469] cursor-pointer"
                                  >
                                    {showQuickDetails[ch.id]
                                      ? "- Détails"
                                      : "+ Détails"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAddPointToChapter(ch)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition cursor-pointer shrink-0"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Ajouter le point</span>
                                  </button>
                                </div>
                              </div>

                              {showQuickDetails[ch.id] && (
                                <input
                                  type="text"
                                  value={quickPointDetails[ch.id] || ""}
                                  onChange={(e) =>
                                    setQuickPointDetails((prev) => ({
                                      ...prev,
                                      [ch.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Notions clés ou remarques pour ce point de cours..."
                                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs text-[#4A6358]"
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 1 : COLLER UN COURS COMPLET (EXTRACTION + ÉDITION)          */}
      {/* ================================================================= */}
      <AnimatePresence>
        {pasteModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#E5DFD0] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                    <ClipboardPaste className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#143628]">
                      Importer un cours complet
                    </h2>
                    <p className="text-xs text-[#5C7469]">
                      Collez l&apos;intégralité de votre cours : le chapitre et tous ses points à faire seront créés automatiquement et resteront modifiables.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(false)}
                  className="p-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] text-[#143628] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!parsedDraft ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                        Matière *
                      </label>
                      <SubjectSelect
                        value={pasteSubject}
                        onChange={setPasteSubject}
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                        N° Chapitre
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={pasteNumber}
                        onChange={(e) => setPasteNumber(Number(e.target.value))}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold text-center text-[#143628]"
                      />
                    </div>
                  </div>

                  {classes.length > 0 && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                        Classe concernée (optionnel)
                      </label>
                      <select
                        value={pasteClassId}
                        onChange={(e) => setPasteClassId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                      >
                        <option value="">Toutes les classes</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Texte complet du chapitre / cours *
                    </label>
                    <textarea
                      rows={10}
                      value={pasteRawText}
                      onChange={(e) => setPasteRawText(e.target.value)}
                      placeholder="Collez ici tout le contenu de votre chapitre (titre, I., II., A., B., définitions, séances...)..."
                      className="w-full p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm leading-relaxed text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPasteModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-[#FAF9F5] text-[#143628] text-xs font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      disabled={parsingCourse}
                      onClick={handleAnalyzePastedCourse}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {parsingCourse ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Structuration du chapitre en cours...</span>
                        </>
                      ) : (
                        <>
                          <FileText className="w-4 h-4" />
                          <span>Extraire le chapitre et les points</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                /* ÉTAPE 2 : VÉRIFICATION ET MODIFICATION AVANT AJOUT */
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-[#E6F2EC] text-[#143628] text-xs font-semibold">
                    Vérifiez et modifiez si besoin le titre du chapitre ou les points extraits avant de les ajouter :
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#143628] mb-1">
                        N° Chapitre
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={parsedDraft.chapter_number}
                        onChange={(e) =>
                          setParsedDraft({
                            ...parsedDraft,
                            chapter_number: Number(e.target.value) || 1,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold text-center text-[#143628]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold uppercase text-[#143628] mb-1">
                        Titre du chapitre *
                      </label>
                      <input
                        type="text"
                        value={parsedDraft.title}
                        onChange={(e) =>
                          setParsedDraft({
                            ...parsedDraft,
                            title: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold text-[#143628]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#143628] mb-1">
                      Résumé du chapitre
                    </label>
                    <textarea
                      rows={2}
                      value={parsedDraft.description}
                      onChange={(e) =>
                        setParsedDraft({
                          ...parsedDraft,
                          description: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs text-[#143628]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase text-[#143628]">
                        Points de cours extraits ({parsedDraft.points.length})
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setParsedDraft({
                            ...parsedDraft,
                            points: [
                              ...parsedDraft.points,
                              {
                                id: `pt_${Date.now()}_${Math.random()
                                  .toString(36)
                                  .slice(2, 6)}`,
                                title: "",
                                details: "",
                                is_completed: false,
                                completed_at: null,
                              },
                            ],
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter un point</span>
                      </button>
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {parsedDraft.points.map((pt, idx) => (
                        <div
                          key={pt.id}
                          className="p-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] flex items-start gap-2"
                        >
                          <span className="w-6 h-6 rounded-lg bg-[#143628] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-1">
                            {idx + 1}
                          </span>
                          <div className="flex-1 space-y-1.5">
                            <input
                              type="text"
                              value={pt.title}
                              onChange={(e) => {
                                const next = [...parsedDraft.points];
                                next[idx] = { ...pt, title: e.target.value };
                                setParsedDraft({
                                  ...parsedDraft,
                                  points: next,
                                });
                              }}
                              placeholder="Titre du point de cours..."
                              className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                            />
                            <input
                              type="text"
                              value={pt.details || ""}
                              onChange={(e) => {
                                const next = [...parsedDraft.points];
                                next[idx] = { ...pt, details: e.target.value };
                                setParsedDraft({
                                  ...parsedDraft,
                                  points: next,
                                });
                              }}
                              placeholder="Détails (optionnel)..."
                              className="w-full px-2.5 py-1 rounded-lg bg-white border border-[#EFECE2] text-[11px] text-[#5C7469]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = parsedDraft.points.filter(
                                (_, i) => i !== idx
                              );
                              setParsedDraft({ ...parsedDraft, points: next });
                            }}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer mt-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#EFECE2]">
                    <button
                      type="button"
                      onClick={() => setParsedDraft(null)}
                      className="px-4 py-2 rounded-xl bg-[#FAF9F5] text-[#143628] text-xs font-bold cursor-pointer"
                    >
                      ← Revenir au texte collé
                    </button>

                    <button
                      type="button"
                      disabled={savingParsedChapter}
                      onClick={handleConfirmSaveParsedCourse}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {savingParsedChapter
                          ? "Enregistrement..."
                          : "Ajouter le chapitre et ses points"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 2 : AJOUTER / MODIFIER MANUELLEMENT UN CHAPITRE             */}
      {/* ================================================================= */}
      <AnimatePresence>
        {chapterModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#E5DFD0] w-full max-w-lg p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#143628]">
                  {editingChapter
                    ? "Modifier le chapitre"
                    : "Nouveau chapitre"}
                </h2>
                <button
                  type="button"
                  onClick={() => setChapterModalOpen(false)}
                  className="p-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] text-[#143628] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveChapter} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Matière *
                    </label>
                    <SubjectSelect
                      value={formSubject}
                      onChange={setFormSubject}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      N° Chapitre
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formNumber}
                      onChange={(e) => setFormNumber(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-bold text-center text-[#143628]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Titre du chapitre *
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="ex: Les équations du second degré"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Description générale (optionnel)
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Objectifs du chapitre..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628]"
                  />
                </div>

                {classes.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                      Classe concernée (optionnel)
                    </label>
                    <select
                      value={formClassId}
                      onChange={(e) => setFormClassId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                    >
                      <option value="">Toutes les classes</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <label className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formCompleted}
                    onChange={(e) => setFormCompleted(e.target.checked)}
                    className="w-4 h-4 accent-[#143628]"
                  />
                  <span className="text-xs font-bold text-[#143628]">
                    Ce chapitre est déjà FAIT
                  </span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setChapterModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#FAF9F5] text-[#143628] text-xs font-bold cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={savingChapter}
                    className="px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingChapter
                      ? "Enregistrement..."
                      : editingChapter
                      ? "Enregistrer"
                      : "Ajouter"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 3 : RESSOURCES DU CHAPITRE                                  */}
      {/* ================================================================= */}
      <AnimatePresence>
        {activeResourceChapter && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#E5DFD0] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                    {activeResourceChapter.subject} • Chapitre{" "}
                    {activeResourceChapter.chapter_number}
                  </span>
                  <h2 className="text-lg font-bold text-[#143628]">
                    Ressources — {activeResourceChapter.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setResourceChapterId(null)}
                  className="p-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] text-[#143628] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
                  Documents et éléments attachés (
                  {activeResourceChapter.resources?.length || 0})
                </h3>

                {!activeResourceChapter.resources ||
                activeResourceChapter.resources.length === 0 ? (
                  <p className="text-xs text-[#6B8277] bg-[#FAF9F5] p-4 rounded-2xl border border-dashed border-[#DFD8C8] text-center">
                    Aucune ressource ajoutée sur ce chapitre pour le moment.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeResourceChapter.resources.map((resItem) => (
                      <div
                        key={resItem.id}
                        className="p-3.5 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2">
                            {resItem.type === "FILE" ? (
                              <Upload className="w-3.5 h-3.5 text-[#2D6A4F]" />
                            ) : resItem.type === "LINK" ? (
                              <Link2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 text-[#2D6A4F]" />
                            )}
                            <span className="text-sm font-bold text-[#143628]">
                              {resItem.title}
                            </span>
                          </div>

                          {resItem.type === "NOTE" && resItem.content && (
                            <p className="text-xs text-[#4A6358] whitespace-pre-line pl-5">
                              {resItem.content}
                            </p>
                          )}

                          {resItem.url && (
                            <div className="pl-5 pt-1">
                              <a
                                href={resItem.url}
                                download={
                                  resItem.type === "FILE"
                                    ? resItem.fileName || resItem.title
                                    : undefined
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#2D6A4F] hover:underline"
                              >
                                {resItem.type === "FILE" ? (
                                  <>
                                    <Download className="w-3 h-3" />
                                    <span>
                                      Télécharger (
                                      {resItem.fileName || "fichier"})
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Ouvrir le lien</span>
                                  </>
                                )}
                              </a>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveResource(resItem.id)}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleAddResource}
                className="p-4 rounded-2xl bg-[#E6F2EC]/60 border border-[#C6E0D3] space-y-3"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                  Ajouter un élément à ce chapitre
                </p>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "FILE", label: "Document / Fichier" },
                    { id: "LINK", label: "Lien / Vidéo" },
                    { id: "NOTE", label: "Fiche texte" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setResType(tab.id as "FILE" | "LINK" | "NOTE")
                      }
                      className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        resType === tab.id
                          ? "bg-[#143628] text-white border-[#143628]"
                          : "bg-white text-[#143628] border-[#DFD8C8]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#143628] mb-1">
                    Titre de la ressource *
                  </label>
                  <input
                    type="text"
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="ex: Fiche de cours PDF, Exercices corrigés..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs text-[#143628]"
                  />
                </div>

                {resType === "FILE" && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#143628] mb-1">
                      Importer un fichier (PDF, Image, Word... max 4 Mo)
                    </label>
                    <input
                      type="file"
                      onChange={(e) =>
                        handleResourceFilePick(e.target.files?.[0])
                      }
                      className="w-full text-xs text-[#143628] bg-white p-2 rounded-xl border border-[#DFD8C8]"
                    />
                  </div>
                )}

                {resType === "LINK" && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#143628] mb-1">
                      URL du document ou de la vidéo *
                    </label>
                    <input
                      type="url"
                      value={resUrl}
                      onChange={(e) => setResUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs text-[#143628]"
                    />
                  </div>
                )}

                {resType === "NOTE" && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#143628] mb-1">
                      Contenu de la fiche / résumé de cours *
                    </label>
                    <textarea
                      rows={4}
                      value={resContent}
                      onChange={(e) => setResContent(e.target.value)}
                      placeholder="Rédigez ou collez ici les définitions, formules ou règles à retenir..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs text-[#143628]"
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingResource}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {savingResource ? "Ajout..." : "Ajouter la ressource"}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 4 : CRÉER RÉSUMÉ DEVOIR (ADMIN UNIQUEMENT)                  */}
      {/* ================================================================= */}
      <AnimatePresence>
        {summaryModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#E5DFD0] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#143628]">
                      Créer résumé devoir
                    </h2>
                    <p className="text-xs text-[#5C7469]">
                      Récapitule uniquement les chapitres et points de cours cochés comme « Faits » pour préparer vos devoirs hebdomadaires.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSummaryModalOpen(false)}
                  className="p-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] text-[#143628] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Matière concernée
                  </label>
                  <select
                    value={summarySubject}
                    onChange={(e) => setSummarySubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                  >
                    <option value="ALL">Toutes les matières</option>
                    {subjectsList.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Période des éléments faits
                  </label>
                  <select
                    value={summaryPeriod}
                    onChange={(e) =>
                      setSummaryPeriod(e.target.value as "ALL" | "WEEK")
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                  >
                    <option value="ALL">
                      Tous les chapitres et points cochés comme faits
                    </option>
                    <option value="WEEK">
                      Uniquement ceux validés cette semaine (7j)
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                  Précision optionnelle (ex: classe, type de devoir)
                </label>
                <input
                  type="text"
                  value={summaryCustomNote}
                  onChange={(e) => setSummaryCustomNote(e.target.value)}
                  placeholder="ex: Pour préparer le devoir sur table de vendredi..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs text-[#143628]"
                />
              </div>

              <button
                type="button"
                disabled={generatingSummary}
                onClick={handleGenerateHomeworkSummary}
                className="w-full py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {generatingSummary ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Rédaction du résumé des cours faits...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Générer le résumé des cours faits</span>
                  </>
                )}
              </button>

              {generatedSummary && (
                <div className="space-y-2.5 pt-2 border-t border-[#EFECE2]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2D6A4F]">
                      {summaryMeta}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold cursor-pointer"
                    >
                      {copiedSummary ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copié !</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copier le texte</span>
                        </>
                      )}
                    </button>
                  </div>

                  <textarea
                    rows={10}
                    value={generatedSummary}
                    onChange={(e) => setGeneratedSummary(e.target.value)}
                    className="w-full p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm leading-relaxed text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                  />
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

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
  Sparkles,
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
} from "lucide-react";
import SubjectSelect from "@/components/SubjectSelect";
import type { CourseChapter, CourseResource } from "@/lib/courses";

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
  const [chapters, setChapters] = useState<CourseChapter[]>(initialChapters);
  const [selectedSubjectFilter, setSelectedSubjectFilter] =
    useState<string>("ALL");
  const [errorMsg, setErrorMsg] = useState<string>(dbError || "");

  // Modal Ajout / Édition d'un chapitre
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

  // Modal IA : Créer résumé devoir (ADMIN UNIQUEMENT)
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
      setErrorMsg("Veuillez renseigner la matière et le nom du chapitre/cours.");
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

  async function handleToggleComplete(ch: CourseChapter) {
    const nextState = !ch.is_completed;
    // Mise à jour optimiste immédiate
    setChapters((prev) =>
      prev.map((item) =>
        item.id === ch.id
          ? {
              ...item,
              is_completed: nextState,
              completed_at: nextState ? new Date().toISOString() : null,
            }
          : item
      )
    );

    try {
      const res = await fetch("/api/courses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ch.id, is_completed: nextState }),
      });
      const data = await res.json();
      if (res.ok && data.chapter) {
        setChapters((prev) =>
          prev.map((item) => (item.id === ch.id ? data.chapter : item))
        );
      }
    } catch {
      // Revert si échec réseau
      setChapters((prev) =>
        prev.map((item) => (item.id === ch.id ? ch : item))
      );
    }
  }

  async function handleDeleteChapter(id: string) {
    const res = await fetch(`/api/courses?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setChapters((prev) => prev.filter((c) => c.id !== id));
    }
  }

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
      setErrorMsg("Fichier trop volumineux (maximum 4 Mo). Utilisez un lien externe pour les fichiers lourds.");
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
      setErrorMsg("Saisissez le contenu de la fiche/note.");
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
          `Basé sur ${data.chaptersCount} chapitre(s) coché(s) comme fait(s)`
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Cours & Cahier de texte
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Organisez vos chapitres par matière, cochez ce qui a été fait, joignez des ressources et générez votre résumé hebdomadaire pour préparer les devoirs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* BOUTON ADMIN UNIQUEMENT : CRÉER RÉSUMÉ DEVOIR */}
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setSummaryModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold shadow-md shadow-amber-500/20 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Créer résumé devoir</span>
          </button>

          <button
            type="button"
            onClick={() => openNewChapterModal()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold shadow-lg shadow-[#143628]/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter un chapitre / cours</span>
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

      {/* INDICATEUR GLOBAL + FILTRE PAR MATIÈRE */}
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
          {totalCompleted} fait(s) • {chapters.length - totalCompleted} à faire
        </div>
      </div>

      {/* LISTE DES MATIÈRES ET CHAPITRES */}
      {Object.keys(groupedChapters).length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#143628]">
            Aucun chapitre ou cours enregistré
          </h2>
          <p className="text-sm text-[#5C7469] max-w-md mx-auto mt-1 mb-6">
            Ajoutez vos chapitres par matière, cochez-les au fur et à mesure de votre avancement et joignez des ressources si besoin.
          </p>
          <button
            type="button"
            onClick={() => openNewChapterModal()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] text-white text-sm font-semibold hover:bg-[#1E4D3B] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter mon premier chapitre</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedChapters).map(([subj, list]) => {
            const doneCount = list.filter((c) => c.is_completed).length;
            const pct = Math.round((doneCount / list.length) * 100);

            return (
              <div
                key={subj}
                className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-4"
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

                <div className="space-y-3">
                  {list.map((ch) => {
                    const resCount = Array.isArray(ch.resources)
                      ? ch.resources.length
                      : 0;

                    return (
                      <div
                        key={ch.id}
                        className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          ch.is_completed
                            ? "bg-[#E6F2EC]/45 border-[#C6E0D3]"
                            : "bg-[#FAF9F5] border-[#E5DFD0]"
                        }`}
                      >
                        <div className="flex items-start gap-3.5 flex-1">
                          {/* CASE À COCHER FAIT / À FAIRE */}
                          <button
                            type="button"
                            onClick={() => handleToggleComplete(ch)}
                            title={
                              ch.is_completed
                                ? "Marquer comme à faire"
                                : "Cocher comme fait"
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
                              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-[#DFD8C8] text-[#143628]">
                                Chapitre {ch.chapter_number}
                              </span>

                              {ch.is_completed ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#143628] text-white">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Fait
                                  {ch.completed_at
                                    ? ` • ${new Date(
                                        ch.completed_at
                                      ).toLocaleDateString("fr-FR")}`
                                    : ""}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                                  <Clock className="w-3 h-3" />
                                  À faire
                                </span>
                              )}
                            </div>

                            <h3
                              className={`text-base font-bold ${
                                ch.is_completed
                                  ? "text-[#143628]"
                                  : "text-[#143628]"
                              }`}
                            >
                              {ch.title}
                            </h3>

                            {ch.description && (
                              <p className="text-xs text-[#4A6358] leading-relaxed whitespace-pre-line">
                                {ch.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* ACTIONS : RESSOURCES + MODIFIER + SUPPRIMER */}
                        <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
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
                        </div>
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
      {/* MODAL 1 : AJOUTER / MODIFIER UN CHAPITRE OU COURS                 */}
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
                    ? "Modifier le chapitre / cours"
                    : "Nouveau chapitre / cours"}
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
                    Titre du chapitre ou du cours *
                  </label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="ex: Les équations du second degré / Present Perfect"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                    Détails du cours / notions abordées
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Précisez ce qui a été étudié ou ce qui est prévu (formules, règles, exercices faits en classe)..."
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
                    Ce chapitre / cours est déjà FAIT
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
      {/* MODAL 2 : RESSOURCES DU CHAPITRE                                  */}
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

              {/* LISTE DES RESSOURCES EXISTANTES */}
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
                                      Télécharger ({resItem.fileName || "fichier"})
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

              {/* FORMULAIRE D'AJOUT D'UNE RESSOURCE */}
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
                    placeholder="ex: Fiche de cours PDF, Exercices corrigés, Vidéo explicative..."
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
                      {savingResource
                        ? "Ajout..."
                        : "Ajouter la ressource"}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* MODAL 3 : CRÉER RÉSUMÉ DEVOIR (IA - ADMIN UNIQUEMENT)             */}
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
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#143628]">
                      Créer résumé devoir (Espace Admin)
                    </h2>
                    <p className="text-xs text-[#5C7469]">
                      Génère un récapitulatif exact des cours cochés comme « Faits » pour préparer vos devoirs hebdomadaires.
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
                    Période des cours faits
                  </label>
                  <select
                    value={summaryPeriod}
                    onChange={(e) =>
                      setSummaryPeriod(e.target.value as "ALL" | "WEEK")
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                  >
                    <option value="ALL">Tous les chapitres cochés comme faits</option>
                    <option value="WEEK">Uniquement ceux validés cette semaine (7j)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                  Précision optionnelle (ex: classe, focus particulier)
                </label>
                <input
                  type="text"
                  value={summaryCustomNote}
                  onChange={(e) => setSummaryCustomNote(e.target.value)}
                  placeholder="ex: Pour préparer le devoir maison de vendredi..."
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
                    <span>Analyse des cours faits en cours...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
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

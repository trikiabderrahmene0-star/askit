"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Paperclip,
  Upload,
  Link2,
  FileText,
  Download,
  ExternalLink,
  X,
} from "lucide-react";
import type { CourseChapter } from "@/lib/courses";

interface StudentCoursesClientProps {
  initialChapters: CourseChapter[];
}

export default function StudentCoursesClient({
  initialChapters,
}: StudentCoursesClientProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "DONE" | "UPCOMING"
  >("ALL");
  const [activeChapter, setActiveChapter] = useState<CourseChapter | null>(
    null
  );

  const subjects = useMemo(() => {
    return Array.from(
      new Set(initialChapters.map((c) => c.subject).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "fr"));
  }, [initialChapters]);

  const groupedBySubject = useMemo(() => {
    const filtered = initialChapters.filter((ch) => {
      if (selectedSubject !== "ALL" && ch.subject !== selectedSubject) {
        return false;
      }
      if (statusFilter === "DONE" && !ch.is_completed) return false;
      if (statusFilter === "UPCOMING" && ch.is_completed) return false;
      return true;
    });

    const map: Record<string, CourseChapter[]> = {};
    for (const ch of filtered) {
      if (!map[ch.subject]) map[ch.subject] = [];
      map[ch.subject].push(ch);
    }
    for (const subj of Object.keys(map)) {
      map[subj].sort((a, b) => a.chapter_number - b.chapter_number);
    }
    return map;
  }, [initialChapters, selectedSubject, statusFilter]);

  return (
    <div className="space-y-8 pb-16">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
          Mes Cours & Cahier de texte
        </h1>
        <p className="text-sm text-[#5C7469] mt-1">
          Retrouvez par matière les chapitres déjà étudiés en classe, les cours à venir ainsi que les ressources partagées.
        </p>
      </div>

      {/* FILTRES PAR MATIÈRE ET STATUT */}
      <div className="bg-white p-4 rounded-2xl border border-[#E5DFD0] shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedSubject("ALL")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              selectedSubject === "ALL"
                ? "bg-[#143628] text-white"
                : "bg-[#FAF9F5] text-[#143628] hover:bg-[#EFECE2]"
            }`}
          >
            Toutes les matières
          </button>

          {subjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => setSelectedSubject(subj)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedSubject === subj
                  ? "bg-[#143628] text-white"
                  : "bg-[#FAF9F5] text-[#143628] hover:bg-[#EFECE2]"
              }`}
            >
              {subj}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFECE2]">
          {[
            { id: "ALL", label: "Tout afficher" },
            { id: "DONE", label: "Cours faits" },
            { id: "UPCOMING", label: "Cours à venir" },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() =>
                setStatusFilter(st.id as "ALL" | "DONE" | "UPCOMING")
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                statusFilter === st.id
                  ? "bg-[#E6F2EC] text-[#143628] border border-[#2D6A4F]/40"
                  : "text-[#5C7469] hover:bg-[#FAF9F5]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* CONTENU SÉPARÉ PAR MATIÈRE */}
      {Object.keys(groupedBySubject).length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#143628]">
            Aucun cours disponible pour ce filtre
          </h2>
          <p className="text-sm text-[#5C7469] mt-1">
            Vos professeurs publieront ici les chapitres faits et à venir par matière.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedBySubject).map(([subj, list]) => {
            const doneList = list.filter((c) => c.is_completed);
            const upcomingList = list.filter((c) => !c.is_completed);

            return (
              <div
                key={subj}
                className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE2] pb-3">
                  <span className="px-3.5 py-1.5 rounded-xl bg-[#143628] text-white text-sm font-bold">
                    {subj}
                  </span>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628]">
                      {doneList.length} fait(s)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900">
                      {upcomingList.length} à venir
                    </span>
                  </div>
                </div>

                {/* COURS FAITS */}
                {doneList.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Cours faits</span>
                    </h3>

                    <div className="space-y-2.5">
                      {doneList.map((ch) => {
                        const hasResources =
                          Array.isArray(ch.resources) &&
                          ch.resources.length > 0;
                        return (
                          <div
                            key={ch.id}
                            className="p-4 rounded-2xl bg-[#E6F2EC]/50 border border-[#C6E0D3] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white text-[#143628]">
                                  Chapitre {ch.chapter_number}
                                </span>
                                {ch.completed_at && (
                                  <span className="text-[11px] text-[#4A6358]">
                                    Terminé le{" "}
                                    {new Date(
                                      ch.completed_at
                                    ).toLocaleDateString("fr-FR")}
                                  </span>
                                )}
                              </div>
                              <h4 className="text-base font-bold text-[#143628]">
                                {ch.title}
                              </h4>
                              {ch.description && (
                                <p className="text-xs text-[#4A6358] leading-relaxed whitespace-pre-line">
                                  {ch.description}
                                </p>
                              )}
                            </div>

                            {hasResources && (
                              <button
                                type="button"
                                onClick={() => setActiveChapter(ch)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition cursor-pointer shrink-0 self-start sm:self-center"
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                                <span>
                                  Ressources ({ch.resources.length})
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* COURS À VENIR */}
                {upcomingList.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      <span>Cours à venir</span>
                    </h3>

                    <div className="space-y-2.5">
                      {upcomingList.map((ch) => {
                        const hasResources =
                          Array.isArray(ch.resources) &&
                          ch.resources.length > 0;
                        return (
                          <div
                            key={ch.id}
                            className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-[#DFD8C8] text-[#143628]">
                                Chapitre {ch.chapter_number} • À venir
                              </span>
                              <h4 className="text-base font-bold text-[#143628]">
                                {ch.title}
                              </h4>
                              {ch.description && (
                                <p className="text-xs text-[#5C7469] leading-relaxed whitespace-pre-line">
                                  {ch.description}
                                </p>
                              )}
                            </div>

                            {hasResources && (
                              <button
                                type="button"
                                onClick={() => setActiveChapter(ch)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold transition cursor-pointer shrink-0 self-start sm:self-center"
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                                <span>
                                  Ressources ({ch.resources.length})
                                </span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL LECTURE / TÉLÉCHARGEMENT DES RESSOURCES DU CHAPITRE */}
      <AnimatePresence>
        {activeChapter && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#E5DFD0] w-full max-w-xl max-h-[85vh] overflow-y-auto p-6 sm:p-7 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                    {activeChapter.subject} • Chapitre{" "}
                    {activeChapter.chapter_number}
                  </span>
                  <h2 className="text-lg font-bold text-[#143628]">
                    Ressources — {activeChapter.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveChapter(null)}
                  className="p-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] text-[#143628] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                {(activeChapter.resources || []).map((resItem) => (
                  <div
                    key={resItem.id}
                    className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      {resItem.type === "FILE" ? (
                        <Upload className="w-4 h-4 text-[#2D6A4F]" />
                      ) : resItem.type === "LINK" ? (
                        <Link2 className="w-4 h-4 text-[#2D6A4F]" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#2D6A4F]" />
                      )}
                      <h3 className="text-sm font-bold text-[#143628]">
                        {resItem.title}
                      </h3>
                    </div>

                    {resItem.type === "NOTE" && resItem.content && (
                      <div className="p-3 rounded-xl bg-white border border-[#EFECE2] text-xs text-[#143628] leading-relaxed whitespace-pre-line">
                        {resItem.content}
                      </div>
                    )}

                    {resItem.url && (
                      <a
                        href={resItem.url}
                        download={
                          resItem.type === "FILE"
                            ? resItem.fileName || resItem.title
                            : undefined
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143628] text-white text-xs font-bold hover:bg-[#1E4D3B] transition"
                      >
                        {resItem.type === "FILE" ? (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              Télécharger le document (
                              {resItem.fileName || "fichier"})
                            </span>
                          </>
                        ) : (
                          <>
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Consulter la ressource</span>
                          </>
                        )}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

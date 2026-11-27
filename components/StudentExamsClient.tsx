"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  Play,
  RotateCcw,
  Calendar,
  Award,
  Lock,
  AlertTriangle,
  Search,
  BookOpen,
  ArrowRight,
  X,
  Send,
} from "lucide-react";

export type ExamStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";
import SubjectSelect from "@/components/SubjectSelect";

export interface StudentExamItem {
  id: string;
  title: string;
  subject: string;
  difficulty: string;
  grading_mode: string;
  coefficient: number;
  timer_mode: "NONE" | "GLOBAL" | "PER_QUESTION" | string;
  timer_value: number;
  result_release: "IMMEDIATE" | "DEFERRED" | string;
  due_date: string | null;
  questions_count: number;
  status: ExamStatus;
  // Si IN_PROGRESS
  answered_count?: number;
  seconds_left?: number;
  // Si COMPLETED
  score?: number | null;
  max_score?: number | null;
  submitted_at?: string | null;
  created_at: string;
}

interface StudentExamsClientProps {
  exams: StudentExamItem[];
}

function formatSeconds(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} min ${s < 10 ? "0" : ""}${s} s`;
}

export default function StudentExamsClient({ exams }: StudentExamsClientProps) {
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<"ALL" | ExamStatus>("ALL");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modale de confirmation avant lancement d'un examen (déclenchement chrono strict)
  const [confirmExam, setConfirmExam] = useState<StudentExamItem | null>(null);

  // Compteurs par statut
  const counts = useMemo(() => {
    return {
      ALL: exams.length,
      TODO: exams.filter((e) => e.status === "TODO").length,
      IN_PROGRESS: exams.filter((e) => e.status === "IN_PROGRESS").length,
      COMPLETED: exams.filter((e) => e.status === "COMPLETED").length,
    };
  }, [exams]);

  // Liste des matières
  const subjects = useMemo(() => {
    const set = new Set<string>();
    exams.forEach((e) => {
      if (e.subject) set.add(e.subject);
    });
    return Array.from(set);
  }, [exams]);

  // Filtrage combiné
  const filteredExams = useMemo(() => {
    return exams.filter((exam) => {
      if (statusFilter !== "ALL" && exam.status !== statusFilter) return false;
      if (subjectFilter !== "ALL" && exam.subject !== subjectFilter) {
        return false;
      }
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchTitle = exam.title.toLowerCase().includes(q);
        const matchSubj = exam.subject.toLowerCase().includes(q);
        if (!matchTitle && !matchSubj) return false;
      }
      return true;
    });
  }, [exams, statusFilter, subjectFilter, searchQuery]);

  function handleStartConfirmed() {
    if (!confirmExam) return;
    const targetId = confirmExam.id;
    setConfirmExam(null);
    router.push(`/eleve/session/${targetId}`);
  }

  return (
    <div className="space-y-8 pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Sessions d&apos;examen
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Évaluations officielles notées, chronométrées et synchronisées directement avec ton bulletin.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
            {counts.TODO + counts.IN_PROGRESS} à passer
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#E6F2EC] border border-[#C6E0D3] text-xs font-bold text-[#143628]">
            {counts.COMPLETED} terminé{counts.COMPLETED > 1 ? "s" : ""}
          </div>
        </div>
      </div>

      {/* Bandeau règles officielles d'examen */}
      <div className="p-4 rounded-2xl bg-[#E6F2EC] border border-[#C6E0D3] flex flex-wrap items-center gap-4 text-xs text-[#143628]">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="w-4 h-4 text-[#2D6A4F] shrink-0" />
          <span>Règlement d&apos;examen :</span>
        </div>
        <span>• Tentative unique par session</span>
        <span>• Chronomètre strict dès le démarrage</span>
        <span>• Sauvegarde anti-coupure et envoi automatique à la fin du temps</span>
      </div>

      {/* =====================================================================
          ONGLETS DE STATUT (À FAIRE / EN COURS / TERMINÉ) + FILTRES
         ===================================================================== */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs space-y-4">
        {/* Onglets de statut */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "ALL", label: "Tous", count: counts.ALL },
            { id: "TODO", label: "À faire", count: counts.TODO },
            { id: "IN_PROGRESS", label: "En cours", count: counts.IN_PROGRESS },
            { id: "COMPLETED", label: "Terminé", count: counts.COMPLETED },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as "ALL" | ExamStatus)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer flex items-center gap-2 ${
                  active
                    ? "bg-[#143628] text-white border-[#143628] shadow-2xs"
                    : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:bg-[#F1ECE0]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white text-[#5C7469] border border-[#DFD8C8]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Recherche + Filtre Matière */}
        <div className="pt-3 border-t border-[#EFECE2] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un examen par titre ou matière..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
            />
          </div>

          <div className="relative">
            <BookOpen className="w-3.5 h-3.5 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-semibold text-[#143628]"
            >
              <option value="ALL">Toutes les matières</option>
              {subjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* =====================================================================
          LISTE DES EXAMENS
         ===================================================================== */}
      {filteredExams.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#143628]">
            Aucune session d&apos;examen dans cette catégorie
          </h2>
          <p className="text-sm text-[#5C7469] max-w-md mx-auto">
            {exams.length === 0
              ? "Ton professeur n'a pas encore programmé d'examen pour ta classe."
              : "Aucun examen ne correspond aux filtres sélectionnés."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredExams.map((exam, idx) => {
            const isTodo = exam.status === "TODO";
            const isInProgress = exam.status === "IN_PROGRESS";
            const isCompleted = exam.status === "COMPLETED";

            return (
              <motion.div
                key={exam.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-5 transition ${
                  isInProgress
                    ? "border-blue-300 ring-1 ring-blue-100"
                    : isTodo
                    ? "border-[#E5DFD0] hover:border-[#2D6A4F] hover:shadow-md"
                    : "border-emerald-200 bg-white/95"
                }`}
              >
                <div className="space-y-3">
                  {/* Matière + Badge Statut */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
                      {exam.subject}
                    </span>

                    {isTodo && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        <span>À faire</span>
                      </span>
                    )}

                    {isInProgress && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                        <RotateCcw className="w-3 h-3" />
                        <span>En cours</span>
                      </span>
                    )}

                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Terminé</span>
                      </span>
                    )}
                  </div>

                  {/* Titre */}
                  <h2 className="text-lg font-bold text-[#143628] line-clamp-2">
                    {exam.title}
                  </h2>

                  {/* Métadonnées examen */}
                  <div className="flex flex-wrap gap-2 text-xs text-[#4A6358]">
                    <span className="px-2.5 py-1 rounded-md bg-[#FAF9F5] border border-[#EFECE2] font-semibold">
                      Coeff. {exam.coefficient}
                    </span>

                    <span className="px-2.5 py-1 rounded-md bg-[#FAF9F5] border border-[#EFECE2]">
                      {exam.questions_count} question(s)
                    </span>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F5] border border-[#EFECE2]">
                      <Clock className="w-3 h-3 text-[#2D6A4F]" />
                      {exam.timer_mode === "NONE"
                        ? "Sans limite"
                        : exam.timer_mode === "GLOBAL"
                        ? `${exam.timer_value} min strict`
                        : `${exam.timer_value}s / quest.`}
                    </span>
                  </div>

                  {/* Date limite ou suivi d'avancement / résultat */}
                  {isTodo && (
                    <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#EFECE2] text-xs text-[#5C7469] flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        Date limite :{" "}
                        <strong className="text-[#143628]">
                          {exam.due_date
                            ? new Date(exam.due_date).toLocaleDateString(
                                "fr-FR",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                }
                              )
                            : "Dès que possible"}
                        </strong>
                      </span>
                    </div>
                  )}

                  {isInProgress && (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
                      <p className="font-bold">
                        Copie sauvegardée automatiquement
                      </p>
                      <p className="text-[11px]">
                        Progression : {exam.answered_count || 0} /{" "}
                        {exam.questions_count} question(s) répondue(s)
                        {exam.seconds_left && exam.seconds_left > 0
                          ? ` • Temps restant : ${formatSeconds(
                              exam.seconds_left
                            )}`
                          : ""}
                      </p>
                    </div>
                  )}

                  {isCompleted && (
                    <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5DFD0] flex items-center justify-between text-xs">
                      {exam.result_release === "IMMEDIATE" &&
                      exam.score !== null &&
                      exam.score !== undefined ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#2D6A4F]">
                            <Award className="w-4 h-4" />
                            <span>Note bulletin</span>
                          </span>
                          <span className="text-sm font-extrabold text-[#143628]">
                            {exam.score} / {exam.max_score}
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Copie transmise — note en attente de publication
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Bouton d'action selon statut */}
                {isTodo && (
                  <button
                    type="button"
                    onClick={() => setConfirmExam(exam)}
                    className="w-full py-3 px-4 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-bold shadow-sm shadow-[#143628]/20 flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Démarrer l&apos;examen</span>
                  </button>
                )}

                {isInProgress && (
                  <Link
                    href={`/eleve/session/${exam.id}`}
                    className="w-full py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reprendre ma copie</span>
                  </Link>
                )}

                {isCompleted && (
                  <Link
                    href={`/eleve/session/${exam.id}`}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#FAF9F5] hover:bg-[#E6F2EC] border border-[#DFD8C8] text-[#143628] text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <span>Consulter le récapitulatif</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          MODALE DE CONFIRMATION AVANT DÉCLENCHEMENT DU CHRONOMÈTRE STRICT
         ===================================================================== */}
      <AnimatePresence>
        {confirmExam && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-lg w-full shadow-2xl overflow-hidden"
            >
              <div className="p-5 sm:p-6 border-b border-[#EFECE2] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#143628]">
                      Prêt à démarrer l&apos;examen ?
                    </h3>
                    <p className="text-xs text-[#5C7469]">
                      {confirmExam.subject} • Coeff. {confirmExam.coefficient}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmExam(null)}
                  className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4 text-sm text-[#143628]">
                <p className="font-bold text-base">{confirmExam.title}</p>

                <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] space-y-2 text-xs text-[#4A6358]">
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#2D6A4F] shrink-0" />
                    <span>
                      <strong>Chronomètre strict :</strong>{" "}
                      {confirmExam.timer_mode === "NONE"
                        ? "Pas de limite de temps sur cette épreuve."
                        : confirmExam.timer_mode === "GLOBAL"
                        ? `Le compte à rebours de ${confirmExam.timer_value} minutes démarre immédiatement.`
                        : `Chaque question est limitée à ${confirmExam.timer_value} secondes.`}
                    </span>
                  </p>

                  <p className="flex items-center gap-2">
                    <Send className="w-4 h-4 text-[#2D6A4F] shrink-0" />
                    <span>
                      <strong>Soumission automatique :</strong> À la fin du temps imparti, ta copie est envoyée automatiquement au professeur et ta note est enregistrée.
                    </span>
                  </p>

                  <p className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#2D6A4F] shrink-0" />
                    <span>
                      <strong>Tentative unique :</strong> Tu ne pourras pas repasser cet examen une fois validé.
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-5 border-t border-[#EFECE2] bg-[#FAF9F5] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmExam(null)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628] cursor-pointer"
                >
                  Pas encore
                </button>
                <button
                  type="button"
                  onClick={handleStartConfirmed}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Commencer maintenant</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
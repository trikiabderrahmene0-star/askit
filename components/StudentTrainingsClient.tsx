"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  GraduationCap,
  Search,
  Clock,
  CheckCircle2,
  RotateCcw,
  Play,
  Trophy,
  BookOpen,
  ShieldCheck,
  Filter,
} from "lucide-react";

export interface StudentTrainingItem {
  id: string;
  title: string;
  subject: string;
  difficulty: string;
  exercise_type: string;
  grading_mode: string;
  timer_mode: string;
  timer_value: number;
  result_release: string;
  questions_count: number;
  attempts_count: number;
  best_score: number | null;
  best_max_score: number | null;
  created_at: string;
}

interface StudentTrainingsClientProps {
  trainings: StudentTrainingItem[];
}

export default function StudentTrainingsClient({
  trainings,
}: StudentTrainingsClientProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Extraction dynamique des matières disponibles avec compteur
  const subjectsList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of trainings) {
      const subj = item.subject?.trim() || "Général";
      counts.set(subj, (counts.get(subj) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [trainings]);

  // Filtrage combiné par matière, difficulté et recherche
  const filteredTrainings = useMemo(() => {
    return trainings.filter((t) => {
      if (selectedSubject !== "ALL" && t.subject !== selectedSubject) {
        return false;
      }
      if (
        selectedDifficulty !== "ALL" &&
        t.difficulty.toLowerCase() !== selectedDifficulty.toLowerCase()
      ) {
        return false;
      }
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchSubject = t.subject.toLowerCase().includes(q);
        if (!matchTitle && !matchSubject) return false;
      }
      return true;
    });
  }, [trainings, selectedSubject, selectedDifficulty, searchQuery]);

  const completedSessionsCount = useMemo(
    () => trainings.filter((t) => t.attempts_count > 0).length,
    [trainings]
  );

  return (
    <div className="space-y-8 pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            S&apos;entraîner
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Exerce-toi à ton rythme sur les QCM et activités interactives publiés par ton professeur.
          </p>
        </div>

        <div className="px-4 py-2.5 rounded-2xl bg-white border border-[#E5DFD0] flex items-center gap-3 shadow-2xs">
          <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <span className="block text-[11px] text-[#5C7469]">
              Sessions pratiquées
            </span>
            <span className="text-sm font-extrabold text-[#143628]">
              {completedSessionsCount} / {trainings.length}
            </span>
          </div>
        </div>
      </div>

      {/* Bandeau rassurant : entraînement libre sans impact sur la moyenne */}
      <div className="p-4 rounded-2xl bg-[#E6F2EC] border border-[#C6E0D3] flex flex-wrap items-center gap-3 text-xs text-[#143628]">
        <div className="flex items-center gap-2 font-bold">
          <ShieldCheck className="w-4 h-4 text-[#2D6A4F] shrink-0" />
          <span>Mode Entraînement libre :</span>
        </div>
        <span>
          Tu peux refaire chaque session autant de fois que tu le souhaites pour progresser — tes essais n&apos;ont aucun impact sur ta moyenne scolaire.
        </span>
      </div>

      {/* =====================================================================
          BARRE DE FILTRES PAR MATIÈRE & RECHERCHE
         ===================================================================== */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs space-y-4">
        {/* Pastilles de matières */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C7469] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#2D6A4F]" />
            Filtrer par matière
          </span>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedSubject("ALL")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedSubject === "ALL"
                  ? "bg-[#143628] text-white border-[#143628] shadow-2xs"
                  : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:bg-[#F1ECE0]"
              }`}
            >
              Toutes les matières ({trainings.length})
            </button>

            {subjectsList.map((subj) => {
              const active = selectedSubject === subj.name;
              return (
                <button
                  key={subj.name}
                  type="button"
                  onClick={() => setSelectedSubject(subj.name)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? "bg-[#143628] text-white border-[#143628] shadow-2xs"
                      : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:bg-[#F1ECE0]"
                  }`}
                >
                  {subj.name} ({subj.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Recherche + Filtre difficulté */}
        <div className="pt-3 border-t border-[#EFECE2] grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un entraînement par titre ou thème..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
            />
          </div>

          <div className="relative">
            <Filter className="w-3.5 h-3.5 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-semibold text-[#143628]"
            >
              <option value="ALL">Tous les niveaux</option>
              <option value="Facile">Facile</option>
              <option value="Intermédiaire">Intermédiaire</option>
              <option value="Difficile">Difficile</option>
              <option value="Adaptatif">Adaptatif</option>
            </select>
          </div>
        </div>
      </div>

      {/* =====================================================================
          GRILLE DES SESSIONS D'ENTRAÎNEMENT
         ===================================================================== */}
      {filteredTrainings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#143628]">
            Aucun entraînement trouvé
          </h2>
          <p className="text-sm text-[#5C7469] max-w-md mx-auto">
            {trainings.length === 0
              ? "Ton professeur n'a pas encore publié de session d'entraînement pour ta classe."
              : "Aucune session ne correspond à ces filtres. Essaie d'afficher toutes les matières."}
          </p>
          {selectedSubject !== "ALL" && (
            <button
              type="button"
              onClick={() => {
                setSelectedSubject("ALL");
                setSelectedDifficulty("ALL");
                setSearchQuery("");
              }}
              className="px-4 py-2 rounded-xl bg-[#143628] text-white text-xs font-semibold cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredTrainings.map((item, idx) => {
            const hasAttempted = item.attempts_count > 0;

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs hover:shadow-md hover:border-[#2D6A4F] transition flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  {/* Ligne supérieure : Matière + Statut / Difficulté */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
                      {item.subject}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-[#F7F4EB] text-[#5C7469] text-[11px] font-semibold">
                        {item.difficulty}
                      </span>
                      {!hasAttempted && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                          Nouveau
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Titre */}
                  <h2 className="text-lg font-bold text-[#143628] line-clamp-2">
                    {item.title}
                  </h2>

                  {/* Caractéristiques de la session */}
                  <div className="flex flex-wrap gap-2 text-xs text-[#4A6358]">
                    <span className="px-2.5 py-1 rounded-md bg-[#FAF9F5] border border-[#EFECE2]">
                      {item.questions_count} question(s)
                    </span>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F5] border border-[#EFECE2]">
                      <Clock className="w-3 h-3 text-[#2D6A4F]" />
                      {item.timer_mode === "NONE"
                        ? "Temps libre"
                        : item.timer_mode === "GLOBAL"
                        ? `${item.timer_value} min`
                        : `${item.timer_value}s / quest.`}
                    </span>

                    <span className="px-2.5 py-1 rounded-md bg-[#FAF9F5] border border-[#EFECE2]">
                      {item.result_release === "IMMEDIATE"
                        ? "Correction immédiate"
                        : "Correction fin de session"}
                    </span>
                  </div>

                  {/* Bloc progression personnelle */}
                  {hasAttempted && (
                    <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5DFD0] flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#2D6A4F] font-semibold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {item.attempts_count} essai
                          {item.attempts_count > 1 ? "s" : ""} effectué
                          {item.attempts_count > 1 ? "s" : ""}
                        </span>
                      </span>

                      {item.best_score !== null &&
                        item.best_max_score !== null && (
                          <span className="font-extrabold text-[#143628]">
                            Meilleur : {item.best_score} / {item.best_max_score}
                          </span>
                        )}
                    </div>
                  )}
                </div>

                {/* Bouton d'action */}
                <Link
                  href={`/eleve/session/${item.id}`}
                  className={`w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                    hasAttempted
                      ? "bg-[#E6F2EC] hover:bg-[#143628] text-[#143628] hover:text-white border border-[#C6E0D3]"
                      : "bg-[#143628] hover:bg-[#1E4D3B] text-white shadow-sm shadow-[#143628]/15"
                  }`}
                >
                  {hasAttempted ? (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      <span>Refaire l&apos;entraînement</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Démarrer l&apos;entraînement</span>
                    </>
                  )}
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
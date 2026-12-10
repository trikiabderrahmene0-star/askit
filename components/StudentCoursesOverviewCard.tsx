"use client";

import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowRight,
  CheckSquare,
} from "lucide-react";
import type { CourseChapter } from "@/lib/courses";

interface StudentCoursesOverviewCardProps {
  chapters: CourseChapter[];
}

interface DoneItem {
  key: string;
  kind: "CHAPTER" | "POINT";
  subject: string;
  chapterNumber: number;
  chapterTitle: string;
  title: string;
  details?: string;
  sortDate: number;
}

export default function StudentCoursesOverviewCard({
  chapters,
}: StudentCoursesOverviewCardProps) {
  const normalized = chapters.map((c) => ({
    ...c,
    points: Array.isArray(c.points) ? c.points : [],
  }));

  // Construire la liste des éléments faits :
  // 1) Les chapitres entièrement terminés
  // 2) Les points de cours cochés comme faits dans les chapitres en cours
  const doneItems: DoneItem[] = [];

  for (const ch of normalized) {
    if (ch.is_completed) {
      doneItems.push({
        key: `ch_${ch.id}`,
        kind: "CHAPTER",
        subject: ch.subject,
        chapterNumber: ch.chapter_number,
        chapterTitle: ch.title,
        title: ch.title,
        details:
          ch.points.length > 0
            ? `Chapitre complet (${ch.points.length} point${
                ch.points.length > 1 ? "s" : ""
              })`
            : "Chapitre terminé",
        sortDate: ch.completed_at ? Date.parse(ch.completed_at) || 0 : 0,
      });
    } else {
      const completedPts = ch.points.filter((p) => p.is_completed);
      for (const pt of completedPts) {
        doneItems.push({
          key: `pt_${ch.id}_${pt.id}`,
          kind: "POINT",
          subject: ch.subject,
          chapterNumber: ch.chapter_number,
          chapterTitle: ch.title,
          title: pt.title,
          details: pt.details || undefined,
          sortDate: pt.completed_at ? Date.parse(pt.completed_at) || 0 : 0,
        });
      }
    }
  }

  // Trier les plus récents en premier
  doneItems.sort((a, b) => b.sortDate - a.sortDate);

  const upcomingChapters = normalized.filter((c) => !c.is_completed);

  return (
    <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE2] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#143628]">
              Aperçu des cours — Faits & À venir
            </h2>
            <p className="text-xs text-[#5C7469]">
              Retrouvez les chapitres et points déjà vus en classe ainsi que les prochains cours.
            </p>
          </div>
        </div>

        <Link
          href="/eleve/cours"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition"
        >
          <span>Voir tous mes cours</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {normalized.length === 0 ? (
        <p className="text-xs text-[#5C7469] p-5 text-center bg-[#FAF9F5] rounded-2xl border border-dashed border-[#DFD8C8]">
          Aucun chapitre publié pour le moment. Vos cours faits et à venir apparaîtront ici.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* COLONNE 1 : COURS & POINTS FAITS */}
          <div className="p-4 rounded-2xl bg-[#E6F2EC]/45 border border-[#C6E0D3] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143628]">
                <CheckCircle2 className="w-4 h-4 text-[#2D6A4F]" />
                <span>Cours & points faits ({doneItems.length})</span>
              </span>
            </div>

            {doneItems.length === 0 ? (
              <p className="text-xs text-[#5C7469] py-2">
                Aucun chapitre ni point de cours terminé pour l&apos;instant.
              </p>
            ) : (
              <div className="space-y-2">
                {doneItems.slice(0, 6).map((item) => (
                  <div
                    key={item.key}
                    className="p-3 rounded-xl bg-white border border-[#C6E0D3] flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#143628] text-white">
                          {item.subject}
                        </span>
                        <span className="text-[11px] font-semibold text-[#5C7469]">
                          Chap. {item.chapterNumber}
                          {item.kind === "POINT" ? ` • ${item.chapterTitle}` : ""}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm font-bold text-[#143628] leading-snug">
                        {item.title}
                      </p>

                      {item.details && (
                        <p className="text-[11px] text-[#4A6358] line-clamp-1">
                          {item.details}
                        </p>
                      )}
                    </div>

                    {item.kind === "CHAPTER" ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" />
                    ) : (
                      <CheckSquare className="w-4 h-4 text-[#2D6A4F] shrink-0 mt-0.5" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* COLONNE 2 : COURS À VENIR */}
          <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                <Clock className="w-4 h-4 text-amber-700" />
                <span>Cours à venir ({upcomingChapters.length})</span>
              </span>
            </div>

            {upcomingChapters.length === 0 ? (
              <p className="text-xs text-[#2D6A4F] py-2 font-medium">
                Tous les chapitres prévus ont été complétés !
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingChapters.slice(0, 5).map((ch) => {
                  const donePts = ch.points.filter((p) => p.is_completed).length;
                  const nextPoint = ch.points.find((p) => !p.is_completed);

                  return (
                    <div
                      key={ch.id}
                      className="p-3 rounded-xl bg-white border border-[#DFD8C8] flex items-start justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                            {ch.subject}
                          </span>
                          <span className="text-[11px] font-semibold text-[#5C7469]">
                            Chap. {ch.chapter_number}
                          </span>
                          {ch.points.length > 0 && (
                            <span className="text-[10px] font-bold text-[#2D6A4F]">
                              • {donePts}/{ch.points.length} fait{donePts > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm font-bold text-[#143628] truncate">
                          {ch.title}
                        </p>

                        {nextPoint && (
                          <p className="text-[11px] text-[#5C7469] truncate">
                            Prochain point : {nextPoint.title}
                          </p>
                        )}
                      </div>

                      <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

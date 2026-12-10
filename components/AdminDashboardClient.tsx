"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  FileText,
  BookOpen,
  Clock,
  CheckCircle2,
  ArrowRight,
  Inbox,
  ExternalLink,
  Check,
  GraduationCap,
  ListChecks,
} from "lucide-react";

export interface StudentAverageRow {
  id: string;
  name: string;
  className?: string;
  average20: number | null;
  gradedCount: number;
}

export interface SubjectCourseOverview {
  subject: string;
  doneChaptersCount: number;
  totalChaptersCount: number;
  donePointsCount: number;
  totalPointsCount: number;
  upcomingChapters: Array<{
    id: string;
    chapter_number: number;
    title: string;
    upcomingPoints: string[];
  }>;
  recentDoneChapters: Array<{
    id: string;
    chapter_number: number;
    title: string;
  }>;
}

export interface RecentUnreadSubmission {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  subject: string;
  studentName: string;
  submittedAt: string;
  scoreLabel?: string | null;
}

interface AdminDashboardClientProps {
  adminName: string;
  studentsCount: number;
  examsCount: number;
  upcomingCoursesCount: number;
  studentAverages: StudentAverageRow[];
  coursesBySubject: SubjectCourseOverview[];
  recentSubmissions: RecentUnreadSubmission[];
  dbOpenedIds: string[];
}

const LOCAL_STORAGE_KEY = "askit_admin_opened_submissions_v1";

function formatRelativeFrench(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return "Hier";
  if (diffD < 7) return `Il y a ${diffD} jours`;
  return new Date(ts).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

export default function AdminDashboardClient({
  adminName,
  studentsCount,
  examsCount,
  upcomingCoursesCount,
  studentAverages,
  coursesBySubject,
  recentSubmissions,
  dbOpenedIds,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [openedSet, setOpenedSet] = useState<Set<string>>(
    () => new Set(dbOpenedIds)
  );
  const [selectedCourseSubject, setSelectedCourseSubject] =
    useState<string>("ALL");

  // Synchroniser aussi avec localStorage pour un retour instantané
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setOpenedSet((prev) => {
            const next = new Set(prev);
            for (const id of parsed) next.add(String(id));
            return next;
          });
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const unreadSubmissions = useMemo(
    () => recentSubmissions.filter((sub) => !openedSet.has(sub.id)),
    [recentSubmissions, openedSet]
  );

  async function markSubmissionsAsOpened(ids: string[]) {
    if (ids.length === 0) return;

    setOpenedSet((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      try {
        window.localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify(Array.from(next))
        );
      } catch {
        // ignore
      }
      return next;
    });

    try {
      await fetch("/api/admin/opened-submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionIds: ids }),
      });
    } catch {
      // ignore
    }
  }

  async function handleOpenSubmission(sub: RecentUnreadSubmission) {
    await markSubmissionsAsOpened([sub.id]);
    router.push(sub.assessmentId ? `/admin/examens/${sub.assessmentId}/copies` : "/admin/examens");
  }

  const displayedSubjects = useMemo(() => {
    if (selectedCourseSubject === "ALL") return coursesBySubject;
    return coursesBySubject.filter((c) => c.subject === selectedCourseSubject);
  }, [coursesBySubject, selectedCourseSubject]);

  return (
    <div className="space-y-8 pb-16">
      {/* EN-TÊTE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Bonjour, {adminName}
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Suivi de vos élèves, des copies récemment rendues et de l&apos;avancement de vos cours par matière.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/cours"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] border border-[#2D6A4F]/30 text-xs sm:text-sm font-bold transition"
          >
            <BookOpen className="w-4 h-4" />
            <span>Cahier de texte</span>
          </Link>
          <Link
            href="/admin/examens"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-semibold shadow-sm transition"
          >
            <FileText className="w-4 h-4" />
            <span>Examens & Entraînements</span>
          </Link>
        </div>
      </div>

      {/* INDICATEURS CLÉS (SANS TAUX DE RÉUSSITE) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
              Copies non ouvertes
            </p>
            <p className="text-3xl font-extrabold text-[#143628] mt-1">
              {unreadSubmissions.length}
            </p>
            <p className="text-xs text-[#6B8277] mt-1">
              Rendus récents à consulter
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <Inbox className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
              Chapitres à venir
            </p>
            <p className="text-3xl font-extrabold text-[#143628] mt-1">
              {upcomingCoursesCount}
            </p>
            <p className="text-xs text-[#6B8277] mt-1">
              Toutes matières confondues
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
              Élèves inscrits
            </p>
            <p className="text-3xl font-extrabold text-[#143628] mt-1">
              {studentsCount}
            </p>
            <p className="text-xs text-[#6B8277] mt-1">
              {examsCount} évaluation(s) créée(s)
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-[#143628] flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* BLOC 1 : EXAMENS RENDUS RÉCEMMENT (NON OUVERTS UNIQUEMENT)        */}
      {/* ================================================================= */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE2] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <Inbox className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#143628]">
                  Examens rendus récemment
                </h2>
                {unreadSubmissions.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-xs font-bold">
                    {unreadSubmissions.length} non ouvert
                    {unreadSubmissions.length > 1 ? "s" : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C7469]">
                Affiche uniquement les copies rendues ces derniers jours que vous n&apos;avez pas encore ouvertes.
              </p>
            </div>
          </div>

          {unreadSubmissions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                markSubmissionsAsOpened(unreadSubmissions.map((s) => s.id))
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] border border-[#DFD8C8] text-xs font-bold text-[#143628] transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Tout marquer comme ouvert</span>
            </button>
          )}
        </div>

        {unreadSubmissions.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center space-y-1">
            <p className="text-sm font-bold text-[#143628]">
              Aucune nouvelle copie en attente
            </p>
            <p className="text-xs text-[#5C7469]">
              Tous les examens rendus récemment ont déjà été ouverts.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unreadSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] hover:border-[#2D6A4F]/50 transition flex items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#E6F2EC] text-[#143628] text-[11px] font-bold">
                      {sub.subject}
                    </span>
                    <span className="text-[11px] font-semibold text-amber-800">
                      {formatRelativeFrench(sub.submittedAt)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#143628] truncate">
                    {sub.studentName}
                  </p>
                  <p className="text-xs text-[#5C7469] truncate">
                    {sub.assessmentTitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenSubmission(sub)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition cursor-pointer shrink-0"
                >
                  <span>Ouvrir</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* BLOC 3 : MOYENNE PAR ÉLÈVE (REMPLACE MOYENNE PAR CLASSE & ÉVOLUTION)*/}
      {/* ================================================================= */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE2] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#143628]">
                Moyenne par élève
              </h2>
              <p className="text-xs text-[#5C7469]">
                Suivi individuel de la moyenne générale (sur 20) de chaque élève.
              </p>
            </div>
          </div>

          <Link
            href="/admin/eleves"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#EFECE2] border border-[#DFD8C8] text-xs font-bold text-[#143628] transition"
          >
            <span>Voir tous les élèves</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {studentAverages.length === 0 ? (
          <p className="text-xs text-[#5C7469] p-6 text-center bg-[#FAF9F5] rounded-2xl border border-dashed border-[#DFD8C8]">
            Aucun élève enregistré pour le moment.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {studentAverages.map((st) => {
              const avg = st.average20;
              const pct = avg !== null ? Math.min(100, Math.round((avg / 20) * 100)) : 0;
              const badgeColor =
                avg === null
                  ? "bg-[#EFECE2] text-[#5C7469]"
                  : avg >= 14
                  ? "bg-[#E6F2EC] text-[#143628]"
                  : avg >= 10
                  ? "bg-amber-100 text-amber-900"
                  : "bg-red-100 text-red-800";

              return (
                <div
                  key={st.id}
                  className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#143628] truncate">
                        {st.name}
                      </p>
                      <p className="text-[11px] text-[#5C7469]">
                        {st.className ? `${st.className} • ` : ""}
                        {st.gradedCount} devoir{st.gradedCount > 1 ? "s" : ""} noté
                        {st.gradedCount > 1 ? "s" : ""}
                      </p>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-xl text-xs sm:text-sm font-extrabold shrink-0 ${badgeColor}`}
                    >
                      {avg !== null ? `${avg.toFixed(1)} / 20` : "Pas encore noté"}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-[#E5DFD0] overflow-hidden">
                    <div
                      className="h-full bg-[#143628] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* BLOC 2 : APERÇU DES COURS PAR MATIÈRE (CONCENTRÉ SUR À VENIR)     */}
      {/* ================================================================= */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE2] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#143628]">
                Aperçu des cours par matière — À venir & Déjà faits
              </h2>
              <p className="text-xs text-[#5C7469]">
                Priorité sur les prochains chapitres et points de cours à traiter dans chaque matière.
              </p>
            </div>
          </div>

          <Link
            href="/admin/cours"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold transition"
          >
            <span>Gérer le cahier de texte</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Filtre rapide par matière */}
        {coursesBySubject.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCourseSubject("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                selectedCourseSubject === "ALL"
                  ? "bg-[#143628] text-white"
                  : "bg-[#FAF9F5] text-[#143628] hover:bg-[#EFECE2]"
              }`}
            >
              Toutes les matières
            </button>
            {coursesBySubject.map((item) => (
              <button
                key={item.subject}
                type="button"
                onClick={() => setSelectedCourseSubject(item.subject)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedCourseSubject === item.subject
                    ? "bg-[#143628] text-white"
                    : "bg-[#FAF9F5] text-[#143628] hover:bg-[#EFECE2]"
                }`}
              >
                {item.subject}
              </button>
            ))}
          </div>
        )}

        {displayedSubjects.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center space-y-2">
            <p className="text-sm font-bold text-[#143628]">
              Aucun chapitre renseigné pour le moment
            </p>
            <p className="text-xs text-[#5C7469]">
              Ajoutez vos chapitres dans la rubrique Cours pour suivre ici vos prochaines séances par matière.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {displayedSubjects.map((subjData) => {
              const pct =
                subjData.totalChaptersCount > 0
                  ? Math.round(
                      (subjData.doneChaptersCount /
                        subjData.totalChaptersCount) *
                        100
                    )
                  : 0;

              return (
                <div
                  key={subjData.subject}
                  className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    {/* En-tête matière + bilan déjà faits */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-xl bg-[#143628] text-white text-xs sm:text-sm font-bold">
                        {subjData.subject}
                      </span>

                      <div className="flex items-center gap-2 text-[11px] font-bold">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628]">
                          <CheckCircle2 className="w-3 h-3" />
                          Déjà faits : {subjData.doneChaptersCount}/
                          {subjData.totalChaptersCount}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900">
                          <Clock className="w-3 h-3" />
                          À venir : {subjData.upcomingChapters.length}
                        </span>
                      </div>
                    </div>

                    {/* Barre de progression discrète */}
                    <div className="w-full h-1.5 rounded-full bg-[#E5DFD0] overflow-hidden">
                      <div
                        className="h-full bg-[#2D6A4F] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* SECTION PRINCIPALE : COURS À VENIR DANS CETTE MATIÈRE */}
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Prochains cours à venir ({subjData.subject})</span>
                      </p>

                      {subjData.upcomingChapters.length === 0 ? (
                        <div className="p-3 rounded-xl bg-white border border-[#C6E0D3] text-xs font-semibold text-[#2D6A4F]">
                          Tous les chapitres enregistrés dans cette matière sont terminés.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {subjData.upcomingChapters.slice(0, 3).map((ch) => (
                            <div
                              key={ch.id}
                              className="p-3 rounded-xl bg-white border border-[#DFD8C8] space-y-1.5"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                                  Chap. {ch.chapter_number}
                                </span>
                                <span className="text-xs sm:text-sm font-bold text-[#143628] line-clamp-1">
                                  {ch.title}
                                </span>
                              </div>

                              {ch.upcomingPoints.length > 0 && (
                                <ul className="pl-2 space-y-0.5">
                                  {ch.upcomingPoints.slice(0, 3).map((pt, i) => (
                                    <li
                                      key={i}
                                      className="text-[11px] text-[#4A6358] flex items-center gap-1.5"
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                                      <span className="truncate">{pt}</span>
                                    </li>
                                  ))}
                                  {ch.upcomingPoints.length > 3 && (
                                    <li className="text-[10px] font-semibold text-[#6B8277] pl-3">
                                      + {ch.upcomingPoints.length - 3} autre(s) point(s) à faire
                                    </li>
                                  )}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rappel compact des derniers chapitres déjà faits */}
                  {subjData.recentDoneChapters.length > 0 && (
                    <div className="pt-2.5 border-t border-[#E5DFD0] flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#2D6A4F]">
                        Déjà faits :
                      </span>
                      {subjData.recentDoneChapters.slice(-2).map((doneCh) => (
                        <span
                          key={doneCh.id}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-[#E6F2EC] text-[#143628] font-medium"
                        >
                          Ch.{doneCh.chapter_number} {doneCh.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

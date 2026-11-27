"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Award,
  Calendar,
  BookOpen,
  GraduationCap,
  PenTool,
  CheckCircle2,
  ShieldCheck,
  Search,
  Filter,
  TrendingUp,
  Lock,
} from "lucide-react";
import BulletinPdfButton from "@/components/BulletinPdfButton";

export interface StudentGradeItem {
  id: string;
  subject: string;
  title: string;
  score: number;
  max_score: number;
  coefficient: number;
  is_absent?: boolean;
  type: string;
  trimester: string | null;
  period_month: string | null;
  comment: string | null;
  created_at: string;
}

export interface StudentPublishedAverage {
  id: string;
  period_type: "MONTHLY" | "TRIMESTER" | string;
  period_key: string;
  period_label: string;
  average_20: number;
  appreciation: string | null;
  published_at: string;
}

interface StudentGradesClientProps {
  grades: StudentGradeItem[];
  publishedAverages: StudentPublishedAverage[];
  studentInfo?: {
    fullName: string;
    className: string;
    academicYear: string;
  };
}

const TYPE_LABELS: Record<string, string> = {
  EXAM: "Session d'examen (Auto)",
  DEVOIR_TABLE: "Devoir sur table",
  INTERRO: "Interrogation écrite",
  ORAL: "Évaluation orale",
  TP: "Travaux pratiques / Projet",
  MANUAL: "Devoir noté",
};

function inferMonth(g: StudentGradeItem): string {
  if (g.period_month) return g.period_month;
  return (g.created_at || new Date().toISOString()).slice(0, 7);
}

function inferTrimester(g: StudentGradeItem): string {
  if (g.trimester) return g.trimester;
  const m = Number(inferMonth(g).split("-")[1]);
  if (m >= 9 && m <= 12) return "T1";
  if (m >= 1 && m <= 3) return "T2";
  return "T3";
}

function computeWeightedAverage20(list: StudentGradeItem[]): number | null {
  if (list.length === 0) return null;
  let weightedSum = 0;
  let totalCoeff = 0;

  for (const g of list) {
    const max = Number(g.max_score) > 0 ? Number(g.max_score) : 20;
    const coeff = Number(g.coefficient) > 0 ? Number(g.coefficient) : 1;
    weightedSum += (Number(g.score) / max) * 20 * coeff;
    totalCoeff += coeff;
  }

  if (totalCoeff === 0) return null;
  return Math.round((weightedSum / totalCoeff) * 100) / 100;
}

function badgeColorForScore20(score20: number) {
  if (score20 >= 14) {
    return "bg-emerald-50 text-emerald-800 border border-emerald-200";
  }
  if (score20 >= 10) {
    return "bg-amber-50 text-amber-900 border border-amber-200";
  }
  return "bg-red-50 text-red-700 border border-red-200";
}

export default function StudentGradesClient({
  grades,
  publishedAverages,
  studentInfo,
}: StudentGradesClientProps) {
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [selectedSource, setSelectedSource] = useState<
    "ALL" | "EXAM" | "MANUAL"
  >("ALL");
  const [selectedTrimester, setSelectedTrimester] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const studentName = studentInfo?.fullName || "Élève";
  const studentClassName = studentInfo?.className || "Non renseignée";
  const academicYear = studentInfo?.academicYear || "2026-2027";

  // Séparation des moyennes publiées : Mensuelles vs Trimestrielles
  const monthlyAverages = useMemo(
    () =>
      publishedAverages
        .filter((p) => p.period_type === "MONTHLY")
        .sort((a, b) => b.period_key.localeCompare(a.period_key)),
    [publishedAverages]
  );

  const trimesterAverages = useMemo(
    () =>
      publishedAverages
        .filter((p) => p.period_type === "TRIMESTER")
        .sort((a, b) => b.period_key.localeCompare(a.period_key)),
    [publishedAverages]
  );

  // Moyenne générale indicative calculée sur toutes les notes
  const globalIndicativeAverage = useMemo(
    () => computeWeightedAverage20(grades),
    [grades]
  );

  // Matières distinctes et moyenne par matière
  const subjectSummaries = useMemo(() => {
    const map = new Map<string, StudentGradeItem[]>();
    for (const g of grades) {
      const subj = g.subject?.trim() || "Général";
      const arr = map.get(subj) || [];
      arr.push(g);
      map.set(subj, arr);
    }

    return Array.from(map.entries()).map(([subject, items]) => ({
      subject,
      count: items.length,
      average20: computeWeightedAverage20(items),
    }));
  }, [grades]);

  // Filtrage du tableau des notes
  const filteredGrades = useMemo(() => {
    return grades.filter((g) => {
      if (selectedSubject !== "ALL" && g.subject !== selectedSubject) {
        return false;
      }
      if (selectedSource === "EXAM" && g.type !== "EXAM") {
        return false;
      }
      if (selectedSource === "MANUAL" && g.type === "EXAM") {
        return false;
      }
      if (
        selectedTrimester !== "ALL" &&
        inferTrimester(g) !== selectedTrimester
      ) {
        return false;
      }
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchTitle = g.title.toLowerCase().includes(q);
        const matchSubj = g.subject.toLowerCase().includes(q);
        const matchComment = (g.comment || "").toLowerCase().includes(q);
        if (!matchTitle && !matchSubj && !matchComment) return false;
      }
      return true;
    });
  }, [
    grades,
    selectedSubject,
    selectedSource,
    selectedTrimester,
    searchQuery,
  ]);

  const latestMonthly = monthlyAverages[0] || null;
  const latestTrimester = trimesterAverages[0] || null;

  return (
    <div className="space-y-8 pb-12">
      {/* En-tête */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
          Mes notes & Bulletins
        </h1>
        <p className="text-sm text-[#5C7469] mt-1">
          Retrouve l&apos;ensemble de tes résultats d&apos;examens, tes devoirs notés et tes moyennes officielles après délibération.
        </p>
      </div>

      {/* =====================================================================
          CARTES DE SYNTHÈSE (INDICATIVE + DERNIÈRES MOYENNES PUBLIÉES)
         ===================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Carte 1 : Moyenne générale indicative */}
        <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
              Moyenne générale (en cours)
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div>
            <p className="text-3xl font-extrabold text-[#143628]">
              {globalIndicativeAverage !== null
                ? `${globalIndicativeAverage.toFixed(2)} / 20`
                : "— / 20"}
            </p>
            <p className="text-xs text-[#6B8277] mt-1">
              Calculée sur {grades.length} note{grades.length > 1 ? "s" : ""}{" "}
              pondérée{grades.length > 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Carte 2 : Dernière moyenne mensuelle publiée */}
        <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
              Moyenne mensuelle publiée
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#2D6A4F] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>

          <div>
            <p className="text-3xl font-extrabold text-[#143628]">
              {latestMonthly
                ? `${Number(latestMonthly.average_20).toFixed(2)} / 20`
                : "En attente"}
            </p>
            <p className="text-xs text-[#6B8277] mt-1">
              {latestMonthly
                ? `Période : ${latestMonthly.period_label}`
                : "Non encore finalisée par le professeur"}
            </p>
          </div>
        </div>

        {/* Carte 3 : Dernière moyenne trimestrielle délibérée */}
        <div className="bg-[#143628] text-white rounded-3xl p-5 shadow-md flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#A7D7C5]">
              Moyenne trimestrielle (Bulletin)
            </span>
            <div className="w-9 h-9 rounded-xl bg-white/10 text-[#A7D7C5] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>

          <div>
            <p className="text-3xl font-extrabold text-white">
              {latestTrimester
                ? `${Number(latestTrimester.average_20).toFixed(2)} / 20`
                : "En attente"}
            </p>
            <p className="text-xs text-[#A7D7C5] mt-1">
              {latestTrimester
                ? `${latestTrimester.period_label} • Délibérée`
                : "Affichée dès la délibération du trimestre"}
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
          SECTION DISTINCTE : MOYENNES MENSUELLES & TRIMESTRIELLES PUBLIÉES
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Colonne A : Moyennes Mensuelles */}
        <section className="bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#143628]">
                  Moyennes mensuelles
                </h2>
                <p className="text-xs text-[#5C7469]">
                  Bilans mensuels finalisés par ton professeur
                </p>
              </div>
            </div>
          </div>

          {monthlyAverages.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center space-y-1.5">
              <Lock className="w-5 h-5 text-[#9AA8A1] mx-auto" />
              <p className="text-xs font-bold text-[#143628]">
                Aucune moyenne mensuelle publiée
              </p>
              <p className="text-[11px] text-[#6B8277]">
                Ta moyenne mensuelle apparaîtra ici dès que le professeur l&apos;aura finalisée.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {monthlyAverages.map((m) => {
                const monthGrades = grades.filter(
                  (g) => inferMonth(g) === m.period_key
                );

                return (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                          <ShieldCheck className="w-3 h-3" />
                          Finalisée
                        </span>
                        <h3 className="text-sm font-bold text-[#143628]">
                          {m.period_label}
                        </h3>
                      </div>

                      <span
                        className={`px-3.5 py-1.5 rounded-xl text-base font-extrabold ${badgeColorForScore20(
                          Number(m.average_20)
                        )}`}
                      >
                        {Number(m.average_20).toFixed(2)} / 20
                      </span>
                    </div>

                    {m.appreciation && (
                      <p className="text-xs text-[#4A6358] bg-white p-2.5 rounded-xl border border-[#EFECE2] italic">
                        « {m.appreciation} »
                      </p>
                    )}

                    <div className="flex justify-end pt-1">
                      <BulletinPdfButton
                        studentName={studentName}
                        className={studentClassName}
                        academicYear={academicYear}
                        bulletin={{
                          periodLabel: m.period_label,
                          periodType: m.period_type,
                          average20: Number(m.average_20),
                          appreciation: m.appreciation,
                          publishedAt: m.published_at,
                        }}
                        grades={monthGrades}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Colonne B : Moyennes Trimestrielles (Délibération) */}
        <section className="bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#143628]">
                  Moyennes trimestrielles (Délibération)
                </h2>
                <p className="text-xs text-[#5C7469]">
                  Résultats officiels arrêtés en fin de trimestre
                </p>
              </div>
            </div>
          </div>

          {trimesterAverages.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center space-y-1.5">
              <Lock className="w-5 h-5 text-[#9AA8A1] mx-auto" />
              <p className="text-xs font-bold text-[#143628]">
                Aucune moyenne trimestrielle délibérée
              </p>
              <p className="text-[11px] text-[#6B8277]">
                Les moyennes trimestrielles et appréciations du bulletin s&apos;affichent dès leur publication officielle.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {trimesterAverages.map((t) => {
                const trimesterGrades = grades.filter(
                  (g) =>
                    inferTrimester(g) === t.period_key ||
                    t.period_key.endsWith(inferTrimester(g))
                );

                return (
                  <div
                    key={t.id}
                    className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Délibérée & Publiée
                        </span>
                        <h3 className="text-sm font-bold text-[#143628] mt-1">
                          {t.period_label}
                        </h3>
                      </div>

                      <span
                        className={`px-4 py-1.5 rounded-xl text-base font-extrabold ${badgeColorForScore20(
                          Number(t.average_20)
                        )}`}
                      >
                        {Number(t.average_20).toFixed(2)} / 20
                      </span>
                    </div>

                    {t.appreciation && (
                      <p className="text-xs text-[#143628] bg-white p-3 rounded-xl border border-amber-200/70 italic">
                        Appréciation : « {t.appreciation} »
                      </p>
                    )}

                    <div className="flex justify-end pt-1">
                      <BulletinPdfButton
                        studentName={studentName}
                        className={studentClassName}
                        academicYear={academicYear}
                        bulletin={{
                          periodLabel: t.period_label,
                          periodType: t.period_type,
                          average20: Number(t.average_20),
                          appreciation: t.appreciation,
                          publishedAt: t.published_at,
                        }}
                        grades={trimesterGrades}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* =====================================================================
          MOYENNES PAR MATIÈRE (ACCÈS RAPIDE)
         ===================================================================== */}
      {subjectSummaries.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
            Mes moyennes par matière (cliquer pour filtrer)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {subjectSummaries.map((sub) => {
              const active = selectedSubject === sub.subject;
              return (
                <button
                  key={sub.subject}
                  type="button"
                  onClick={() =>
                    setSelectedSubject(active ? "ALL" : sub.subject)
                  }
                  className={`p-4 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                    active
                      ? "bg-[#143628] border-[#143628] text-white shadow-sm"
                      : "bg-white border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{sub.subject}</p>
                    <p
                      className={`text-[11px] ${
                        active ? "text-white/75" : "text-[#6B8277]"
                      }`}
                    >
                      {sub.count} note{sub.count > 1 ? "s" : ""}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-xl text-xs font-extrabold shrink-0 ${
                      active
                        ? "bg-white/15 text-white"
                        : "bg-[#E6F2EC] text-[#143628]"
                    }`}
                  >
                    {sub.average20 !== null
                      ? `${sub.average20.toFixed(2)}/20`
                      : "—"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          TABLEAU CLAIR DES NOTES (EXAMENS AUTOMATIQUES & NOTES MANUELLES)
         ===================================================================== */}
      <section className="bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden">
        {/* Barre de filtres du tableau */}
        <div className="p-5 border-b border-[#EFECE2] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#143628]">
                Relevé détaillé des notes ({filteredGrades.length})
              </h2>
              <p className="text-xs text-[#5C7469]">
                Notes automatiques issues des sessions d&apos;examen et évaluations manuelles saisies par le professeur.
              </p>
            </div>

            {/* Filtre par source : Toutes / Examens Auto / Notes Manuelles */}
            <div className="flex bg-[#F7F4EB] p-1 rounded-xl w-fit">
              {[
                { id: "ALL", label: "Toutes" },
                { id: "EXAM", label: "Examens (Auto)" },
                { id: "MANUAL", label: "Devoirs & Oraux" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setSelectedSource(tab.id as "ALL" | "EXAM" | "MANUAL")
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    selectedSource === tab.id
                      ? "bg-[#143628] text-white"
                      : "text-[#5C7469] hover:text-[#143628]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un devoir, un examen..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm text-[#143628]"
              />
            </div>

            <div className="relative">
              <BookOpen className="w-3.5 h-3.5 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-semibold text-[#143628]"
              >
                <option value="ALL">Toutes les matières</option>
                {subjectSummaries.map((s) => (
                  <option key={s.subject} value={s.subject}>
                    {s.subject}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <select
                value={selectedTrimester}
                onChange={(e) => setSelectedTrimester(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-semibold text-[#143628]"
              >
                <option value="ALL">Tous les trimestres</option>
                <option value="T1">Trimestre 1 (T1)</option>
                <option value="T2">Trimestre 2 (T2)</option>
                <option value="T3">Trimestre 3 (T3)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tableau des résultats */}
        {filteredGrades.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Award className="w-8 h-8 text-[#9AA8A1] mx-auto" />
            <p className="text-sm font-bold text-[#143628]">
              Aucune note à afficher
            </p>
            <p className="text-xs text-[#6B8277]">
              {grades.length === 0
                ? "Tes notes d'examens et de devoirs apparaîtront ici dès leur publication."
                : "Aucune note ne correspond aux filtres sélectionnés."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF9F5] border-b border-[#EFECE2] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                  <th className="py-3.5 px-5">Matière & Évaluation</th>
                  <th className="py-3.5 px-5">Source / Type</th>
                  <th className="py-3.5 px-5 text-center">Note</th>
                  <th className="py-3.5 px-5 text-center">Coeff.</th>
                  <th className="py-3.5 px-5 text-right">Période & Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EFECE2] text-sm">
                {filteredGrades.map((g, idx) => {
                  const isAutoExam = g.type === "EXAM";
                  const max = Number(g.max_score) > 0 ? Number(g.max_score) : 20;
                  const normalized20 =
                    Math.round((Number(g.score) / max) * 20 * 100) / 100;

                  return (
                    <motion.tr
                      key={g.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: idx * 0.02 }}
                      className="hover:bg-[#FAF9F5]/70 transition align-top"
                    >
                      {/* Matière + Titre + Remarque */}
                      <td className="py-4 px-5">
                        <span className="text-xs font-bold text-[#2D6A4F] block">
                          {g.subject}
                        </span>
                        <p className="font-bold text-[#143628] mt-0.5">
                          {g.title}
                        </p>
                        {g.comment && (
                          <p className="text-xs text-[#5C7469] italic mt-1">
                            « {g.comment} »
                          </p>
                        )}
                      </td>

                      {/* Badge Source (Auto vs Manuel) */}
                      <td className="py-4 px-5">
                        {isAutoExam ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E6F2EC] border border-[#C6E0D3] text-[#143628] text-xs font-bold">
                            <GraduationCap className="w-3.5 h-3.5 text-[#2D6A4F]" />
                            <span>Session d&apos;examen</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F5] border border-[#DFD8C8] text-[#4A6358] text-xs font-semibold">
                            <PenTool className="w-3.5 h-3.5 text-[#5C7469]" />
                            <span>{TYPE_LABELS[g.type] || "Note manuelle"}</span>
                          </span>
                        )}
                      </td>

                      {/* Note + Équivalent /20 */}
                      <td className="py-4 px-5 text-center">
                        <span
                          className={`inline-block px-3 py-1 rounded-xl text-sm font-extrabold ${badgeColorForScore20(
                            normalized20
                          )}`}
                        >
                          {g.score} / {g.max_score}
                        </span>
                        {max !== 20 && (
                          <span className="block text-[11px] text-[#6B8277] mt-1">
                            soit {normalized20.toFixed(2)} / 20
                          </span>
                        )}
                      </td>

                      {/* Coefficient */}
                      <td className="py-4 px-5 text-center">
                        <span className="px-2.5 py-1 rounded-lg bg-[#F7F4EB] text-xs font-bold text-[#143628]">
                          {g.coefficient}
                        </span>
                      </td>

                      {/* Trimestre + Date */}
                      <td className="py-4 px-5 text-right text-xs text-[#5C7469]">
                        <span className="font-bold text-[#143628] block">
                          {inferTrimester(g)}
                        </span>
                        <span>
                          {new Date(g.created_at).toLocaleDateString("fr-FR", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

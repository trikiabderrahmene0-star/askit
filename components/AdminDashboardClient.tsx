"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Award,
  FileCheck2,
  Users,
  Plus,
  MessageSquare,
  ArrowUpRight,
  Clock,
} from "lucide-react";

export interface DashboardProps {
  fullName: string;
  kpis: {
    successRate: number;
    globalAverage: number;
    recentExamsCount: number;
    totalStudents: number;
    totalClasses: number;
  };
  classAverages: { name: string; average: number; studentsCount: number }[];
  monthlyTrend: { month: string; average: number }[];
  recentSubmissions: {
    id: string;
    studentName: string;
    className: string;
    examTitle: string;
    score: number;
    maxScore: number;
    submittedAt: string;
  }[];
  unreadMessages: {
    id: string;
    senderName: string;
    className: string;
    preview: string;
    createdAt: string;
  }[];
}

function getLevelBadge(score: number, maxScore: number) {
  const ratio = maxScore > 0 ? (score / maxScore) * 20 : 0;
  if (ratio >= 16) {
    return { label: "Excellent", color: "bg-emerald-100 text-emerald-800" };
  }
  if (ratio >= 12) {
    return { label: "Acquis", color: "bg-[#E6F2EC] text-[#143628]" };
  }
  if (ratio >= 10) {
    return { label: "En cours", color: "bg-amber-100 text-amber-800" };
  }
  return { label: "À renforcer", color: "bg-red-100 text-red-700" };
}

export default function AdminDashboardClient({
  fullName,
  kpis,
  classAverages,
  monthlyTrend,
  recentSubmissions,
  unreadMessages,
}: DashboardProps) {
  const kpiCards = [
    {
      title: "Taux de réussite",
      value: `${kpis.successRate}%`,
      sub: "Notes ≥ 10/20",
      icon: TrendingUp,
      accent: "bg-[#143628] text-white",
    },
    {
      title: "Moyenne générale",
      value: `${kpis.globalAverage.toFixed(1)} / 20`,
      sub: `Sur ${kpis.totalClasses} classe(s)`,
      icon: Award,
      accent: "bg-[#C89D54]/20 text-[#8F6B29]",
    },
    {
      title: "Examens rendus",
      value: `${kpis.recentExamsCount}`,
      sub: "30 derniers jours",
      icon: FileCheck2,
      accent: "bg-[#2D6A4F]/15 text-[#1B4332]",
    },
    {
      title: "Élèves inscrits",
      value: `${kpis.totalStudents}`,
      sub: "Comptes actifs",
      icon: Users,
      accent: "bg-[#E5DFD0] text-[#143628]",
    },
  ];

  return (
    <div className="space-y-8">
      {/* En-tête + Actions rapides */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Bonjour, {fullName}
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Vue d&apos;ensemble des résultats, examens et messages de vos classes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/classes"
            className="px-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm font-semibold text-[#143628] hover:bg-[#FAF9F5] transition shadow-xs"
          >
            Gérer les classes
          </Link>
          <Link
            href="/admin/entrainements"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold transition shadow-md shadow-[#143628]/15"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle session</span>
          </Link>
        </div>
      </div>

      {/* 1. Cartes KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5C7469]">
                  {card.title}
                </span>
                <div className={`p-2.5 rounded-xl ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-3xl font-bold text-[#143628]">{card.value}</p>
              <p className="text-xs text-[#6B8277] mt-1">{card.sub}</p>
            </motion.div>
          );
        })}
      </div>

      {/* 2. Graphiques visuels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Évolution des moyennes */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5DFD0] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-[#143628]">
                Évolution des moyennes
              </h2>
              <p className="text-xs text-[#6B8277]">
                Progression mensuelle globale (/20)
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#F7F4EB] text-xs font-semibold text-[#143628]">
              Année en cours
            </span>
          </div>

          <div className="h-52 flex items-end justify-between gap-3 pt-4">
            {monthlyTrend.map((item, idx) => {
              const heightPct = Math.max(8, Math.min(100, (item.average / 20) * 100));
              return (
                <div
                  key={item.month}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                >
                  <span className="text-xs font-bold text-[#143628]">
                    {item.average > 0 ? item.average.toFixed(1) : "—"}
                  </span>
                  <div className="w-full max-w-[44px] h-36 bg-[#F7F4EB] rounded-xl flex items-end overflow-hidden p-1">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${heightPct}%` }}
                      transition={{ duration: 0.6, delay: idx * 0.08 }}
                      className="w-full rounded-lg bg-gradient-to-t from-[#143628] to-[#40916C]"
                    />
                  </div>
                  <span className="text-xs font-medium text-[#5C7469]">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Moyenne & Niveau par classe */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5DFD0] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-[#143628]">
                Moyennes par classe
              </h2>
              <p className="text-xs text-[#6B8277]">
                Répartition des performances
              </p>
            </div>
            <Link
              href="/admin/notes"
              className="text-xs font-semibold text-[#2D6A4F] hover:underline inline-flex items-center gap-1"
            >
              Carnet <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {classAverages.length === 0 ? (
            <div className="h-44 flex flex-col items-center justify-center text-center bg-[#FAF9F5] rounded-xl border border-dashed border-[#DFD8C8] p-4">
              <p className="text-sm font-medium text-[#143628]">
                Aucune classe créée
              </p>
              <Link
                href="/admin/classes"
                className="mt-2 text-xs font-semibold text-[#2D6A4F] hover:underline"
              >
                + Créer votre première classe
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {classAverages.map((cls, idx) => {
                const widthPct = Math.min(100, (cls.average / 20) * 100);
                return (
                  <div key={cls.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-[#143628]">
                        {cls.name}{" "}
                        <span className="text-xs font-normal text-[#6B8277]">
                          ({cls.studentsCount} élèves)
                        </span>
                      </span>
                      <span className="font-bold text-[#143628]">
                        {cls.average.toFixed(1)}/20
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#F7F4EB] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.6, delay: idx * 0.08 }}
                        className="h-full rounded-full bg-[#2D6A4F]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3. Activité récente + Boîte de réception rapide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Derniers examens rendus */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5DFD0] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-[#143628]">
              Activité récente — Examens rendus
            </h2>
            <Link
              href="/admin/examens"
              className="text-xs font-semibold text-[#2D6A4F] hover:underline inline-flex items-center gap-1"
            >
              Tout voir <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentSubmissions.length === 0 ? (
            <div className="py-10 text-center bg-[#FAF9F5] rounded-xl border border-dashed border-[#DFD8C8]">
              <Clock className="w-7 h-7 text-[#8FA399] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#143628]">
                Aucun examen rendu pour le moment
              </p>
              <p className="text-xs text-[#6B8277] mt-1">
                Les copies terminées par vos élèves apparaîtront ici en direct.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE2]">
              {recentSubmissions.map((sub) => {
                const badge = getLevelBadge(sub.score, sub.maxScore);
                return (
                  <div
                    key={sub.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#143628] truncate">
                        {sub.studentName}{" "}
                        <span className="text-xs font-normal text-[#6B8277]">
                          • {sub.className}
                        </span>
                      </p>
                      <p className="text-xs text-[#5C7469] truncate">
                        {sub.examTitle} — {sub.submittedAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-sm font-bold text-[#143628] min-w-[54px] text-right">
                        {sub.score}/{sub.maxScore}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Boîte de réception rapide */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5DFD0] p-6 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#143628]">
                Messages non lus
              </h2>
              {unreadMessages.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#143628] text-white text-xs font-bold">
                  {unreadMessages.length}
                </span>
              )}
            </div>
            <Link
              href="/admin/messagerie"
              className="text-xs font-semibold text-[#2D6A4F] hover:underline inline-flex items-center gap-1"
            >
              Ouvrir <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {unreadMessages.length === 0 ? (
            <div className="flex-1 py-10 flex flex-col items-center justify-center text-center bg-[#FAF9F5] rounded-xl border border-dashed border-[#DFD8C8]">
              <MessageSquare className="w-7 h-7 text-[#8FA399] mb-2" />
              <p className="text-sm font-medium text-[#143628]">
                Boîte de réception à jour
              </p>
              <p className="text-xs text-[#6B8277] mt-1">
                Aucune question d&apos;élève en attente.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {unreadMessages.map((msg) => (
                <Link
                  key={msg.id}
                  href="/admin/messagerie"
                  className="block p-3.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F1ECE0] border border-[#E5DFD0] transition"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-[#143628]">
                      {msg.senderName} ({msg.className})
                    </span>
                    <span className="text-[#6B8277]">{msg.createdAt}</span>
                  </div>
                  <p className="text-xs text-[#4A6358] line-clamp-2">
                    {msg.preview}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
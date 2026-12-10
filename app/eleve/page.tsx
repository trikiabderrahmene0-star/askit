import StudentCoursesOverviewCard from "@/components/StudentCoursesOverviewCard";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ShieldCheck,
  GraduationCap,
  Award,
  MessageSquare,
  ArrowRight,
  Clock,
  AlertTriangle,
  Calendar,
  Send,
  CheckCircle2,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

interface AssessmentRow {
  id: string;
  mode: "TRAINING" | "EXAM";
  title: string;
  subject: string;
  difficulty: string;
  target_type: string;
  target_ids: string[];
  timer_mode: string;
  timer_value: number;
  due_date?: string | null;
  questions: unknown[];
  created_at: string;
}

interface GradeRow {
  id: string;
  assessment_id?: string | null;
  subject: string;
  title: string;
  score: number;
  max_score: number;
  coefficient: number;
  type: string;
  created_at: string;
}

function isAssignedToStudent(
  assessment: AssessmentRow,
  studentId: string,
  classId: string | null
) {
  const targets = Array.isArray(assessment.target_ids)
    ? assessment.target_ids
    : [];
  if (targets.length === 0) return true;
  if (assessment.target_type === "CLASSES") {
    return Boolean(classId && targets.includes(classId));
  }
  return targets.includes(studentId);
}

function computeAverage20(grades: GradeRow[]): number | null {
  if (grades.length === 0) return null;
  let weightedSum = 0;
  let totalCoeff = 0;

  for (const g of grades) {
    const max = Number(g.max_score) > 0 ? Number(g.max_score) : 20;
    const coeff = Number(g.coefficient) > 0 ? Number(g.coefficient) : 1;
    weightedSum += (Number(g.score) / max) * 20 * coeff;
    totalCoeff += coeff;
  }

  if (totalCoeff === 0) return null;
  return Math.round((weightedSum / totalCoeff) * 100) / 100;
}

export default async function StudentDashboardPage() {
  const session = await getSession();
  if (!session || session.role !== "ELEVE") {
    redirect("/login");
  }

  const [
    { data: studentRow },
    { data: assessmentsData },
    { data: submissionsData },
    { data: draftsData },
    { data: gradesData },
    { data: examsReleaseData },
    { data: unreadMessagesData },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("full_name, class_id")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("assessments")
      .select("*")
      .eq("status", "PUBLISHED")
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("assessment_id, answers")
      .eq("student_id", session.userId),
    supabase
      .from("session_drafts")
      .select("assessment_id")
      .eq("student_id", session.userId),
    supabase
      .from("grades")
      .select("*")
      .eq("student_id", session.userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("assessments")
      .select("id, result_release")
      .eq("mode", "EXAM"),
    supabase
      .from("messages")
      .select("id, subject, content, created_at")
      .eq("receiver_id", session.userId)
      .eq("is_read", false)
      .order("created_at", { ascending: false }),
  ]);

  const classId = studentRow?.class_id || null;
  const allAssessments = (assessmentsData || []) as AssessmentRow[];
  const submittedIds = new Set(
    (submissionsData || []).map((s) => s.assessment_id)
  );
  const draftIds = new Set((draftsData || []).map((d) => d.assessment_id));

  // 1. Examens à faire en priorité (non rendus), triés par date limite la plus proche
  const priorityExams = allAssessments
    .filter(
      (a) =>
        a.mode === "EXAM" &&
        isAssignedToStudent(a, session.userId, classId) &&
        !submittedIds.has(a.id)
    )
    .sort((a, b) => {
      if (a.due_date && b.due_date) {
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      }
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    })
    .slice(0, 3);

  // 2. Derniers entraînements publiés
  const latestTrainings = allAssessments
    .filter(
      (a) =>
        a.mode === "TRAINING" && isAssignedToStudent(a, session.userId, classId)
    )
    .slice(0, 4);

  const releaseMap = new Map(
    (examsReleaseData || []).map((a) => [a.id, a.result_release])
  );
  const validatedSubMap = new Map(
    (submissionsData || []).map((s) => [
      s.assessment_id,
      Boolean(s.answers?.__teacher_review?.validated),
    ])
  );

  // 3. Aperçu des notes (uniquement les notes autorisées/validées + moyenne générale)
  const allGrades = ((gradesData || []) as GradeRow[]).filter((g) => {
    if (g.type !== "EXAM" || !g.assessment_id) return true;
    const releaseMode = releaseMap.get(g.assessment_id);
    const isIndividuallyValidated =
      validatedSubMap.get(g.assessment_id) === true;
    return releaseMode === "IMMEDIATE" || isIndividuallyValidated;
  });
  const recentGrades = allGrades.slice(0, 3);
  const generalAverage = computeAverage20(allGrades);

  // 4. Raccourci messagerie
  const unreadMessages = unreadMessagesData || [];
  const latestUnread = unreadMessages[0] || null;

  const { data: dashboardChapters } = await supabase
    .from("course_chapters")
    .select("*")
    .order("subject", { ascending: true })
    .order("chapter_number", { ascending: true });

  return (
    <div className="space-y-8 pb-12">
      <StudentCoursesOverviewCard chapters={dashboardChapters || []} />

      {/* En-tête de bienvenue */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Bonjour, {studentRow?.full_name || "Élève"}
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Retrouve tes examens prioritaires, tes nouveaux entraînements et ton suivi scolaire.
          </p>
        </div>

        <Link
          href="/eleve/messages"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-semibold shadow-md shadow-[#143628]/20 transition w-fit"
        >
          <Send className="w-4 h-4" />
          <span>Écrire à mon prof</span>
        </Link>
      </div>

      {/* =====================================================================
          BLOC 1 : ALERTES EXAMENS PRIORITAIRES
         ===================================================================== */}
      <section className="bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#143628]">
                Alertes examens ({priorityExams.length})
              </h2>
              <p className="text-xs text-[#5C7469]">
                Sessions d&apos;examen notées à compléter en priorité
              </p>
            </div>
          </div>

          <Link
            href="/eleve/examens"
            className="text-xs font-bold text-[#2D6A4F] hover:underline inline-flex items-center gap-1"
          >
            <span>Tous les examens</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {priorityExams.length === 0 ? (
          <div className="p-5 rounded-2xl bg-[#E6F2EC]/60 border border-[#C6E0D3] flex items-center gap-3 text-sm text-[#143628]">
            <CheckCircle2 className="w-5 h-5 text-[#2D6A4F] shrink-0" />
            <span>
              Aucun examen en attente. Tu es parfaitement à jour !
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {priorityExams.map((exam) => {
              const inProgress = draftIds.has(exam.id);

              return (
                <div
                  key={exam.id}
                  className="p-4 rounded-2xl bg-[#FAF9F5] border border-amber-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#143628] text-white text-[11px] font-bold">
                        {exam.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          inProgress
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {inProgress ? "En cours" : "À faire"}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#143628] line-clamp-1">
                      {exam.title}
                    </h3>

                    <div className="space-y-1 text-xs text-[#5C7469]">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-700" />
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
                      </p>

                      <p className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        <span>
                          {exam.timer_mode === "NONE"
                            ? "Sans limite de temps"
                            : exam.timer_mode === "GLOBAL"
                            ? `Durée : ${exam.timer_value} min`
                            : `${exam.timer_value}s par question`}
                        </span>
                      </p>
                    </div>
                  </div>

                  <Link
                    href={`/eleve/session/${exam.id}`}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <span>
                      {inProgress ? "Reprendre l'examen" : "Démarrer l'examen"}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          GRILLE CENTRALE : APERÇU DES NOTES + RACCOURCI MESSAGERIE
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* BLOC 3 : APERÇU DES NOTES (7 colonnes) */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#143628]">
                  Aperçu de mes notes
                </h2>
                <p className="text-xs text-[#5C7469]">
                  3 dernières évaluations et moyenne générale actuelle
                </p>
              </div>
            </div>

            <div className="px-4 py-2 rounded-2xl bg-[#143628] text-white text-right">
              <span className="block text-[10px] uppercase tracking-wider text-[#A7D7C5]">
                Moyenne générale
              </span>
              <span className="text-lg font-extrabold">
                {generalAverage !== null ? `${generalAverage} / 20` : "— / 20"}
              </span>
            </div>
          </div>

          {recentGrades.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center text-xs text-[#6B8277]">
              Aucune note publiée pour le moment. Tes résultats d&apos;examens et devoirs apparaîtront ici.
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE2] border border-[#EFECE2] rounded-2xl overflow-hidden">
              {recentGrades.map((g) => (
                <div
                  key={g.id}
                  className="p-3.5 bg-[#FAF9F5]/60 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#2D6A4F]">
                        {g.subject}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-white border border-[#DFD8C8] text-[#5C7469]">
                        Coeff. {g.coefficient}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#143628] mt-0.5">
                      {g.title}
                    </p>
                  </div>

                  <span className="px-3 py-1.5 rounded-xl bg-[#E6F2EC] text-[#143628] text-sm font-extrabold shrink-0">
                    {g.score} / {g.max_score}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-1 flex justify-end">
            <Link
              href="/eleve/notes"
              className="text-xs font-bold text-[#143628] hover:text-[#2D6A4F] inline-flex items-center gap-1"
            >
              <span>Consulter mon relevé complet & bulletins</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* BLOC 4 : RACCOURCI MESSAGERIE (5 colonnes) */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#143628]">
                    Messagerie Professeur
                  </h2>
                  <p className="text-xs text-[#5C7469]">
                    Suivi de tes échanges directs
                  </p>
                </div>
              </div>

              {unreadMessages.length > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[#2D6A4F] text-white text-xs font-bold">
                  {unreadMessages.length} nouveau(x)
                </span>
              )}
            </div>

            {latestUnread ? (
              <div className="p-4 rounded-2xl bg-[#E6F2EC] border border-[#C6E0D3] space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                  Nouvelle réponse de ton professeur
                </span>
                {latestUnread.subject && (
                  <p className="text-xs font-bold text-[#143628]">
                    Objet : {latestUnread.subject}
                  </p>
                )}
                <p className="text-xs text-[#2E4A3E] line-clamp-3">
                  {latestUnread.content}
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] text-xs text-[#5C7469]">
                Aucun message non lu. Tu peux poser une question à ton professeur à tout moment sur un cours ou un exercice.
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link
              href="/eleve/messages"
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {unreadMessages.length > 0
                  ? "Lire et répondre"
                  : "Nouveau message"}
              </span>
            </Link>
          </div>
        </section>
      </div>

      {/* =====================================================================
          BLOC 2 : DERNIERS ENTRAÎNEMENTS PUBLIÉS
         ===================================================================== */}
      <section className="bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#143628]">
                Derniers entraînements publiés
              </h2>
              <p className="text-xs text-[#5C7469]">
                QCM et exercices interactifs illimités (sans impact sur la moyenne)
              </p>
            </div>
          </div>

          <Link
            href="/eleve/entrainements"
            className="text-xs font-bold text-[#2D6A4F] hover:underline inline-flex items-center gap-1"
          >
            <span>Voir tout le catalogue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {latestTrainings.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center text-xs text-[#6B8277]">
            Aucune session d&apos;entraînement disponible pour ta classe pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {latestTrainings.map((tr) => (
              <div
                key={tr.id}
                className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5DFD0] hover:border-[#2D6A4F] transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#E6F2EC] text-[#143628] text-[11px] font-bold">
                      {tr.subject}
                    </span>
                    <span className="text-[11px] text-[#6B8277]">
                      {tr.difficulty}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[#143628] line-clamp-2">
                    {tr.title}
                  </h3>

                  <p className="text-xs text-[#5C7469]">
                    {Array.isArray(tr.questions) ? tr.questions.length : 0}{" "}
                    questions
                  </p>
                </div>

                <Link
                  href={`/eleve/session/${tr.id}`}
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#143628] text-[#143628] hover:text-white border border-[#DFD8C8] text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>S&apos;entraîner</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import AdminDashboardClient, {
  type StudentAverageRow,
  type SubjectCourseOverview,
  type RecentUnreadSubmission,
} from "@/components/AdminDashboardClient";
import type { CoursePoint } from "@/lib/courses";

export const dynamic = "force-dynamic";

function computeScoreOn20(row: Record<string, unknown>): number | null {
  const rawScore =
    typeof row.score === "number"
      ? row.score
      : typeof row.grade === "number"
      ? row.grade
      : typeof row.note === "number"
      ? row.note
      : null;

  if (rawScore === null || Number.isNaN(rawScore)) return null;

  const maxPts =
    typeof row.max_score === "number" && row.max_score > 0
      ? row.max_score
      : typeof row.total_points === "number" && row.total_points > 0
      ? row.total_points
      : typeof row.max_points === "number" && row.max_points > 0
      ? row.max_points
      : 20;

  return Math.round(((rawScore / maxPts) * 20) * 10) / 10;
}

export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "ELEVE") redirect("/eleve");

  const [
    { data: adminUser },
    { data: students },
    { data: classes },
    { data: assessments },
    { data: submissions },
    { data: chapters },
    { data: openedRows },
  ] = await Promise.all([
    supabase.from("users").select("name").eq("id", session.userId).single(),
    supabase
      .from("users")
      .select("id, name, class_id")
      .eq("role", "ELEVE")
      .order("name", { ascending: true }),
    supabase.from("classes").select("id, name"),
    supabase.from("assessments").select("id, title, subject, created_at"),
    supabase
      .from("submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("course_chapters")
      .select("*")
      .order("subject", { ascending: true })
      .order("chapter_number", { ascending: true }),
    supabase.from("admin_opened_submissions").select("submission_id"),
  ]);

  const classMap = new Map<string, string>();
  for (const cl of classes || []) {
    classMap.set(String(cl.id), String(cl.name));
  }

  const assessmentMap = new Map<
    string,
    { id: string; title: string; subject: string }
  >();
  for (const a of assessments || []) {
    assessmentMap.set(String(a.id), {
      id: String(a.id),
      title: String(a.title || "Évaluation"),
      subject: String(a.subject || "Matière"),
    });
  }

  const studentNameMap = new Map<string, string>();
  for (const st of students || []) {
    studentNameMap.set(String(st.id), String(st.name || "Élève"));
  }

  // 1. Calcul de la moyenne par élève
  const scoresByStudent = new Map<string, number[]>();
  for (const sub of submissions || []) {
    const sId = String(sub.student_id || sub.user_id || "");
    if (!sId) continue;
    const score20 = computeScoreOn20(sub as Record<string, unknown>);
    if (score20 !== null) {
      if (!scoresByStudent.has(sId)) scoresByStudent.set(sId, []);
      scoresByStudent.get(sId)!.push(score20);
    }
  }

  const studentAverages: StudentAverageRow[] = (students || []).map((st) => {
    const list = scoresByStudent.get(String(st.id)) || [];
    const avg =
      list.length > 0
        ? Math.round((list.reduce((acc, v) => acc + v, 0) / list.length) * 10) /
          10
        : null;
    return {
      id: String(st.id),
      name: String(st.name || "Élève"),
      className: st.class_id ? classMap.get(String(st.class_id)) : undefined,
      average20: avg,
      gradedCount: list.length,
    };
  });

  // Trier : élèves avec moyenne d'abord (du plus haut au plus bas), puis non notés
  studentAverages.sort((a, b) => {
    if (a.average20 === null && b.average20 === null)
      return a.name.localeCompare(b.name, "fr");
    if (a.average20 === null) return 1;
    if (b.average20 === null) return -1;
    return b.average20 - a.average20;
  });

  // 2. Examens rendus récemment (sur les 21 derniers jours)
  const cutoffMs = Date.now() - 21 * 24 * 60 * 60 * 1000;
  const recentSubmissions: RecentUnreadSubmission[] = [];

  for (const sub of submissions || []) {
    const rawDate = String(
      sub.submitted_at || sub.completed_at || sub.created_at || ""
    );
    const ts = Date.parse(rawDate);
    if (!Number.isNaN(ts) && ts < cutoffMs) continue;

    // Ignorer les brouillons non rendus si un statut existe
    const status = String(sub.status || "").toUpperCase();
    if (status === "IN_PROGRESS" || status === "DRAFT") continue;

    const aId = String(sub.assessment_id || sub.exam_id || "");
    const sId = String(sub.student_id || sub.user_id || "");
    const examInfo = assessmentMap.get(aId);

    recentSubmissions.push({
      id: String(sub.id),
      assessmentId: aId,
      assessmentTitle: examInfo?.title || "Examen / Entraînement",
      subject: examInfo?.subject || "Matière",
      studentName: studentNameMap.get(sId) || String(sub.student_name || "Élève"),
      submittedAt: rawDate || new Date().toISOString(),
    });
  }

  // 3. Aperçu des cours par matière (concentré sur À venir + résumé Déjà faits)
  const subjectGroups = new Map<string, SubjectCourseOverview>();
  let upcomingCoursesCount = 0;

  for (const ch of chapters || []) {
    const subj = String(ch.subject || "Autre");
    if (!subjectGroups.has(subj)) {
      subjectGroups.set(subj, {
        subject: subj,
        doneChaptersCount: 0,
        totalChaptersCount: 0,
        donePointsCount: 0,
        totalPointsCount: 0,
        upcomingChapters: [],
        recentDoneChapters: [],
      });
    }

    const entry = subjectGroups.get(subj)!;
    entry.totalChaptersCount += 1;

    const pts: CoursePoint[] = Array.isArray(ch.points) ? ch.points : [];
    entry.totalPointsCount += pts.length;
    entry.donePointsCount += pts.filter((p) => p.is_completed).length;

    if (ch.is_completed) {
      entry.doneChaptersCount += 1;
      entry.recentDoneChapters.push({
        id: String(ch.id),
        chapter_number: Number(ch.chapter_number) || 1,
        title: String(ch.title || ""),
      });
    } else {
      upcomingCoursesCount += 1;
      const upcomingPts = pts
        .filter((p) => !p.is_completed)
        .map((p) => p.title);
      entry.upcomingChapters.push({
        id: String(ch.id),
        chapter_number: Number(ch.chapter_number) || 1,
        title: String(ch.title || ""),
        upcomingPoints: upcomingPts,
      });
    }
  }

  const coursesBySubject = Array.from(subjectGroups.values()).sort((a, b) =>
    a.subject.localeCompare(b.subject, "fr")
  );

  const dbOpenedIds = (openedRows || []).map((r) =>
    String(r.submission_id)
  );

  return (
    <AdminDashboardClient
      adminName={adminUser?.name || "Professeur"}
      studentsCount={(students || []).length}
      examsCount={(assessments || []).length}
      upcomingCoursesCount={upcomingCoursesCount}
      studentAverages={studentAverages}
      coursesBySubject={coursesBySubject}
      recentSubmissions={recentSubmissions}
      dbOpenedIds={dbOpenedIds}
    />
  );
}

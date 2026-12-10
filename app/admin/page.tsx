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

export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "ELEVE") redirect("/eleve");

  const [
    { data: adminRow },
    { data: studentsData },
    { data: classesData },
    { data: gradesData },
    { data: copiesData },
    { data: assessmentsData },
    { data: chaptersData },
    { data: openedRows },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("id, full_name")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("users")
      .select("id, full_name, class_id")
      .eq("role", "ELEVE")
      .order("full_name", { ascending: true }),
    supabase.from("classes").select("id, name"),
    supabase
      .from("grades")
      .select("id, score, max_score, created_at, student_id, title"),
    supabase
      .from("submissions")
      .select("id, student_id, assessment_id, score, max_score, submitted_at")
      .order("submitted_at", { ascending: false })
      .limit(150),
    supabase.from("assessments").select("*"),
    supabase
      .from("course_chapters")
      .select("*")
      .order("subject", { ascending: true })
      .order("chapter_number", { ascending: true }),
    supabase.from("admin_opened_submissions").select("submission_id"),
  ]);

  const students = studentsData || [];
  const grades = (gradesData || []) as Record<string, unknown>[];
  const copies = (copiesData || []) as Record<string, unknown>[];
  const assessments = (assessmentsData || []) as Record<string, unknown>[];

  const classMap = new Map<string, string>();
  for (const cls of classesData || []) {
    classMap.set(String(cls.id), String(cls.name));
  }

  const studentMap = new Map<
    string,
    { full_name: string; class_id?: string | null }
  >();
  for (const st of students) {
    studentMap.set(String(st.id), {
      full_name: st.full_name || "Élève",
      class_id: st.class_id,
    });
  }

  const assessmentById = new Map<
    string,
    { id: string; title: string; subject: string }
  >();
  for (const a of assessments) {
    const info = {
      id: String(a.id),
      title: String(a.title || "Examen"),
      subject: String(a.subject || "Matière"),
    };
    assessmentById.set(info.id, info);
  }

  // 1. Moyenne sur 20 par élève (depuis grades)
  const scoresByStudent = new Map<string, number[]>();
  for (const g of grades) {
    const sId = String(g.student_id || "");
    const score = Number(g.score);
    const maxScore = Number(g.max_score);
    if (!sId || Number.isNaN(score) || Number.isNaN(maxScore) || maxScore <= 0) {
      continue;
    }
    const note20 = (score / maxScore) * 20;
    if (!scoresByStudent.has(sId)) scoresByStudent.set(sId, []);
    scoresByStudent.get(sId)!.push(note20);
  }

  const studentAverages: StudentAverageRow[] = students.map((st) => {
    const sId = String(st.id);
    const notes = scoresByStudent.get(sId) || [];
    const avg =
      notes.length > 0
        ? Math.round((notes.reduce((acc, v) => acc + v, 0) / notes.length) * 10) /
          10
        : null;

    return {
      id: sId,
      name: st.full_name || "Élève",
      className: st.class_id ? classMap.get(String(st.class_id)) : undefined,
      average20: avg,
      gradedCount: notes.length,
    };
  });

  studentAverages.sort((a, b) => {
    if (a.average20 === null && b.average20 === null)
      return a.name.localeCompare(b.name, "fr");
    if (a.average20 === null) return 1;
    if (b.average20 === null) return -1;
    return b.average20 - a.average20;
  });

  // 2. Copies rendues récemment (UNIQUEMENT depuis la table des copies, jamais depuis grades)
  const cutoffMs = Date.now() - 21 * 24 * 60 * 60 * 1000;
  const recentSubmissions: RecentUnreadSubmission[] = [];

  for (const sub of copies) {
    // Exclure les brouillons / sessions non terminées
    const status = String(sub.status || "").toUpperCase();
    if (
      status === "IN_PROGRESS" ||
      status === "DRAFT" ||
      status === "STARTED" ||
      status === "PENDING"
    ) {
      continue;
    }
    if (sub.is_submitted === false) continue;

    const rawDate = String(
      sub.submitted_at || sub.completed_at || sub.created_at || ""
    );
    const ts = Date.parse(rawDate);
    if (!Number.isNaN(ts) && ts < cutoffMs) continue;

    const sId = String(sub.student_id || sub.user_id || sub.eleve_id || "");
    const aId = String(sub.assessment_id || sub.exam_id || sub.examen_id || "");
    const st = studentMap.get(sId);
    const examInfo = assessmentById.get(aId);

    recentSubmissions.push({
      id: String(sub.id),
      assessmentId: aId,
      assessmentTitle: examInfo?.title || "Examen / Entraînement",
      subject: examInfo?.subject || "Matière",
      studentName: st?.full_name || "Élève",
      submittedAt: rawDate || new Date().toISOString(),
    });
  }

  // 3. Aperçu des cours par matière (concentré sur À venir + résumé Déjà faits)
  const subjectGroups = new Map<string, SubjectCourseOverview>();
  let upcomingCoursesCount = 0;

  for (const ch of (chaptersData || []) as Record<string, unknown>[]) {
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
      adminName={adminRow?.full_name || "Professeur"}
      studentsCount={students.length}
      examsCount={assessments.length}
      upcomingCoursesCount={upcomingCoursesCount}
      studentAverages={studentAverages}
      coursesBySubject={coursesBySubject}
      recentSubmissions={recentSubmissions}
      dbOpenedIds={dbOpenedIds}
    />
  );
}

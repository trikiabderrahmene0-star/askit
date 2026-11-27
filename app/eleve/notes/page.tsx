import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentGradesClient, {
  StudentGradeItem,
  StudentPublishedAverage,
} from "@/components/StudentGradesClient";

export default async function StudentNotesPage() {
  const session = await getSession();
  if (!session || session.role !== "ELEVE") {
    redirect("/login");
  }

  const [
    { data: studentRow },
    { data: gradesData },
    { data: publishedData },
    { data: examsData },
    { data: submissionsData },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("full_name, class_id")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("grades")
      .select("*")
      .eq("student_id", session.userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("published_averages")
      .select("*")
      .eq("student_id", session.userId)
      .order("published_at", { ascending: false }),
    supabase
      .from("assessments")
      .select("id, result_release")
      .eq("mode", "EXAM"),
    supabase
      .from("submissions")
      .select("assessment_id, answers")
      .eq("student_id", session.userId),
  ]);

  let classInfo: { name: string; academic_year: string } | null = null;
  if (studentRow?.class_id) {
    const { data: cls } = await supabase
      .from("classes")
      .select("name, academic_year")
      .eq("id", studentRow.class_id)
      .single();
    classInfo = cls;
  }

  const releaseMap = new Map(
    (examsData || []).map((a) => [a.id, a.result_release])
  );
  const validatedSubMap = new Map(
    (submissionsData || []).map((s) => [
      s.assessment_id,
      Boolean(s.answers?.__teacher_review?.validated),
    ])
  );

  // Filtrer les notes d'examens en attente de validation professeur
  const visibleGrades = (gradesData || []).filter((g) => {
    if (g.type !== "EXAM" || !g.assessment_id) return true;
    const releaseMode = releaseMap.get(g.assessment_id);
    const isIndividuallyValidated =
      validatedSubMap.get(g.assessment_id) === true;
    return releaseMode === "IMMEDIATE" || isIndividuallyValidated;
  });

  const formattedGrades: (StudentGradeItem & { is_absent?: boolean })[] =
    visibleGrades.map((g) => ({
      id: g.id,
      subject: g.subject || "Général",
      title: g.title || "Évaluation",
      score: Number(g.score),
      max_score: Number(g.max_score) || 20,
      coefficient: Number(g.coefficient) || 1,
      is_absent: Boolean(g.is_absent),
      type: g.type || "MANUAL",
      trimester: g.trimester || null,
      period_month: g.period_month || null,
      comment: g.comment || null,
      created_at: g.created_at,
    }));

  const formattedAverages: StudentPublishedAverage[] = (
    publishedData || []
  ).map((p) => ({
    id: p.id,
    period_type: p.period_type,
    period_key: p.period_key,
    period_label: p.period_label,
    average_20: Number(p.average_20),
    appreciation: p.appreciation || null,
    published_at: p.published_at,
  }));

  return (
    <StudentGradesClient
      grades={formattedGrades}
      publishedAverages={formattedAverages}
      studentInfo={{
        fullName: studentRow?.full_name || "Élève",
        className: classInfo?.name || "Non renseignée",
        academicYear: classInfo?.academic_year || "2026-2027",
      }}
    />
  );
}

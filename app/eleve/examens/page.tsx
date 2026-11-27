import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentExamsClient, {
  StudentExamItem,
  ExamStatus,
} from "@/components/StudentExamsClient";

export default async function StudentExamsPage() {
  const session = await getSession();
  if (!session || session.role !== "ELEVE") {
    redirect("/login");
  }

  const [
    { data: studentRow },
    { data: examsData },
    { data: submissionsData },
    { data: draftsData },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("class_id")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("assessments")
      .select("*")
      .eq("mode", "EXAM")
      .eq("status", "PUBLISHED")
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("assessment_id ,answers ,score, max_score, submitted_at")
      .eq("student_id", session.userId),
    supabase
      .from("session_drafts")
      .select("assessment_id, answers, seconds_left")
      .eq("student_id", session.userId),
  ]);

  const classId = studentRow?.class_id || null;

  // Filtrage des examens attribués à la classe de l'élève ou à lui-même
  const assignedExams = (examsData || []).filter((exam) => {
    const targets: string[] = Array.isArray(exam.target_ids)
      ? exam.target_ids
      : [];
    if (targets.length === 0) return true;
    if (exam.target_type === "CLASSES") {
      return Boolean(classId && targets.includes(classId));
    }
    return targets.includes(session.userId);
  });

  const submissionsMap = new Map(
    (submissionsData || []).map((s) => [s.assessment_id, s])
  );
  const draftsMap = new Map(
    (draftsData || []).map((d) => [d.assessment_id, d])
  );

  const formattedExams: StudentExamItem[] = assignedExams.map((exam) => {
    const sub = submissionsMap.get(exam.id);
    const draft = draftsMap.get(exam.id);

    let status: ExamStatus = "TODO";
    if (sub) {
      status = "COMPLETED";
    } else if (draft) {
      status = "IN_PROGRESS";
    }

    const answeredCount =
      draft && draft.answers && typeof draft.answers === "object"
        ? Object.values(draft.answers).filter(
            (arr) => Array.isArray(arr) && arr.length > 0 && arr[0] !== ""
          ).length
        : 0;

    return {
      id: exam.id,
      title: exam.title,
      subject: exam.subject || "Général",
      difficulty: exam.difficulty || "Intermédiaire",
      grading_mode: exam.grading_mode || "20",
      coefficient: Number(exam.coefficient) || 1,
      timer_mode: exam.timer_mode || "NONE",
      timer_value: Number(exam.timer_value) || 0,
      result_release:
        sub?.answers?.__teacher_review?.validated === true
          ? "IMMEDIATE"
          : exam.result_release || "DEFERRED",
      due_date: exam.due_date || null,
      questions_count: Array.isArray(exam.questions) ? exam.questions.length : 0,
      status,
      answered_count: answeredCount,
      seconds_left: draft?.seconds_left ?? 0,
      score: sub?.score ?? null,
      max_score: sub?.max_score ?? null,
      submitted_at: sub?.submitted_at ?? null,
      created_at: exam.created_at,
    };
  });

  return <StudentExamsClient exams={formattedExams} />;
}
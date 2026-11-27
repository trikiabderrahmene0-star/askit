import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import ExamCopiesReviewClient from "@/components/ExamCopiesReviewClient";

export default async function ExamCopiesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const { id } = await params;

  const [{ data: assessment }, { data: subs }] = await Promise.all([
    supabase
      .from("assessments")
      .select("id, title, subject, grading_mode, coefficient, questions")
      .eq("id", id)
      .single(),
    supabase
      .from("submissions")
      .select("id, student_id, answers, score, max_score, submitted_at")
      .eq("assessment_id", id)
      .order("submitted_at", { ascending: false }),
  ]);

  if (!assessment) {
    redirect("/admin/examens");
  }

  const studentIds = Array.from(new Set((subs || []).map((s) => s.student_id)));
  let nameMap = new Map<string, string>();

  if (studentIds.length > 0) {
    const { data: usersData } = await supabase
      .from("users")
      .select("id, full_name")
      .in("id", studentIds);

    nameMap = new Map((usersData || []).map((u) => [u.id, u.full_name]));
  }

  const enrichedSubmissions = (subs || []).map((s) => ({
    ...s,
    student_name: nameMap.get(s.student_id) || "Élève inconnu",
    is_validated: Boolean(s.answers?.__teacher_review?.validated),
  }));

  return (
    <ExamCopiesReviewClient
      assessment={assessment}
      initialSubmissions={enrichedSubmissions}
    />
  );
}

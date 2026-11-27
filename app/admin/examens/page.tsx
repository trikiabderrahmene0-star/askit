import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import TrainingStudioClient from "@/components/TrainingStudioClient";

export default async function ExamensPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const [
    { data: examsData },
    { data: submissionsData },
    { data: classesData },
    { data: studentsData },
  ] = await Promise.all([
    supabase
      .from("assessments")
      .select("*")
      .eq("mode", "EXAM")
      .order("created_at", { ascending: false }),
    supabase.from("submissions").select("assessment_id"),
    supabase.from("classes").select("id, name").order("name"),
    supabase
      .from("users")
      .select("id, full_name, class_id")
      .eq("role", "ELEVE")
      .order("full_name"),
  ]);

  const countMap = new Map<string, number>();
  (submissionsData || []).forEach((s) => {
    countMap.set(s.assessment_id, (countMap.get(s.assessment_id) || 0) + 1);
  });

  const enrichedExams = (examsData || []).map((exam) => ({
    ...exam,
    submissions_count: countMap.get(exam.id) || 0,
  }));

  return (
    <TrainingStudioClient
      mode="EXAM"
      initialSessions={enrichedExams}
      classes={classesData || []}
      students={studentsData || []}
    />
  );
}
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentTrainingsClient, {
  StudentTrainingItem,
} from "@/components/StudentTrainingsClient";

export default async function StudentTrainingsPage() {
  const session = await getSession();
  if (!session || session.role !== "ELEVE") {
    redirect("/login");
  }

  const [
    { data: studentRow },
    { data: trainingsData },
    { data: submissionsData },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("class_id")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("assessments")
      .select("*")
      .eq("mode", "TRAINING")
      .eq("status", "PUBLISHED")
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("assessment_id, score, max_score")
      .eq("student_id", session.userId),
  ]);

  const classId = studentRow?.class_id || null;

  // Filtrage des entraînements attribués à la classe de l'élève ou à lui-même
  const assignedTrainings = (trainingsData || []).filter((item) => {
    const targets: string[] = Array.isArray(item.target_ids)
      ? item.target_ids
      : [];
    if (targets.length === 0) return true;
    if (item.target_type === "CLASSES") {
      return Boolean(classId && targets.includes(classId));
    }
    return targets.includes(session.userId);
  });

  // Calcul du nombre d'essais et du meilleur score par entraînement
  const statsMap = new Map<
    string,
    { count: number; bestScore: number | null; bestMax: number | null }
  >();

  for (const sub of submissionsData || []) {
    const current = statsMap.get(sub.assessment_id) || {
      count: 0,
      bestScore: null,
      bestMax: null,
    };
    current.count += 1;
    const scoreVal = Number(sub.score);
    if (current.bestScore === null || scoreVal >= current.bestScore) {
      current.bestScore = scoreVal;
      current.bestMax = Number(sub.max_score) || 20;
    }
    statsMap.set(sub.assessment_id, current);
  }

  const formattedTrainings: StudentTrainingItem[] = assignedTrainings.map(
    (tr) => {
      const stats = statsMap.get(tr.id);
      return {
        id: tr.id,
        title: tr.title,
        subject: tr.subject || "Général",
        difficulty: tr.difficulty || "Intermédiaire",
        exercise_type: tr.exercise_type || "MIXTE",
        grading_mode: tr.grading_mode || "20",
        timer_mode: tr.timer_mode || "NONE",
        timer_value: Number(tr.timer_value) || 0,
        result_release: tr.result_release || "IMMEDIATE",
        questions_count: Array.isArray(tr.questions) ? tr.questions.length : 0,
        attempts_count: stats?.count || 0,
        best_score: stats?.bestScore ?? null,
        best_max_score: stats?.bestMax ?? null,
        created_at: tr.created_at,
      };
    }
  );

  return <StudentTrainingsClient trainings={formattedTrainings} />;
}
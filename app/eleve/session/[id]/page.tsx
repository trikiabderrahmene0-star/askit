import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import InteractiveSessionPlayer from "@/components/InteractiveSessionPlayer";
import ExamRecapView from "@/components/ExamRecapView";

export default async function StudentSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  const { data: assessment } = await supabase
    .from("assessments")
    .select("*")
    .eq("id", id)
    .single();

  if (!assessment) {
    redirect("/eleve");
  }

  // Vérification tentative unique si mode EXAM -> affichage strict du récapitulatif verrouillé
  if (assessment.mode === "EXAM" && session.role === "ELEVE") {
    const { data: existingSubmission } = await supabase
      .from("submissions")
      .select("id, answers, score, max_score, submitted_at")
      .eq("assessment_id", id)
      .eq("student_id", session.userId)
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingSubmission) {
      return (
        <div className="py-2">
          <ExamRecapView
            assessment={assessment}
            submission={existingSubmission}
            backHref="/eleve/examens"
          />
        </div>
      );
    }
  }

  // Chargement éventuel du brouillon sauvegardé avant coupure
  const { data: draft } = await supabase
    .from("session_drafts")
    .select("answers, current_index, seconds_left")
    .eq("assessment_id", id)
    .eq("student_id", session.userId)
    .maybeSingle();

  const backHref =
    assessment.mode === "EXAM" ? "/eleve/examens" : "/eleve/entrainements";

  return (
    <div className="py-2">
      <InteractiveSessionPlayer
        sessionData={assessment}
        previewMode={false}
        backHref={backHref}
        initialDraft={draft}
      />
    </div>
  );
}

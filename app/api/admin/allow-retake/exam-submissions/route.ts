import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const assessmentId = searchParams.get("assessmentId");
    if (!assessmentId) {
      return NextResponse.json(
        { error: "assessmentId manquant" },
        { status: 400 }
      );
    }

    const [{ data: assessment }, { data: subs, error }] = await Promise.all([
      supabase
        .from("assessments")
        .select("id, title, grading_mode, questions")
        .eq("id", assessmentId)
        .single(),
      supabase
        .from("submissions")
        .select("id, student_id, answers, score, max_score, submitted_at")
        .eq("assessment_id", assessmentId)
        .order("submitted_at", { ascending: false }),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const studentIds = Array.from(
      new Set((subs || []).map((s) => s.student_id))
    );
    let nameMap = new Map<string, string>();

    if (studentIds.length > 0) {
      const { data: usersData } = await supabase
        .from("users")
        .select("id, full_name")
        .in("id", studentIds);

      nameMap = new Map((usersData || []).map((u) => [u.id, u.full_name]));
    }

    const enriched = (subs || []).map((s) => ({
      ...s,
      student_name: nameMap.get(s.student_id) || "Élève inconnu",
      is_validated: Boolean(s.answers?.__teacher_review?.validated),
    }));

    return NextResponse.json({
      assessment,
      submissions: enriched,
    });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

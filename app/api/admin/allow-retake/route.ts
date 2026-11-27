import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json(
        { error: "Accès réservé au professeur" },
        { status: 403 }
      );
    }

    const { assessmentId, studentId } = await request.json();
    if (!assessmentId || !studentId) {
      return NextResponse.json(
        { error: "assessmentId et studentId sont requis." },
        { status: 400 }
      );
    }

    // 1. Supprimer la copie rendue (déverrouille l'examen pour l'élève)
    const { error: subError } = await supabase
      .from("submissions")
      .delete()
      .eq("assessment_id", assessmentId)
      .eq("student_id", studentId);

    if (subError) {
      return NextResponse.json({ error: subError.message }, { status: 500 });
    }

    // 2. Supprimer tout brouillon / chronomètre restant
    await supabase
      .from("session_drafts")
      .delete()
      .eq("assessment_id", assessmentId)
      .eq("student_id", studentId);

    // 3. Supprimer l'ancienne note automatique associée dans le bulletin
    await supabase
      .from("grades")
      .delete()
      .eq("assessment_id", assessmentId)
      .eq("student_id", studentId)
      .eq("type", "EXAM");

    return NextResponse.json({
      success: true,
      message: "L'élève est autorisé à repasser l'examen.",
    });
  } catch (err) {
    console.error("Erreur allow-retake :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
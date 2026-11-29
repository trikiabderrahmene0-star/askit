import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();

    const { data, error } = await supabase
      .from("assessments")
      .insert({
        created_by: session.userId,
        mode: body.mode || "TRAINING",
        title: body.title,
        subject: body.subject,
        language: body.language,
        difficulty: body.difficulty,
        exercise_type: body.exerciseType,
        instructions: body.instructions,
        source_content: body.sourceContent,
        target_type: body.targetType,
        target_ids: body.targetIds,
        grading_mode: body.gradingMode,
        coefficient: Number(body.coefficient) || 1,
        timer_mode: body.timerMode,
        timer_value: Number(body.timerValue) || 0,
        result_release: body.resultRelease,
        questions: body.questions,
        status: "PUBLISHED",
      })
      .select()
      .single();

    if (error) {
      console.error("Erreur insertion assessment :", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ assessment: data });
  } catch (err) {
    console.error("Erreur serveur assessments :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();
    const { id } = body;
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    // Publication rapide des résultats d'un examen différé
    if (Object.keys(body).length === 2 && body.resultRelease !== undefined) {
      const { error } = await supabase
        .from("assessments")
        .update({ result_release: body.resultRelease })
        .eq("id", id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true });
    }

    // Édition complète d'une session (paramètres, temps, questions, choix)
    const updatePayload: Record<string, unknown> = {};
    if (body.title !== undefined) updatePayload.title = body.title;
    if (body.subject !== undefined) updatePayload.subject = body.subject;
    if (body.language !== undefined) updatePayload.language = body.language;
    if (body.difficulty !== undefined) updatePayload.difficulty = body.difficulty;
    if (body.exerciseType !== undefined) updatePayload.exercise_type = body.exerciseType;
    if (body.instructions !== undefined) updatePayload.instructions = body.instructions;
    if (body.sourceContent !== undefined) updatePayload.source_content = body.sourceContent;
    if (body.targetType !== undefined) updatePayload.target_type = body.targetType;
    if (body.targetIds !== undefined) updatePayload.target_ids = body.targetIds;
    if (body.gradingMode !== undefined) updatePayload.grading_mode = body.gradingMode;
    if (body.coefficient !== undefined) updatePayload.coefficient = Number(body.coefficient) || 1;
    if (body.timerMode !== undefined) updatePayload.timer_mode = body.timerMode;
    if (body.timerValue !== undefined) updatePayload.timer_value = Number(body.timerValue) || 0;
    if (body.resultRelease !== undefined) updatePayload.result_release = body.resultRelease;
    if (body.questions !== undefined) updatePayload.questions = body.questions;

    const { data, error } = await supabase
      .from("assessments")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Erreur mise à jour assessment :", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, assessment: data });
  } catch (err) {
    console.error("Erreur serveur PATCH assessments :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    const { error } = await supabase.from("assessments").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

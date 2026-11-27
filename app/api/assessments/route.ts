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

    const { id, resultRelease } = await request.json();
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    const { error } = await supabase
      .from("assessments")
      .update({ result_release: resultRelease })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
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
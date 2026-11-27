import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ELEVE") {
      return NextResponse.json({ ok: true });
    }

    const { assessmentId, answers, currentIndex, secondsLeft } =
      await request.json();

    if (!assessmentId) {
      return NextResponse.json({ error: "assessmentId requis" }, { status: 400 });
    }

    const { error } = await supabase.from("session_drafts").upsert(
      {
        assessment_id: assessmentId,
        student_id: session.userId,
        answers: answers || {},
        current_index: Number(currentIndex) || 0,
        seconds_left: Number(secondsLeft) || 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "assessment_id,student_id" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "Erreur sauvegarde brouillon" }, { status: 500 });
  }
}
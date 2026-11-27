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
    const {
      classId = null,
      subject,
      title,
      type = "DEVOIR_TABLE",
      maxScore = 20,
      bringTo20 = false,
      coefficient = 1,
      trimester = "T1",
      periodMonth,
      entries = [],
    } = body;

    if (!subject?.trim() || !title?.trim()) {
      return NextResponse.json(
        { error: "La matière et l'intitulé de l'évaluation sont obligatoires." },
        { status: 400 }
      );
    }

    const validEntries = (
      Array.isArray(entries) ? entries : []
    ).filter(
      (e: { studentId?: string; score?: string | number }) =>
        e.studentId &&
        e.score !== "" &&
        e.score !== null &&
        e.score !== undefined &&
        !Number.isNaN(Number(e.score))
    );

    if (validEntries.length === 0) {
      return NextResponse.json(
        { error: "Veuillez saisir au moins une note valide." },
        { status: 400 }
      );
    }

    const rawMax = Number(maxScore) > 0 ? Number(maxScore) : 20;
    const finalMax = bringTo20 ? 20 : rawMax;
    const parsedCoeff = Number(coefficient) > 0 ? Number(coefficient) : 1;

    const rowsToInsert = validEntries.map(
      (entry: {
        studentId: string;
        classId?: string | null;
        score: string | number;
        comment?: string;
      }) => {
        const rawScore = Number(entry.score);
        const finalScore =
          bringTo20 && rawMax !== 20
            ? Math.round((rawScore / rawMax) * 20 * 100) / 100
            : rawScore;

        return {
          student_id: entry.studentId,
          class_id: entry.classId || classId || null,
          subject: subject.trim(),
          title: title.trim(),
          type,
          score: finalScore,
          max_score: finalMax,
          coefficient: parsedCoeff,
          trimester,
          period_month: periodMonth || new Date().toISOString().slice(0, 7),
          comment: entry.comment?.trim() || null,
        };
      }
    );

    const { data, error } = await supabase
      .from("grades")
      .insert(rowsToInsert)
      .select("*");

    if (error) {
      console.error("Erreur insertion notes :", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ grades: data || [] });
  } catch (err) {
    console.error("Erreur serveur grades :", err);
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

    const { error } = await supabase.from("grades").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
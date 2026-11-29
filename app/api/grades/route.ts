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

    const rawMax = Number(maxScore) > 0 ? Number(maxScore) : 20;
    const finalMax = bringTo20 ? 20 : rawMax;
    const parsedCoeff = Number(coefficient) > 0 ? Number(coefficient) : 1;
    const finalMonth = periodMonth || new Date().toISOString().slice(0, 7);

    const allEntries = Array.isArray(entries) ? entries : [];

    const toInsert: Record<string, unknown>[] = [];
    const toUpdate: { id: string; payload: Record<string, unknown> }[] = [];
    const toDeleteIds: string[] = [];

    for (const entry of allEntries as {
      gradeId?: string | null;
      studentId?: string;
      classId?: string | null;
      score?: string | number | null;
      comment?: string;
    }[]) {
      if (!entry.studentId) continue;

      const hasScore =
        entry.score !== "" &&
        entry.score !== null &&
        entry.score !== undefined &&
        !Number.isNaN(Number(entry.score));

      if (!hasScore) {
        if (entry.gradeId) {
          toDeleteIds.push(entry.gradeId);
        }
        continue;
      }

      const rawScore = Number(entry.score);
      const finalScore =
        bringTo20 && rawMax !== 20
          ? Math.round((rawScore / rawMax) * 20 * 100) / 100
          : rawScore;

      const rowPayload = {
        student_id: entry.studentId,
        class_id: entry.classId || classId || null,
        subject: subject.trim(),
        title: title.trim(),
        type,
        score: finalScore,
        max_score: finalMax,
        coefficient: parsedCoeff,
        trimester,
        period_month: finalMonth,
        comment: entry.comment?.trim() || null,
      };

      if (entry.gradeId) {
        toUpdate.push({ id: entry.gradeId, payload: rowPayload });
      } else {
        toInsert.push(rowPayload);
      }
    }

    if (
      toInsert.length === 0 &&
      toUpdate.length === 0 &&
      toDeleteIds.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Veuillez saisir au moins une note valide (les cases laissées vides pourront être complétées plus tard).",
        },
        { status: 400 }
      );
    }

    let insertedGrades: Record<string, unknown>[] = [];
    if (toInsert.length > 0) {
      const { data, error } = await supabase
        .from("grades")
        .insert(toInsert)
        .select("*");

      if (error) {
        console.error("Erreur insertion notes :", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      insertedGrades = data || [];
    }

    const updatedGrades: Record<string, unknown>[] = [];
    for (const item of toUpdate) {
      const { data, error } = await supabase
        .from("grades")
        .update(item.payload)
        .eq("id", item.id)
        .select("*")
        .single();

      if (error) {
        console.error("Erreur mise à jour note :", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      if (data) updatedGrades.push(data);
    }

    if (toDeleteIds.length > 0) {
      const { error } = await supabase
        .from("grades")
        .delete()
        .in("id", toDeleteIds);

      if (error) {
        console.error("Erreur suppression note vidée :", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      grades: insertedGrades,
      updatedGrades,
      deletedIds: toDeleteIds,
    });
  } catch (err) {
    console.error("Erreur serveur grades :", err);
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
      return NextResponse.json({ error: "ID de note manquant" }, { status: 400 });
    }

    if (
      body.score === "" ||
      body.score === null ||
      body.score === undefined ||
      Number.isNaN(Number(body.score))
    ) {
      return NextResponse.json(
        { error: "Veuillez renseigner une note numérique valide." },
        { status: 400 }
      );
    }

    const updatePayload: Record<string, unknown> = {
      score: Number(body.score),
    };

    if (body.maxScore !== undefined && Number(body.maxScore) > 0) {
      updatePayload.max_score = Number(body.maxScore);
    }
    if (body.coefficient !== undefined && Number(body.coefficient) > 0) {
      updatePayload.coefficient = Number(body.coefficient);
    }
    if (body.subject !== undefined && String(body.subject).trim()) {
      updatePayload.subject = String(body.subject).trim();
    }
    if (body.title !== undefined && String(body.title).trim()) {
      updatePayload.title = String(body.title).trim();
    }
    if (body.trimester !== undefined) {
      updatePayload.trimester = body.trimester;
    }
    if (body.periodMonth !== undefined) {
      updatePayload.period_month = body.periodMonth;
    }
    if (body.comment !== undefined) {
      updatePayload.comment = body.comment ? String(body.comment).trim() : null;
    }

    const { data, error } = await supabase
      .from("grades")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      console.error("Erreur PATCH grade :", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ grade: data });
  } catch (err) {
    console.error("Erreur serveur PATCH grade :", err);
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

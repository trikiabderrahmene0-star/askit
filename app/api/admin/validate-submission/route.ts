import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }

    const {
      submissionId,
      assessmentId,
      studentId,
      questionDecisions,
      score,
      maxScore,
    } = await request.json();

    if (!submissionId || !assessmentId || !studentId) {
      return NextResponse.json(
        { error: "Paramètres manquants." },
        { status: 400 }
      );
    }

    // 1. Récupérer la copie et l'examen
    const [{ data: sub }, { data: assessment }, { data: student }] =
      await Promise.all([
        supabase
          .from("submissions")
          .select("answers")
          .eq("id", submissionId)
          .single(),
        supabase
          .from("assessments")
          .select("title, subject, coefficient")
          .eq("id", assessmentId)
          .single(),
        supabase
          .from("users")
          .select("class_id")
          .eq("id", studentId)
          .single(),
      ]);

    const updatedAnswers = {
      ...(sub?.answers || {}),
      __teacher_review: {
        validated: true,
        validatedAt: new Date().toISOString(),
        questionDecisions: questionDecisions || {},
      },
    };

    const parsedScore = Math.round(Number(score) * 100) / 100;
    const parsedMax = Number(maxScore) > 0 ? Number(maxScore) : 20;

    // 2. Mettre à jour la copie rendue
    const { error: subErr } = await supabase
      .from("submissions")
      .update({
        score: parsedScore,
        max_score: parsedMax,
        answers: updatedAnswers,
      })
      .eq("id", submissionId);

    if (subErr) {
      return NextResponse.json({ error: subErr.message }, { status: 500 });
    }

    // 3. Mettre à jour (ou créer) la note dans le bulletin
    const { data: existingGrade } = await supabase
      .from("grades")
      .select("id")
      .eq("assessment_id", assessmentId)
      .eq("student_id", studentId)
      .eq("type", "EXAM")
      .maybeSingle();

    if (existingGrade) {
      await supabase
        .from("grades")
        .update({
          score: parsedScore,
          max_score: parsedMax,
        })
        .eq("id", existingGrade.id);
    } else if (assessment) {
      await supabase.from("grades").insert({
        student_id: studentId,
        class_id: student?.class_id || null,
        assessment_id: assessmentId,
        subject: assessment.subject,
        title: assessment.title,
        type: "EXAM",
        score: parsedScore,
        max_score: parsedMax,
        coefficient: Number(assessment.coefficient) || 1,
      });
    }

    return NextResponse.json({
      success: true,
      score: parsedScore,
      maxScore: parsedMax,
    });
  } catch (err) {
    console.error("Erreur validate-submission :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

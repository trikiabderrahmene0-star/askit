import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import {
  evaluateWrittenAnswer,
  evaluateSummaryAnswer,
  normalizeBase,
  type PrecisionLevel,
} from "@/lib/answer-evaluation";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { assessmentId, answers, preview = false } = await request.json();

    const { data: assessment, error } = await supabase
      .from("assessments")
      .select("*")
      .eq("id", assessmentId)
      .single();

    if (error || !assessment) {
      return NextResponse.json({ error: "Session introuvable" }, { status: 404 });
    }

    if (!preview && session.role === "ELEVE" && assessment.mode === "EXAM") {
      const { data: existingSub } = await supabase
        .from("submissions")
        .select("id")
        .eq("assessment_id", assessment.id)
        .eq("student_id", session.userId)
        .maybeSingle();

      if (existingSub) {
        return NextResponse.json(
          { error: "Tentative unique : vous avez déjà validé cet examen." },
          { status: 409 }
        );
      }
    }

    const questions = assessment.questions || [];
    let totalRawPoints = 0;
    let earnedRawPoints = 0;

    const details = questions.map(
      (q: {
        id: string;
        type: string;
        prompt: string;
        options: string[];
        correctAnswers: string[];
        precisionLevel?: PrecisionLevel;
        explanation: string;
        points: number;
      }) => {
        const qPoints = Number(q.points) || 1;
        totalRawPoints += qPoints;

        const userAns: string[] = Array.isArray(answers[q.id])
          ? answers[q.id]
          : answers[q.id]
          ? [String(answers[q.id])]
          : [];

        let isCorrect = false;

        if (q.type === "QCM_MULTIPLE") {
          const expected = [...(q.correctAnswers || [])]
            .map(normalizeBase)
            .sort();
          const given = [...userAns].map(normalizeBase).sort();
          isCorrect =
            expected.length === given.length &&
            expected.every((val, idx) => val === given[idx]);
        } else if (q.type === "ORDRE_IDEES") {
          const expected = (q.correctAnswers || [])
            .map((v) => String(v || "").trim())
            .filter(Boolean);
          const given = userAns
            .map((v) => String(v || "").trim())
            .filter(Boolean);
          isCorrect =
            expected.length > 0 &&
            expected.length === given.length &&
            expected.every(
              (val, idx) => normalizeBase(given[idx]) === normalizeBase(val)
            );
        } else if (q.type === "RESUME_TEXTE") {
          isCorrect = evaluateSummaryAnswer(
            userAns[0] || "",
            q.correctAnswers || []
          );
        } else if (
          q.type === "REPONSE_COURTE" ||
          q.type === "TEXTE_A_TROUS" ||
          q.type === "SYNONYME_OPPOSE"
        ) {
          isCorrect = evaluateWrittenAnswer(
            userAns,
            q.correctAnswers || [],
            q.precisionLevel ||
              (q.type === "SYNONYME_OPPOSE" ? "MODERE" : "SOUPLE")
          );
        } else {
          const expected = normalizeBase(q.correctAnswers?.[0] || "");
          const given = normalizeBase(userAns[0] || "");
          isCorrect = expected !== "" && expected === given;
        }

        if (isCorrect) {
          earnedRawPoints += qPoints;
        }

        return {
          questionId: q.id,
          isCorrect,
          userAnswers: userAns,
          correctAnswers: (q.correctAnswers || []).filter((c) =>
            String(c || "").trim()
          ),
          explanation: q.explanation,
          pointsEarned: isCorrect ? qPoints : 0,
          maxPoints: qPoints,
        };
      }
    );

    let maxScore = 20;
    let finalScore = 0;

    if (assessment.grading_mode === "PER_QUESTION") {
      maxScore = totalRawPoints;
      finalScore = earnedRawPoints;
    } else {
      maxScore = Number(assessment.grading_mode) || 20;
      finalScore =
        totalRawPoints > 0
          ? Math.round((earnedRawPoints / totalRawPoints) * maxScore * 100) / 100
          : 0;
    }

    if (!preview && session.role === "ELEVE") {
      await supabase.from("submissions").insert({
        assessment_id: assessment.id,
        student_id: session.userId,
        answers,
        score: finalScore,
        max_score: maxScore,
      });

      await supabase
        .from("session_drafts")
        .delete()
        .eq("assessment_id", assessment.id)
        .eq("student_id", session.userId);

      if (assessment.mode === "EXAM") {
        const { data: studentRow } = await supabase
          .from("users")
          .select("class_id")
          .eq("id", session.userId)
          .single();

        await supabase.from("grades").insert({
          student_id: session.userId,
          class_id: studentRow?.class_id || null,
          assessment_id: assessment.id,
          subject: assessment.subject,
          title: assessment.title,
          score: finalScore,
          max_score: maxScore,
          coefficient: Number(assessment.coefficient) || 1,
          type: "EXAM",
        });
      }
    }

    return NextResponse.json({
      score: finalScore,
      maxScore,
      resultRelease: assessment.result_release,
      details:
        assessment.result_release === "IMMEDIATE" || preview ? details : [],
    });
  } catch (err) {
    console.error("Erreur correction :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { periodType, periodKey, periodLabel, items } = await request.json();

    if (!periodType || !periodKey || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Aucune moyenne à finaliser pour cette période." },
        { status: 400 }
      );
    }

    const rows = items.map(
      (item: {
        studentId: string;
        classId: string | null;
        average20: number;
        appreciation?: string;
      }) => ({
        student_id: item.studentId,
        class_id: item.classId || null,
        period_type: periodType,
        period_key: periodKey,
        period_label: periodLabel,
        average_20: Number(item.average20),
        appreciation: item.appreciation?.trim() || null,
        published_by: session.userId,
        published_at: new Date().toISOString(),
      })
    );

    const { data, error } = await supabase
      .from("published_averages")
      .upsert(rows, { onConflict: "student_id,period_type,period_key" })
      .select("*");

    if (error) {
      console.error("Erreur délibération :", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ published: data || [] });
  } catch (err) {
    console.error("Erreur serveur deliberate :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
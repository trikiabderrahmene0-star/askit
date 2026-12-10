import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const body = await request.json();
    const ids: string[] = Array.isArray(body.submissionIds)
      ? body.submissionIds.map((x: unknown) => String(x))
      : body.submissionId
      ? [String(body.submissionId)]
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ ok: true });
    }

    const rows = ids.map((id) => ({
      submission_id: id,
      opened_at: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from("admin_opened_submissions")
      .upsert(rows, { onConflict: "submission_id" });

    if (error) {
      // On renvoie ok: true pour ne pas bloquer l'interface si la table SQL n'est pas encore créée
      return NextResponse.json({ ok: true, warning: error.message });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

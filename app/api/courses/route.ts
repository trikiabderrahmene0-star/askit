import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    let query = supabase
      .from("course_chapters")
      .select("*")
      .order("subject", { ascending: true })
      .order("chapter_number", { ascending: true })
      .order("created_at", { ascending: true });

    if (session.role === "ELEVE") {
      const { data: studentRow } = await supabase
        .from("users")
        .select("class_id")
        .eq("id", session.userId)
        .single();

      if (studentRow?.class_id) {
        query = query.or(
          `class_id.is.null,class_id.eq.${studentRow.class_id}`
        );
      } else {
        query = query.is("class_id", null);
      }
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const normalized = (data || []).map((row) => ({
      ...row,
      points: Array.isArray(row.points) ? row.points : [],
      resources: Array.isArray(row.resources) ? row.resources : [],
    }));

    return NextResponse.json({ chapters: normalized });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const body = await request.json();
    const subject = String(body.subject || "").trim();
    const title = String(body.title || "").trim();

    if (!subject || !title) {
      return NextResponse.json(
        { error: "La matière et le titre du chapitre sont obligatoires." },
        { status: 400 }
      );
    }

    const isCompleted = Boolean(body.is_completed);
    const points = Array.isArray(body.points) ? body.points : [];

    const { data, error } = await supabase
      .from("course_chapters")
      .insert({
        subject,
        chapter_number: Number(body.chapter_number) || 1,
        title,
        description: String(body.description || "").trim(),
        is_completed: isCompleted,
        completed_at: isCompleted ? new Date().toISOString() : null,
        points,
        resources: Array.isArray(body.resources) ? body.resources : [],
        class_id: body.class_id ? String(body.class_id) : null,
        created_by: session.userId,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      chapter: {
        ...data,
        points: Array.isArray(data.points) ? data.points : [],
        resources: Array.isArray(data.resources) ? data.resources : [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body.subject === "string" && body.subject.trim()) {
      updates.subject = body.subject.trim();
    }
    if (typeof body.title === "string" && body.title.trim()) {
      updates.title = body.title.trim();
    }
    if (typeof body.description === "string") {
      updates.description = body.description.trim();
    }
    if (typeof body.chapter_number === "number") {
      updates.chapter_number = body.chapter_number;
    }
    if (typeof body.is_completed === "boolean") {
      updates.is_completed = body.is_completed;
      updates.completed_at = body.is_completed
        ? new Date().toISOString()
        : null;
    }
    if (Array.isArray(body.points)) {
      updates.points = body.points;
    }
    if (Array.isArray(body.resources)) {
      updates.resources = body.resources;
    }
    if ("class_id" in body) {
      updates.class_id = body.class_id ? String(body.class_id) : null;
    }

    const { data, error } = await supabase
      .from("course_chapters")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      chapter: {
        ...data,
        points: Array.isArray(data.points) ? data.points : [],
        resources: Array.isArray(data.resources) ? data.resources : [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    const { error } = await supabase
      .from("course_chapters")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

function detectFileCategory(fileName: string, mimeType: string): string {
  const lower = fileName.toLowerCase();
  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) return "PDF";
  if (
    lower.endsWith(".doc") ||
    lower.endsWith(".docx") ||
    mimeType.includes("word")
  ) {
    return "WORD";
  }
  if (
    lower.endsWith(".ppt") ||
    lower.endsWith(".pptx") ||
    mimeType.includes("presentation") ||
    mimeType.includes("powerpoint")
  ) {
    return "PPT";
  }
  if (
    mimeType.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg)$/i.test(lower)
  ) {
    return "IMAGE";
  }
  return "OTHER";
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const title = String(formData.get("title") || "").trim();
    const subject = String(formData.get("subject") || "Général").trim();
    const description = String(formData.get("description") || "").trim();
    const targetType = String(formData.get("targetType") || "CLASSES");
    const targetIdsRaw = String(formData.get("targetIds") || "[]");

    if (!file) {
      return NextResponse.json(
        { error: "Veuillez sélectionner un fichier." },
        { status: 400 }
      );
    }

    let targetIds: string[] = [];
    try {
      targetIds = JSON.parse(targetIdsRaw);
    } catch {
      targetIds = [];
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const folder = session.role === "ELEVE" ? "students" : "teachers";
    const storagePath = `${folder}/${Date.now()}_${safeName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from("documents")
      .upload(storagePath, buffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      console.error("Erreur upload Storage :", uploadError);
      return NextResponse.json(
        { error: `Erreur stockage : ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("documents")
      .getPublicUrl(storagePath);

    const fileCategory = detectFileCategory(file.name, file.type);

    const { data: insertedDoc, error: dbError } = await supabase
      .from("documents")
      .insert({
        title: title || file.name,
        subject: subject || "Général",
        description,
        file_name: file.name,
        file_url: publicUrlData.publicUrl,
        file_type: fileCategory,
        file_size: file.size,
        uploaded_by: session.userId,
        sender_role: session.role === "ELEVE" ? "ELEVE" : "PROF",
        target_type: targetType,
        target_ids: targetIds,
      })
      .select()
      .single();

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    return NextResponse.json({ document: insertedDoc });
  } catch (err) {
    console.error("Erreur serveur documents :", err);
    return NextResponse.json(
      { error: "Erreur serveur lors de l'envoi du fichier." },
      { status: 500 }
    );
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

    const { error } = await supabase.from("documents").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
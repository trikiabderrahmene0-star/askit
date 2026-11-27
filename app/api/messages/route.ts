import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();
    const {
      targetType = "STUDENT", // "STUDENT" ou "CLASS"
      receiverId,
      classId,
      subject = "",
      content,
    } = body;

    if (!content || !String(content).trim()) {
      return NextResponse.json(
        { error: "Le contenu du message ne peut pas être vide." },
        { status: 400 }
      );
    }

    const cleanContent = String(content).trim();
    const cleanSubject = String(subject || "").trim() || null;

    // Cas 1 : Annonce envoyée par le professeur à toute une classe
    if (targetType === "CLASS") {
      if (session.role === "ELEVE") {
        return NextResponse.json({ error: "Action réservée au professeur" }, { status: 403 });
      }
      if (!classId) {
        return NextResponse.json(
          { error: "Veuillez sélectionner une classe destinataire." },
          { status: 400 }
        );
      }

      const { data: classStudents, error: stError } = await supabase
        .from("users")
        .select("id")
        .eq("role", "ELEVE")
        .eq("class_id", classId);

      if (stError) {
        return NextResponse.json({ error: stError.message }, { status: 500 });
      }

      if (!classStudents || classStudents.length === 0) {
        return NextResponse.json(
          { error: "Cette classe ne contient aucun élève pour le moment." },
          { status: 400 }
        );
      }

      const rowsToInsert = classStudents.map((st) => ({
        sender_id: session.userId,
        receiver_id: st.id,
        class_id: classId,
        subject: cleanSubject,
        content: cleanContent,
        is_read: false,
        is_announcement: true,
      }));

      const { data: inserted, error: insertError } = await supabase
        .from("messages")
        .insert(rowsToInsert)
        .select("*");

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      return NextResponse.json({
        messages: inserted || [],
        recipientsCount: classStudents.length,
      });
    }

    // Cas 2 : Message direct ou réponse dans un fil de conversation
    if (!receiverId) {
      return NextResponse.json(
        { error: "Destinataire manquant." },
        { status: 400 }
      );
    }

    const { data: insertedSingle, error: singleError } = await supabase
      .from("messages")
      .insert({
        sender_id: session.userId,
        receiver_id: receiverId,
        class_id: classId || null,
        subject: cleanSubject,
        content: cleanContent,
        is_read: false,
        is_announcement: false,
      })
      .select("*")
      .single();

    if (singleError) {
      return NextResponse.json({ error: singleError.message }, { status: 500 });
    }

    return NextResponse.json({
      messages: insertedSingle ? [insertedSingle] : [],
      recipientsCount: 1,
    });
  } catch (err) {
    console.error("Erreur serveur POST /api/messages :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { senderId } = await request.json();
    if (!senderId) {
      return NextResponse.json({ error: "senderId requis" }, { status: 400 });
    }

    const { error } = await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("sender_id", senderId)
      .eq("receiver_id", session.userId)
      .eq("is_read", false);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

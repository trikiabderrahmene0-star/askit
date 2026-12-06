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
      targetType = "STUDENT",
      receiverId,
      classId,
      subject = "",
      content = "",
      imageUrl = null,
    } = body;

    const cleanContent = String(content || "").trim();
    const cleanSubject = String(subject || "").trim() || null;
    const cleanImageUrl =
      typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : null;

    if (!cleanContent && !cleanImageUrl) {
      return NextResponse.json(
        { error: "Le message ou la photo ne peut pas être vide." },
        { status: 400 }
      );
    }

    // Cas 1 : Annonce envoyée par le professeur à toute une classe
    if (targetType === "CLASS") {
      if (session.role === "ELEVE") {
        return NextResponse.json(
          { error: "Action réservée au professeur" },
          { status: 403 }
        );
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
        image_url: cleanImageUrl,
        is_read: false,
        is_announcement: true,
      }));

      let { data: inserted, error: insertError } = await supabase
        .from("messages")
        .insert(rowsToInsert)
        .select("*");

      // Fallback si la colonne image_url n'a pas encore été ajoutée en SQL
      if (insertError && insertError.message?.includes("image_url")) {
        const fallbackRows = classStudents.map((st) => ({
          sender_id: session.userId,
          receiver_id: st.id,
          class_id: classId,
          subject: cleanSubject,
          content: cleanContent,
          is_read: false,
          is_announcement: true,
        }));
        const retry = await supabase
          .from("messages")
          .insert(fallbackRows)
          .select("*");
        inserted = retry.data;
        insertError = retry.error;
      }

      if (insertError) {
        return NextResponse.json(
          { error: insertError.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        messages: inserted || [],
        recipientsCount: classStudents.length,
      });
    }

    // Cas 2 : Message direct ou réponse dans un fil
    if (!receiverId) {
      return NextResponse.json(
        { error: "Destinataire manquant." },
        { status: 400 }
      );
    }

    let { data: insertedSingle, error: singleError } = await supabase
      .from("messages")
      .insert({
        sender_id: session.userId,
        receiver_id: receiverId,
        class_id: classId || null,
        subject: cleanSubject,
        content: cleanContent,
        image_url: cleanImageUrl,
        is_read: false,
        is_announcement: false,
      })
      .select("*")
      .single();

    if (singleError && singleError.message?.includes("image_url")) {
      const retry = await supabase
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
      insertedSingle = retry.data;
      singleError = retry.error;
    }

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

    const body = await request.json();

    // Mode 1 : Modification du contenu d'un message existant
    if (body.messageId) {
      const { messageId, content, subject } = body;
      const cleanContent = String(content || "").trim();

      const { data: existing, error: fetchErr } = await supabase
        .from("messages")
        .select("*")
        .eq("id", messageId)
        .single();

      if (fetchErr || !existing) {
        return NextResponse.json(
          { error: "Message introuvable." },
          { status: 404 }
        );
      }

      if (existing.sender_id !== session.userId && session.role === "ELEVE") {
        return NextResponse.json({ error: "Action interdite." }, { status: 403 });
      }

      if (!cleanContent && !existing.image_url) {
        return NextResponse.json(
          { error: "Le message ne peut pas être vide." },
          { status: 400 }
        );
      }

      const updatePayload: Record<string, unknown> = {
        content: cleanContent,
      };
      if (subject !== undefined) {
        updatePayload.subject = String(subject || "").trim() || null;
      }

      const { data: updated, error: updateErr } = await supabase
        .from("messages")
        .update(updatePayload)
        .eq("id", messageId)
        .select("*")
        .single();

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }

      return NextResponse.json({ message: updated });
    }

    // Mode 2 : Marquer une conversation comme lue
    const { senderId } = body;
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

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from("messages")
      .select("id, sender_id, receiver_id")
      .eq("id", id)
      .single();

    if (!existing) {
      return NextResponse.json({ success: true });
    }

    // L'expéditeur (ou l'admin/prof) peut supprimer définitivement sans laisser de trace
    const isOwner = existing.sender_id === session.userId;
    const isAdminParticipant =
      session.role !== "ELEVE" &&
      (existing.sender_id === session.userId ||
        existing.receiver_id === session.userId);

    if (!isOwner && !isAdminParticipant) {
      return NextResponse.json({ error: "Action interdite" }, { status: 403 });
    }

    const { error } = await supabase.from("messages").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

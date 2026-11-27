import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { createSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = body.username?.trim().toLowerCase();
    const password = body.password;

    if (!username || !password) {
      return NextResponse.json(
        { error: "Veuillez remplir tous les champs." },
        { status: 400 }
      );
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("username", username)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: `Erreur base de données : ${error.message}` },
        { status: 500 }
      );
    }

    if (!user) {
      return NextResponse.json(
        { error: "Nom d'utilisateur ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    if (user.role === "PENDING_ELEVE") {
      return NextResponse.json(
        { error: "Ton compte est en attente de validation par ton professeur." },
        { status: 403 }
      );
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Nom d'utilisateur ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    await createSession({
      userId: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      classId: user.class_id,
    });

    return NextResponse.json({ role: user.role });
  } catch (err) {
    console.error("Erreur login :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import { createSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = body.username?.trim();
    const password = body.password;

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("username", username)
      .single();

    if (error || !user) {
      console.log("1. Utilisateur non trouvé ou erreur Supabase :", error);
      return NextResponse.json(
        { error: `Supabase: ${error?.message || "Utilisateur introuvable"}` },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    console.log("2. Résultat bcrypt :", isValid, "| Hash lu :", user.password_hash);

    if (!isValid) {
      return NextResponse.json(
        { error: "Mot de passe incorrect pour ce hash" },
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
    console.error("3. Crash serveur :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

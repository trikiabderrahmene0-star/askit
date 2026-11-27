import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { supabase } from "@/lib/supabase";

function slugifyPart(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildNomPrenom(lastName: string, firstName: string): string {
  const l = slugifyPart(lastName);
  const f = slugifyPart(firstName);
  if (l && f) return `${l}.${f}`;
  return l || f || `eleve.${randomInt(100, 999)}`;
}

export async function GET() {
  const { data, error } = await supabase
    .from("classes")
    .select("id, name, level")
    .order("name");

  if (error) {
    return NextResponse.json({ classes: [] });
  }
  return NextResponse.json({ classes: data || [] });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const classId = body.classId ? String(body.classId) : null;

    if (!firstName || !lastName || !email || !classId) {
      return NextResponse.json(
        { error: "Veuillez renseigner votre prénom, nom, email et classe." },
        { status: 400 }
      );
    }

    if (!email.includes("@")) {
      return NextResponse.json(
        { error: "Veuillez saisir une adresse email valide." },
        { status: 400 }
      );
    }

    // Vérifier si un compte ou une demande existe déjà avec cet email
    const { data: existingEmail } = await supabase
      .from("users")
      .select("id, role")
      .eq("email", email)
      .maybeSingle();

    if (existingEmail) {
      return NextResponse.json(
        {
          error:
            existingEmail.role === "PENDING_ELEVE"
              ? "Une demande avec cet email est déjà en attente de validation."
              : "Un compte existe déjà avec cet email.",
        },
        { status: 409 }
      );
    }

    // Générer un identifiant unique nom.prenom
    const { data: existingUsers } = await supabase
      .from("users")
      .select("username");

    const taken = new Set(
      (existingUsers || [])
        .map((u) => (u.username || "").toLowerCase())
        .filter(Boolean)
    );

    const base = buildNomPrenom(lastName, firstName);
    let candidate = base;
    let counter = 2;
    while (taken.has(candidate)) {
      candidate = `${base}${counter}`;
      counter++;
    }

    const fullName = `${firstName} ${lastName}`;

    const { error } = await supabase.from("users").insert({
      full_name: fullName,
      username: candidate,
      email,
      class_id: classId,
      role: "PENDING_ELEVE",
      password_hash: "PENDING_APPROVAL",
      password: "",
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message:
        "Demande envoyée ! Ton professeur va valider ton inscription et te remettre tes identifiants.",
    });
  } catch (err) {
    console.error("Erreur register :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

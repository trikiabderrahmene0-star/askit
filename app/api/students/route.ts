import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { getSession } from "@/lib/auth";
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

function buildBaseUsername(firstName: string, lastName: string): string {
  const f = slugifyPart(firstName);
  const l = slugifyPart(lastName);
  if (l && f) return `${l}.${f}`;
  return l || f || `eleve.${randomInt(100, 999)}`;
}

function generateSecurePassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const pick = (pool: string) => pool[randomInt(0, pool.length)];

  return `${pick(upper)}${pick(digits)}${pick(lower)}${pick(upper)}-${pick(digits)}${pick(lower)}${pick(upper)}${pick(digits)}`;
}

async function hashIfAvailable(plain: string): Promise<string> {
  const bcrypt = await import("bcryptjs").catch(() => null);
  if (bcrypt) {
    return bcrypt.hash(plain, 10);
  }
  return plain;
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();
    const { mode = "SINGLE", classId = null } = body;

    const { data: existingUsers } = await supabase
      .from("users")
      .select("username");

    const takenUsernames = new Set<string>(
      (existingUsers || [])
        .map((u) => (u.username || "").toLowerCase())
        .filter(Boolean)
    );

    function allocateUniqueUsername(firstName: string, lastName: string): string {
      const base = buildBaseUsername(firstName, lastName);
      let candidate = base;
      let counter = 2;
      while (takenUsernames.has(candidate)) {
        candidate = `${base}${counter}`;
        counter++;
      }
      takenUsernames.add(candidate);
      return candidate;
    }

    const entries: {
      firstName: string;
      lastName: string;
      customPassword?: string;
    }[] = [];

    if (mode === "BULK") {
      const rawLines: string[] = Array.isArray(body.lines) ? body.lines : [];
      for (const line of rawLines) {
        const cleaned = line.trim();
        if (!cleaned) continue;

        if (cleaned.includes(";") || cleaned.includes(",")) {
          const parts = cleaned.split(/[;,]/).map((p) => p.trim());
          entries.push({
            firstName: parts[0] || "",
            lastName: parts.slice(1).join(" ") || "",
          });
        } else {
          const tokens = cleaned.split(/\s+/);
          entries.push({
            firstName: tokens[0] || "",
            lastName: tokens.slice(1).join(" ") || "",
          });
        }
      }
    } else {
      const firstName = String(body.firstName || "").trim();
      const lastName = String(body.lastName || "").trim();
      if (!firstName || !lastName) {
        return NextResponse.json(
          { error: "Le prénom et le nom sont obligatoires." },
          { status: 400 }
        );
      }
      entries.push({
        firstName,
        lastName,
        customPassword: body.password ? String(body.password).trim() : undefined,
      });
    }

    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Aucun élève valide à ajouter." },
        { status: 400 }
      );
    }

    const rowsToInsert = [];
    const generatedCredentials: {
      id?: string;
      fullName: string;
      username: string;
      password: string;
      classId: string | null;
    }[] = [];

    for (const item of entries) {
      const fullName = `${item.firstName} ${item.lastName}`.trim();
      const username = allocateUniqueUsername(item.firstName, item.lastName);
      const plainPassword = item.customPassword || generateSecurePassword();
      const passwordHash = await hashIfAvailable(plainPassword);

      rowsToInsert.push({
        full_name: fullName,
        username,
        password_hash: passwordHash,
        password: plainPassword,
        role: "ELEVE",
        class_id: classId || null,
      });

      generatedCredentials.push({
        fullName,
        username,
        password: plainPassword,
        classId: classId || null,
      });
    }

    const { data: insertedStudents, error } = await supabase
      .from("users")
      .insert(rowsToInsert)
      .select("id, full_name, username, password, class_id, created_at");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const enrichedCredentials = (insertedStudents || []).map((st, idx) => ({
      ...generatedCredentials[idx],
      id: st.id,
    }));

    return NextResponse.json({
      students: insertedStudents || [],
      credentials: enrichedCredentials,
    });
  } catch (err) {
    console.error("Erreur serveur students :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();
    const { id, action } = body;

    if (!id) {
      return NextResponse.json({ error: "ID élève manquant" }, { status: 400 });
    }

    // Modification directe du nom d'utilisateur et/ou du mot de passe d'un élève
    if (action === "UPDATE_CREDENTIALS") {
      const cleanUsername = String(body.username || "")
        .trim()
        .toLowerCase();
      const cleanPassword = String(body.password || "").trim();

      if (!cleanUsername) {
        return NextResponse.json(
          { error: "Le nom d'utilisateur ne peut pas être vide." },
          { status: 400 }
        );
      }

      const { data: duplicate } = await supabase
        .from("users")
        .select("id")
        .eq("username", cleanUsername)
        .neq("id", id)
        .maybeSingle();

      if (duplicate) {
        return NextResponse.json(
          { error: `L'identifiant "${cleanUsername}" est déjà utilisé par un autre compte.` },
          { status: 409 }
        );
      }

      const updatePayload: Record<string, unknown> = {
        username: cleanUsername,
      };

      if (cleanPassword) {
        updatePayload.password = cleanPassword;
        updatePayload.password_hash = await hashIfAvailable(cleanPassword);
      }

      const { data, error } = await supabase
        .from("users")
        .update(updatePayload)
        .eq("id", id)
        .select("id, full_name, username, password, class_id, created_at")
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || "Impossible de mettre à jour les identifiants" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        student: data,
        credential: {
          id: data.id,
          fullName: data.full_name,
          username: data.username,
          password: data.password || cleanPassword,
          classId: data.class_id,
        },
      });
    }

    // Validation d'une demande d'inscription élève
    if (action === "APPROVE_REQUEST") {
      const cleanUsername = String(body.username || "")
        .trim()
        .toLowerCase();
      const plainPassword =
        String(body.password || "").trim() || generateSecurePassword();

      if (!cleanUsername) {
        return NextResponse.json(
          { error: "Le nom d'utilisateur est obligatoire." },
          { status: 400 }
        );
      }

      const { data: duplicate } = await supabase
        .from("users")
        .select("id")
        .eq("username", cleanUsername)
        .neq("id", id)
        .maybeSingle();

      if (duplicate) {
        return NextResponse.json(
          { error: `L'identifiant "${cleanUsername}" est déjà utilisé.` },
          { status: 409 }
        );
      }

      const passwordHash = await hashIfAvailable(plainPassword);
      const updatePayload: Record<string, unknown> = {
        role: "ELEVE",
        username: cleanUsername,
        password_hash: passwordHash,
        password: plainPassword,
      };
      if (body.classId !== undefined) {
        updatePayload.class_id = body.classId || null;
      }

      const { data, error } = await supabase
        .from("users")
        .update(updatePayload)
        .eq("id", id)
        .select("id, full_name, username, password, email, class_id, created_at")
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || "Impossible de valider la demande" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        student: data,
        credential: {
          id: data.id,
          fullName: data.full_name,
          username: data.username,
          password: plainPassword,
          classId: data.class_id,
        },
      });
    }

    // Réinitialisation volontaire du mot de passe
    if (action === "RESET_PASSWORD") {
      const plainPassword = generateSecurePassword();
      const passwordHash = await hashIfAvailable(plainPassword);

      const { data, error } = await supabase
        .from("users")
        .update({
          password_hash: passwordHash,
          password: plainPassword,
        })
        .eq("id", id)
        .select("id, full_name, username, password, class_id")
        .single();

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message || "Élève introuvable" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        credential: {
          id: data.id,
          fullName: data.full_name,
          username: data.username,
          password: plainPassword,
          classId: data.class_id,
        },
      });
    }

    // Changement de classe
    const { error } = await supabase
      .from("users")
      .update({ class_id: body.classId || null })
      .eq("id", id);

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
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID manquant" }, { status: 400 });
    }

    const { error } = await supabase.from("users").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

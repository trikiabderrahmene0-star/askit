import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type UserRole = "SUPER_ADMIN" | "PROF" | "ELEVE";

export interface SessionPayload {
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  classId?: string | null;
}

const secretKey = new TextEncoder().encode(
  process.env.AUTH_SECRET || "askit-super-secret-key-allo-torkia-ayy"
);
const COOKIE_NAME = "askit_session";

// Créer un token signé et le stocker dans un cookie sécurisé
export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 jours
  });
}

// Lire et vérifier la session actuelle
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

// Supprimer la session (déconnexion)
export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
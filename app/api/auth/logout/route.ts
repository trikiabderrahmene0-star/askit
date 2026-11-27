import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete("askit_session");
  // Supprime aussi "session" au cas où ton cookie porte ce nom dans lib/auth.ts
  cookieStore.delete("session");

  return NextResponse.json({ success: true });
}
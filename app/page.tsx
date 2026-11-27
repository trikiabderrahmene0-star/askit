import { redirect } from "next/navigation";
// Adapte l'import selon ton dossier ("@/lib/auth" ou "@/lib/auth")
import { getSession } from "@/lib/auth";

export default async function Home() {
  const session = await getSession();

  if (session) {
    if (session.role === "ELEVE") {
      redirect("/eleve");
    }
    redirect("/admin");
  }

  redirect("/login");
}
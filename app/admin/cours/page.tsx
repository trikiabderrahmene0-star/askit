import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import AdminCoursesClient from "@/components/AdminCoursesClient";

export const dynamic = "force-dynamic";

export default async function AdminCoursPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "ELEVE") redirect("/eleve");

  const [{ data: chapters, error }, { data: classes }] = await Promise.all([
    supabase
      .from("course_chapters")
      .select("*")
      .order("subject", { ascending: true })
      .order("chapter_number", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase.from("classes").select("id, name").order("name", { ascending: true }),
  ]);

  const dbError = error
    ? "La table « course_chapters » n'est pas encore créée dans Supabase. Exécutez la requête SQL fournie dans l'éditeur SQL de Supabase."
    : null;

  return (
    <AdminCoursesClient
      initialChapters={chapters || []}
      classes={classes || []}
      dbError={dbError}
    />
  );
}

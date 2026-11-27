import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import TrainingStudioClient from "@/components/TrainingStudioClient";

export default async function EntrainementsPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const [{ data: sessionsData }, { data: classesData }, { data: studentsData }] =
    await Promise.all([
      supabase
        .from("assessments")
        .select("*")
        .eq("mode", "TRAINING")
        .order("created_at", { ascending: false }),
      supabase.from("classes").select("id, name").order("name"),
      supabase
        .from("users")
        .select("id, full_name, class_id")
        .eq("role", "ELEVE")
        .order("full_name"),
    ]);

  return (
    <TrainingStudioClient
      initialSessions={sessionsData || []}
      classes={classesData || []}
      students={studentsData || []}
    />
  );
}
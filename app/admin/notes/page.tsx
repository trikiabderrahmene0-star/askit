import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import GradesPronoteClient from "@/components/GradesPronoteClient";

export default async function AdminNotesPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const [
    { data: gradesData },
    { data: averagesData },
    { data: classesData },
    { data: studentsData },
  ] = await Promise.all([
    supabase
      .from("grades")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("published_averages")
      .select("*")
      .order("published_at", { ascending: false }),
    supabase.from("classes").select("id, name, level").order("name"),
    supabase
      .from("users")
      .select("id, full_name, class_id")
      .eq("role", "ELEVE")
      .order("full_name"),
  ]);

  return (
    <GradesPronoteClient
      initialGrades={gradesData || []}
      initialPublishedAverages={averagesData || []}
      classes={classesData || []}
      students={studentsData || []}
    />
  );
}

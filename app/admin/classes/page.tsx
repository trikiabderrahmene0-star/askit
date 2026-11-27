import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import ClassesStudentsClient from "@/components/ClassesStudentsClient";

export default async function AdminClassesPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const [{ data: classesData }, { data: studentsData }] = await Promise.all([
    supabase.from("classes").select("*").order("name"),
    supabase
      .from("users")
      .select("id, full_name, username, class_id, created_at")
      .eq("role", "ELEVE")
      .order("full_name"),
  ]);

  return (
    <ClassesStudentsClient
      initialClasses={classesData || []}
      initialStudents={studentsData || []}
    />
  );
}
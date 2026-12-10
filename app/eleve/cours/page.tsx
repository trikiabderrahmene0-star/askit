import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentCoursesClient from "@/components/StudentCoursesClient";

export const dynamic = "force-dynamic";

export default async function EleveCoursPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ELEVE") redirect("/admin/cours");

  const { data: studentRow } = await supabase
    .from("users")
    .select("class_id")
    .eq("id", session.userId)
    .single();

  let query = supabase
    .from("course_chapters")
    .select("*")
    .order("subject", { ascending: true })
    .order("chapter_number", { ascending: true })
    .order("created_at", { ascending: true });

  if (studentRow?.class_id) {
    query = query.or(`class_id.is.null,class_id.eq.${studentRow.class_id}`);
  } else {
    query = query.is("class_id", null);
  }

  const { data: chapters } = await query;

  return <StudentCoursesClient initialChapters={chapters || []} />;
}

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import DocumentsClient from "@/components/DocumentsClient";

export default async function AdminDocumentsPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const [{ data: docsData }, { data: classesData }, { data: studentsData }] =
    await Promise.all([
      supabase
        .from("documents")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase.from("classes").select("id, name").order("name"),
      supabase
        .from("users")
        .select("id, full_name, class_id")
        .eq("role", "ELEVE")
        .order("full_name"),
    ]);

  const allDocs = docsData || [];
  const classes = classesData || [];
  const students = studentsData || [];

  const studentMap = new Map(students.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const sharedDocs = allDocs.filter((d) => d.sender_role !== "ELEVE");
  const studentDocs = allDocs
    .filter((d) => d.sender_role === "ELEVE")
    .map((d) => {
      const st = studentMap.get(d.uploaded_by);
      return {
        ...d,
        student_name: st?.full_name || "Élève",
        class_id: st?.class_id || null,
        class_name: st?.class_id ? classMap.get(st.class_id) || "—" : "—",
      };
    });

  return (
    <DocumentsClient
      initialSharedDocs={sharedDocs}
      initialStudentDocs={studentDocs}
      classes={classes}
      students={students}
    />
  );
}
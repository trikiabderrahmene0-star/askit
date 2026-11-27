import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentDocumentsClient, {
  StudentDocumentItem,
} from "@/components/StudentDocumentsClient";

export default async function StudentDocumentsPage() {
  const session = await getSession();
  if (!session || session.role !== "ELEVE") {
    redirect("/login");
  }

  const [{ data: studentRow }, { data: allDocs }] = await Promise.all([
    supabase
      .from("users")
      .select("class_id")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("documents")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const classId = studentRow?.class_id || null;
  const docs = allDocs || [];

  // 1. Documents reçus du professeur (pour toute la classe ou individuellement)
  const receivedDocs: StudentDocumentItem[] = docs
    .filter((doc) => {
      if (doc.sender_role === "ELEVE") return false;
      const targets: string[] = Array.isArray(doc.target_ids)
        ? doc.target_ids
        : [];
      if (targets.length === 0) return true;
      if (doc.target_type === "CLASSES") {
        return Boolean(classId && targets.includes(classId));
      }
      return targets.includes(session.userId);
    })
    .map((d) => ({
      id: d.id,
      title: d.title || d.file_name || "Document",
      subject: d.subject || "Général",
      description: d.description || null,
      file_name: d.file_name || "fichier",
      file_url: d.file_url || "",
      file_type: d.file_type || "OTHER",
      file_size: Number(d.file_size) || 0,
      sender_role: d.sender_role || "PROF",
      target_type: d.target_type || "CLASSES",
      created_at: d.created_at,
    }));

  // 2. Devoirs déposés par l'élève lui-même
  const submittedDocs: StudentDocumentItem[] = docs
    .filter(
      (doc) =>
        doc.sender_role === "ELEVE" && doc.uploaded_by === session.userId
    )
    .map((d) => ({
      id: d.id,
      title: d.title || d.file_name || "Devoir rendu",
      subject: d.subject || "Devoir",
      description: d.description || null,
      file_name: d.file_name || "fichier",
      file_url: d.file_url || "",
      file_type: d.file_type || "OTHER",
      file_size: Number(d.file_size) || 0,
      sender_role: "ELEVE",
      target_type: "PROF",
      created_at: d.created_at,
    }));

  return (
    <StudentDocumentsClient
      initialReceivedDocs={receivedDocs}
      initialSubmittedDocs={submittedDocs}
    />
  );
}
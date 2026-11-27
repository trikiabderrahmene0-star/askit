import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentMessagesClient, {
  StudentMessageRecord,
} from "@/components/StudentMessagesClient";

export default async function StudentMessagesPage() {
  const session = await getSession();
  if (!session || session.role !== "ELEVE") {
    redirect("/login");
  }

  // Marquer automatiquement comme lus les messages reçus à l'ouverture de la page
  await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("receiver_id", session.userId)
    .eq("is_read", false);

  const [{ data: studentRow }, { data: teachersData }, { data: messagesData }] =
    await Promise.all([
      supabase
        .from("users")
        .select("class_id")
        .eq("id", session.userId)
        .single(),
      supabase
        .from("users")
        .select("id, full_name")
        .neq("role", "ELEVE")
        .order("full_name"),
      supabase
        .from("messages")
        .select("*")
        .or(`sender_id.eq.${session.userId},receiver_id.eq.${session.userId}`)
        .order("created_at", { ascending: true }),
    ]);

  return (
    <StudentMessagesClient
      currentUserId={session.userId}
      studentClassId={studentRow?.class_id || null}
      teachers={teachersData || []}
      initialMessages={(messagesData || []) as StudentMessageRecord[]}
    />
  );
}
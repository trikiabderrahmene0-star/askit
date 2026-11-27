import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import MessagesClient from "@/components/MessagesClient";

export default async function AdminMessagesPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const [{ data: messagesData }, { data: classesData }, { data: studentsData }] =
    await Promise.all([
      supabase
        .from("messages")
        .select("*")
        .or(`sender_id.eq.${session.userId},receiver_id.eq.${session.userId}`)
        .order("created_at", { ascending: true }),
      supabase.from("classes").select("id, name, level").order("name"),
      supabase
        .from("users")
        .select("id, full_name, class_id")
        .eq("role", "ELEVE")
        .order("full_name"),
    ]);

  return (
    <MessagesClient
      currentUserId={session.userId}
      initialMessages={messagesData || []}
      classes={classesData || []}
      students={studentsData || []}
    />
  );
}

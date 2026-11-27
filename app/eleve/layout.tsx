import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import StudentSidebar from "@/components/StudentSidebar";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  // Si un professeur visite /eleve par erreur, on le redirige vers /admin
  if (session.role !== "ELEVE") {
    redirect("/admin");
  }

  const [
    { data: userRow },
    { data: unreadMsgs },
    { data: allExams },
    { data: userSubmissions },
  ] = await Promise.all([
    supabase
      .from("users")
      .select("full_name, class_id")
      .eq("id", session.userId)
      .single(),
    supabase
      .from("messages")
      .select("id")
      .eq("receiver_id", session.userId)
      .eq("is_read", false),
    supabase
      .from("assessments")
      .select("id, target_type, target_ids")
      .eq("mode", "EXAM")
      .eq("status", "PUBLISHED"),
    supabase
      .from("submissions")
      .select("assessment_id")
      .eq("student_id", session.userId),
  ]);

  let classNameLabel = "Classe non assignée";
  if (userRow?.class_id) {
    const { data: classRow } = await supabase
      .from("classes")
      .select("name")
      .eq("id", userRow.class_id)
      .single();
    if (classRow?.name) {
      classNameLabel = classRow.name;
    }
  }

  const submittedIds = new Set(
    (userSubmissions || []).map((s) => s.assessment_id)
  );

  const pendingExamsCount = (allExams || []).filter((exam) => {
    if (submittedIds.has(exam.id)) return false;
    const targets: string[] = Array.isArray(exam.target_ids)
      ? exam.target_ids
      : [];
    if (targets.length === 0) return true;
    if (exam.target_type === "CLASSES") {
      return Boolean(userRow?.class_id && targets.includes(userRow.class_id));
    }
    return targets.includes(session.userId);
  }).length;

  return (
    <div className="min-h-screen bg-[#F7F4EB] flex flex-col lg:flex-row">
      <StudentSidebar
        studentName={userRow?.full_name || "Élève"}
        classNameLabel={classNameLabel}
        unreadMessagesCount={(unreadMsgs || []).length}
        pendingExamsCount={pendingExamsCount}
      />
      <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-7xl w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
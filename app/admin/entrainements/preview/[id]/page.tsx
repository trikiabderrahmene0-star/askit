import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import InteractiveSessionPlayer from "@/components/InteractiveSessionPlayer";

export default async function PreviewAssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  const { id } = await params;
  const { data: assessment } = await supabase
    .from("assessments")
    .select("*")
    .eq("id", id)
    .single();

  if (!assessment) {
    redirect("/admin/entrainements");
  }

  return (
    <InteractiveSessionPlayer
      sessionData={assessment}
      previewMode={true}
      backHref="/admin/entrainements"
    />
  );
}
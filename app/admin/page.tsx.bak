import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import AdminDashboardClient from "@/components/AdminDashboardClient";
export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session || session.role === "ELEVE") {
    redirect("/login");
  }

  // Récupération parallèle depuis Supabase
  const [
    { data: classesData },
    { data: studentsData },
    { data: gradesData },
    { data: messagesData },
  ] = await Promise.all([
    supabase.from("classes").select("id, name"),
    supabase.from("users").select("id, full_name, class_id").eq("role", "ELEVE"),
    supabase
      .from("grades")
      .select("id, score, max_score, created_at, student_id, title")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("messages")
      .select("id, content, created_at, sender_id, is_read")
      .eq("receiver_id", session.userId)
      .eq("is_read", false)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const classes = classesData || [];
  const students = studentsData || [];
  const grades = gradesData || [];
  const unreadRaw = messagesData || [];

  // Calcul des KPIs réels
  const normalizedGrades = grades.map((g) =>
    g.max_score > 0 ? (Number(g.score) / Number(g.max_score)) * 20 : 0
  );

  const globalAverage =
    normalizedGrades.length > 0
      ? normalizedGrades.reduce((a, b) => a + b, 0) / normalizedGrades.length
      : 0;

  const successCount = normalizedGrades.filter((n) => n >= 10).length;
  const successRate =
    normalizedGrades.length > 0
      ? Math.round((successCount / normalizedGrades.length) * 100)
      : 0;

  // Moyennes par classe
  const classAverages = classes.map((cls) => {
    const classStudents = students.filter((s) => s.class_id === cls.id);
    const studentIds = new Set(classStudents.map((s) => s.id));
    const classGrades = grades.filter((g) => studentIds.has(g.student_id));
    const avg =
      classGrades.length > 0
        ? classGrades.reduce(
            (acc, g) =>
              acc + (g.max_score > 0 ? (Number(g.score) / Number(g.max_score)) * 20 : 0),
            0
          ) / classGrades.length
        : 0;

    return {
      name: cls.name,
      average: avg,
      studentsCount: classStudents.length,
    };
  });

  // Tendance mensuelle (6 derniers mois)
  const monthNames = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
  const now = new Date();
  const monthlyTrend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const mGrades = grades.filter((g) => {
      const gd = new Date(g.created_at);
      return gd.getMonth() === d.getMonth() && gd.getFullYear() === d.getFullYear();
    });
    const avg =
      mGrades.length > 0
        ? mGrades.reduce(
            (acc, g) =>
              acc + (g.max_score > 0 ? (Number(g.score) / Number(g.max_score)) * 20 : 0),
            0
          ) / mGrades.length
        : 0;
    return { month: monthNames[d.getMonth()], average: avg };
  });

  // Activité récente
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  const recentSubmissions = grades.slice(0, 6).map((g) => {
    const st = studentMap.get(g.student_id);
    return {
      id: g.id,
      studentName: st?.full_name || "Élève",
      className: st?.class_id ? classMap.get(st.class_id) || "—" : "—",
      examTitle: g.title || "Évaluation",
      score: Number(g.score),
      maxScore: Number(g.max_score),
      submittedAt: new Date(g.created_at).toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
      }),
    };
  });

  // Messages non lus
  const unreadMessages = unreadRaw.map((m) => {
    const st = studentMap.get(m.sender_id);
    return {
      id: m.id,
      senderName: st?.full_name || "Utilisateur",
      className: st?.class_id ? classMap.get(st.class_id) || "—" : "—",
      preview: m.content,
      createdAt: new Date(m.created_at).toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
      }),
    };
  });

  return (
    <AdminDashboardClient
      fullName={session.fullName}
      kpis={{
        successRate,
        globalAverage,
        recentExamsCount: grades.length,
        totalStudents: students.length,
        totalClasses: classes.length,
      }}
      classAverages={classAverages}
      monthlyTrend={monthlyTrend}
      recentSubmissions={recentSubmissions}
      unreadMessages={unreadMessages}
    />
  );
}
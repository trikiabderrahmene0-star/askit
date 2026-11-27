import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AdminSidebar from "@/components/AdminSidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  if (session.role === "ELEVE") {
    redirect("/eleve");
  }

  const configuredProviders = {
    groq: Boolean(process.env.GROQ_API_KEY),
    nvidia: Boolean(process.env.NVIDIA_API_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY),
  };

  return (
    <AdminSidebar
      configuredProviders={configuredProviders}
      user={{
        fullName: session.fullName,
        role: session.role,
        username: session.username,
      }}
    >
      {children}
    </AdminSidebar>
  );
}
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen,
  BookOpenCheck,
  LayoutDashboard,
  ShieldCheck,
  FolderOpen,
  Award,
  MessageSquare,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from "lucide-react";

interface StudentSidebarProps {
  studentName: string;
  classNameLabel: string;
  unreadMessagesCount: number;
  pendingExamsCount: number;
}

export default function StudentSidebar({
  studentName,
  classNameLabel,
  unreadMessagesCount,
  pendingExamsCount,
}: StudentSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      href: "/eleve",
      label: "Tableau de bord",
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: "/eleve/entrainements",
      label: "S'entraîner",
      icon: BookOpenCheck},
    {
      href: "/eleve/examens",
      label: "Sessions d'examen",
      icon: ShieldCheck,
      badge: pendingExamsCount > 0 ? pendingExamsCount : undefined,
      badgeColor: "bg-amber-500 text-white",
    },
    {
      href: "/eleve/documents",
      label: "Mes documents",
      icon: FolderOpen,
    },
    {
      href: "/eleve/notes",
      label: "Mes notes",
      icon: Award,
    },
  { href: "/eleve/cours", label: "Cours", icon: BookOpen },
    {
      href: "/eleve/messages",
      label: "Contacter mon prof",
      icon: MessageSquare,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
      badgeColor: "bg-[#2D6A4F] text-white",
    },
  ];

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore si route non définie
    }
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string, exact = false) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#143628] text-white w-72 p-5 justify-between">
      <div className="space-y-6">
        {/* Logo & Identité */}
        <div className="flex items-center justify-between">
       <Link href="/eleve" className="flex items-center gap-3">
  <img
    src="/logo.png"
    alt="Logo Askit"
    className="w-9 h-9 rounded-xl object-contain bg-white/10 p-1"
  />
  <div>
    <span className="text-lg font-extrabold tracking-tight block leading-none">
      Askit
    </span>
    <span className="text-[11px] text-[#A7D7C5] font-medium">
      Espace Élève
    </span>
  </div>
</Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Carte profil élève */}
        <div className="p-3.5 rounded-2xl bg-white/10 border border-white/10 space-y-1">
          <p className="text-sm font-bold text-white truncate">{studentName}</p>
          <div className="flex items-center gap-1.5 text-xs text-[#A7D7C5]">
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{classNameLabel}</span>
          </div>
        </div>

        {/* Menu principal */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? "bg-[#E6F2EC] text-[#143628] shadow-xs"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${
                      active ? "text-[#143628]" : "text-[#A7D7C5]"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>

                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Déconnexion */}
      <div className="pt-4 border-t border-white/10">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white transition cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-[#A7D7C5]" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* En-tête mobile */}
      <div className="lg:hidden sticky top-0 z-30 bg-[#143628] text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <Link href="/eleve" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#2D6A4F] flex items-center justify-center font-extrabold">
            A
          </div>
          <span className="font-bold text-base">Askit Élève</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-xl bg-white/10 text-white"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Sidebar Desktop fixe */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Tiroir Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Space_Grotesk } from "next/font/google";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen,
  LayoutDashboard,
  GraduationCap,
  FileCheck2,
  FolderOpen,
  Users,
  BookOpenCheck,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  Wand2,
  ExternalLink,
  SlidersHorizontal,
  Check,
  RotateCcw,
  Play,
  Loader2,
} from "lucide-react";
import {
  MODEL_CATALOG,
  DEFAULT_MODEL_ID,
  type ModelProvider,
} from "@/lib/ai-models";

const brandFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["700"],
});

const NAV_ITEMS = [
  { label: "Tableau de bord", href: "/admin", icon: LayoutDashboard },
  { label: "Entraînements", href: "/admin/entrainements", icon: GraduationCap },
  { label: "Cours", href: "/admin/cours", icon: BookOpen },
  { label: "Sessions d'examen", href: "/admin/examens", icon: FileCheck2 },
  { label: "Mes documents", href: "/admin/documents", icon: FolderOpen },
  { label: "Classes & Élèves", href: "/admin/classes", icon: Users },
  { label: "Mes notes", href: "/admin/notes", icon: BookOpenCheck },
  {
    label: "Taskit",
    href: "https://tataskit.vercel.app/",
    icon: Wand2,
    external: true,
  },
  { label: "Messagerie", href: "/admin/messagerie", icon: MessageSquare },
];

const PROVIDER_GROUPS: { key: ModelProvider; label: string }[] = [
  { key: "groq", label: "Groq (Ultra-rapide)" },
  { key: "nvidia", label: "NVIDIA NIM (Mistral Large 4 & Ultra)" },
  { key: "openrouter", label: "OpenRouter (Secours gratuit)" },
];

interface AdminSidebarProps {
  user: {
    fullName: string;
    role: string;
    username: string;
  };
  configuredProviders?: Record<ModelProvider, boolean>;
  children: React.ReactNode;
}

function setClientCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; SameSite=Lax`;
}

export default function AdminSidebar({
  user,
  configuredProviders = {
    groq: true,
    nvidia: true,
    openrouter: true,
  },
  children,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Panneau (2e colonne) Modèles & Consignes
  const [configOpen, setConfigOpen] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_MODEL_ID);
  const [extraInstructions, setExtraInstructions] = useState("");
  const [autoFallback, setAutoFallback] = useState(true);

  // État du bouton de test en direct
  const [testingModel, setTestingModel] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const savedModel = localStorage.getItem("askit_gen_model");
    const savedInstructions = localStorage.getItem("askit_gen_instructions");
    const savedFallback = localStorage.getItem("askit_gen_fallback");

    if (savedModel && MODEL_CATALOG.some((m) => m.id === savedModel)) {
      setSelectedModelId(savedModel);
      setClientCookie("askit_gen_model", savedModel);
    } else {
      setClientCookie("askit_gen_model", DEFAULT_MODEL_ID);
    }

    if (savedInstructions !== null) {
      setExtraInstructions(savedInstructions);
      setClientCookie(
        "askit_gen_instructions",
        encodeURIComponent(savedInstructions)
      );
    }

    if (savedFallback !== null) {
      const enabled = savedFallback !== "0";
      setAutoFallback(enabled);
      setClientCookie("askit_gen_fallback", enabled ? "1" : "0");
    }
  }, []);

  function handleSelectModel(id: string) {
    setSelectedModelId(id);
    setTestResult(null);
    localStorage.setItem("askit_gen_model", id);
    setClientCookie("askit_gen_model", id);
  }

  function handleInstructionsChange(val: string) {
    setExtraInstructions(val);
    localStorage.setItem("askit_gen_instructions", val);
    setClientCookie("askit_gen_instructions", encodeURIComponent(val));
  }

  function handleToggleFallback(checked: boolean) {
    setAutoFallback(checked);
    localStorage.setItem("askit_gen_fallback", checked ? "1" : "0");
    setClientCookie("askit_gen_fallback", checked ? "1" : "0");
  }

  async function handleTestSelectedModel() {
    setTestingModel(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/ai/generate-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pingTest: true,
          modelId: selectedModelId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTestResult({
          ok: false,
          message: data.error || "Échec du test.",
        });
      } else {
        setTestResult({
          ok: true,
          message: `${data.model} (${data.provider}) répond parfaitement.`,
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message: "Erreur réseau pendant le test.",
      });
    } finally {
      setTestingModel(false);
    }
  }

  const activeModel =
    MODEL_CATALOG.find((m) => m.id === selectedModelId) || MODEL_CATALOG[0];

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const isRouteActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  const renderConfigColumn = () => (
    <div className="flex flex-col h-full bg-[#102B20] text-white border-r border-[#1E4D3B] w-80">
      <div className="h-20 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#A7D7C5]" />
            <span>Moteur & Consignes</span>
          </h2>
          <p className="text-[11px] text-[#95B8A6]">
            10 modèles actifs • Sauvegarde auto
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfigOpen(false)}
          aria-label="Fermer le panneau"
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#D8E2DC] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Bloc 1 : Instructions supplémentaires */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-[#A7D7C5]">
              Instructions supplémentaires
            </label>
            {extraInstructions.trim() && (
              <button
                type="button"
                onClick={() => handleInstructionsChange("")}
                className="inline-flex items-center gap-1 text-[11px] text-[#95B8A6] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Effacer</span>
              </button>
            )}
          </div>

          <textarea
            rows={3}
            value={extraInstructions}
            onChange={(e) => handleInstructionsChange(e.target.value)}
            placeholder="Ex : Adapter au programme officiel français, proposer des pièges classiques en QCM et détailler les corrections..."
            className="w-full p-3 rounded-xl bg-white/8 border border-white/15 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#A7D7C5] resize-none"
          />
          <p className="text-[11px] text-[#95B8A6] leading-relaxed">
            Ajouté automatiquement à chaque création d&apos;exercice ou d&apos;examen.
          </p>
        </div>

        {/* Bouton de test en direct du modèle sélectionné */}
        <div className="space-y-2">
          <button
            type="button"
            disabled={testingModel}
            onClick={handleTestSelectedModel}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#2D6A4F] hover:bg-[#388261] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
          >
            {testingModel ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>
              {testingModel
                ? `Test de ${activeModel.shortLabel}...`
                : `Tester ${activeModel.shortLabel}`}
            </span>
          </button>

          {testResult && (
            <div
              className={`p-2.5 rounded-xl text-[11px] leading-snug ${
                testResult.ok
                  ? "bg-emerald-500/20 border border-emerald-400/30 text-emerald-200"
                  : "bg-red-500/20 border border-red-400/30 text-red-200"
              }`}
            >
              {testResult.ok ? "✅ " : "❌ "}
              {testResult.message}
            </div>
          )}
        </div>

        {/* Option bascule automatique */}
        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoFallback}
            onChange={(e) => handleToggleFallback(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-[#40916C] cursor-pointer"
          />
          <div>
            <span className="text-xs font-bold text-white block">
              Bascule auto si quota atteint
            </span>
            <span className="text-[11px] text-[#95B8A6] block mt-0.5">
              Passe au modèle suivant si le fournisseur choisi sature.
            </span>
          </div>
        </label>

        {/* Bloc 2 : Liste des 10 modèles par fournisseur */}
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#A7D7C5]">
            Choisir le modèle (10)
          </p>

          {PROVIDER_GROUPS.map((group) => {
            const isConfigured = configuredProviders[group.key];
            const models = MODEL_CATALOG.filter(
              (m) => m.provider === group.key
            );

            return (
              <div key={group.key} className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#D8E2DC]">
                  <span>{group.label}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] ${
                      isConfigured
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isConfigured ? "bg-emerald-400" : "bg-red-400"
                      }`}
                    />
                    {isConfigured ? "Actif" : "Clé absente"}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {models.map((m) => {
                    const selected = m.id === selectedModelId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectModel(m.id)}
                        className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                          selected
                            ? "bg-[#F7F4EB] border-[#F7F4EB] text-[#143628] shadow-xs"
                            : "bg-white/5 border-white/10 text-white hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">
                            {m.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                selected
                                  ? "bg-[#143628] text-white"
                                  : "bg-white/10 text-[#A7D7C5]"
                              }`}
                            >
                              {m.badge}
                            </span>
                            {selected && (
                              <Check className="w-3.5 h-3.5 text-[#143628]" />
                            )}
                          </div>
                        </div>
                        <p
                          className={`text-[11px] mt-1 leading-snug ${
                            selected ? "text-[#4A6358]" : "text-[#95B8A6]"
                          }`}
                        >
                          {m.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderNavLinks = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;

        if ("external" in item && item.external) {
          return (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onNavigate}
              title={isCollapsed ? item.label : undefined}
              className="relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-[#D8E2DC] hover:text-white hover:bg-white/10"
            >
              <Icon className="w-5 h-5 shrink-0" />
              {!isCollapsed && (
                <>
                  <span className="truncate">{item.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 ml-auto opacity-75 shrink-0" />
                </>
              )}
            </a>
          );
        }

        const active = isRouteActive(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={isCollapsed ? item.label : undefined}
            className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              active
                ? "text-[#143628]"
                : "text-[#D8E2DC] hover:text-white hover:bg-white/10"
            }`}
          >
            {active && (
              <motion.div
                layoutId="adminActiveNav"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 bg-[#F7F4EB] rounded-xl shadow-sm"
              />
            )}
            <Icon className="w-5 h-5 shrink-0 relative z-10" />
            {!isCollapsed && (
              <span className="relative z-10 truncate">{item.label}</span>
            )}
          </Link>
        );
      })}

      {/* Bouton d'ouverture de la colonne Modèles & Consignes */}
      <div className="pt-2 mt-2 border-t border-white/10">
        <button
          type="button"
          onClick={() => {
            setConfigOpen((prev) => !prev);
            if (onNavigate) onNavigate();
          }}
          title={
            isCollapsed
              ? `Modèles & Consignes (${activeModel.shortLabel})`
              : undefined
          }
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
            configOpen
              ? "bg-[#2D6A4F] text-white shadow-xs"
              : "bg-white/8 text-[#D8E2DC] hover:bg-white/15 hover:text-white"
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <SlidersHorizontal className="w-5 h-5 shrink-0 text-[#A7D7C5]" />
            {!isCollapsed && (
              <span className="truncate">Modèles & Consignes</span>
            )}
          </span>

          {!isCollapsed && (
            <span className="px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-bold text-[#A7D7C5] shrink-0">
              {activeModel.shortLabel}
            </span>
          )}
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F4EB] text-[#143628]">
      {/* SIDEBAR DESKTOP (Colonne 1 : Navigation + Colonne 2 : Modèles & Consignes) */}
      <div className="hidden lg:flex shrink-0 sticky top-0 h-screen z-30">
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 84 : 268 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
          className="flex flex-col bg-[#143628] text-white h-full border-r border-[#1E4D3B]"
        >
          {/* Header Logo + Bouton Replier */}
          <div className="h-20 flex items-center justify-between px-4 border-b border-white/10">
            <Link href="/admin" className="flex items-center gap-3 overflow-hidden">
              <Image
                src="/logo.png"
                alt="Logo Askit"
                width={38}
                height={38}
                priority
                className="object-contain shrink-0"
              />
              {!collapsed && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`${brandFont.className} text-2xl font-bold tracking-tight text-white`}
                >
                  Askit
                </motion.span>
              )}
            </Link>

            <button
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label="Replier le menu"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#D8E2DC] hover:text-white transition cursor-pointer shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Navigation */}
          {renderNavLinks(collapsed)}

          {/* Profil & Déconnexion */}
          <div className="p-3 border-t border-white/10 space-y-2">
            {!collapsed && (
              <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                <p className="text-sm font-semibold text-white truncate">
                  {user.fullName}
                </p>
                <p className="text-[11px] uppercase tracking-wider text-[#95B8A6]">
                  {user.role === "SUPER_ADMIN" ? "Direction" : "Professeur"}
                </p>
              </div>
            )}

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              title={collapsed ? "Déconnexion" : undefined}
              className="w-full flex items-center justify-center lg:justify-start gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F4A261] hover:bg-red-500/15 hover:text-red-200 transition cursor-pointer"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              {!collapsed && (
                <span>{loggingOut ? "Déconnexion..." : "Déconnexion"}</span>
              )}
            </button>
          </div>
        </motion.aside>

        {/* Colonne 2 dépliable : Modèles & Consignes */}
        <AnimatePresence>
          {configOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="overflow-hidden h-full shadow-xl"
            >
              {renderConfigColumn()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* HEADER + DRAWER MOBILE */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-20 h-16 bg-[#143628] text-white px-4 flex items-center justify-between shadow-md">
          <Link href="/admin" className="flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="Logo Askit"
              width={32}
              height={32}
              className="object-contain"
            />
            <span className={`${brandFont.className} text-xl font-bold`}>
              Askit
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfigOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-[#A7D7C5] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{activeModel.shortLabel}</span>
            </button>

            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Tiroir Mobile Modèles & Consignes */}
        <AnimatePresence>
          {configOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setConfigOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              />
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 340, damping: 34 }}
                className="relative z-10 h-full shadow-2xl"
              >
                {renderConfigColumn()}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Tiroir Mobile Navigation */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 340, damping: 34 }}
                className="fixed inset-y-0 left-0 w-72 bg-[#143628] text-white z-50 flex flex-col lg:hidden shadow-2xl"
              >
                <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <Image
                      src="/logo.png"
                      alt="Logo Askit"
                      width={32}
                      height={32}
                      className="object-contain"
                    />
                    <span className={`${brandFont.className} text-xl font-bold`}>
                      Askit
                    </span>
                  </div>
                  <button
                    onClick={() => setMobileOpen(false)}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {renderNavLinks(false, () => setMobileOpen(false))}

                <div className="p-4 border-t border-white/10 space-y-3">
                  <div className="px-3 py-2 rounded-xl bg-white/5">
                    <p className="text-sm font-semibold truncate">
                      {user.fullName}
                    </p>
                    <p className="text-xs text-[#95B8A6]">{user.role}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#F4A261] hover:bg-red-500/15 cursor-pointer"
                  >
                    <LogOut className="w-5 h-5" />
                    <span>Déconnexion</span>
                  </button>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* CONTENU PRINCIPAL AVEC TRANSITION FLUIDE */}
        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

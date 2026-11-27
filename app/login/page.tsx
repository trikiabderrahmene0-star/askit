"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Space_Grotesk } from "next/font/google";
import { motion, useMotionValue, useMotionTemplate } from "framer-motion";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Mail,
  GraduationCap,
  UserPlus,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";

const brandFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["700"],
});

interface ClassOption {
  id: string;
  name: string;
  level?: string;
}

export default function LoginPage() {
  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");

  // Champs connexion
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Champs inscription élève
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState<ClassOption[]>([]);

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [loading, setLoading] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  useEffect(() => {
    fetch("/api/auth/register")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.classes)) {
          setClasses(d.classes);
        }
      })
      .catch(() => {});
  }, []);

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - left);
    mouseY.set(e.clientY - top);
  }

  const spotlightBg = useMotionTemplate`radial-gradient(550px circle at ${mouseX}px ${mouseY}px, rgba(82, 183, 136, 0.22), transparent 80%)`;

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Identifiants incorrects");
        setErrorKey((prev) => prev + 1);
        setLoading(false);
        return;
      }

      if (data.role === "ELEVE") {
        window.location.href = "/eleve";
      } else {
        window.location.href = "/admin";
      }
    } catch {
      setError("Erreur de connexion");
      setErrorKey((prev) => prev + 1);
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email, classId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Impossible d'envoyer la demande.");
        setErrorKey((prev) => prev + 1);
        setLoading(false);
        return;
      }

      setSuccessMsg(data.message || "Demande envoyée avec succès !");
      setFirstName("");
      setLastName("");
      setEmail("");
      setClassId("");
      setLoading(false);
    } catch {
      setError("Erreur réseau lors de l'envoi de la demande.");
      setErrorKey((prev) => prev + 1);
      setLoading(false);
    }
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative min-h-screen flex items-center justify-center bg-[#0F291E] px-4 py-8 overflow-hidden select-none"
    >
      {/* Grille animée en arrière-plan */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(247, 244, 235, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(247, 244, 235, 0.08) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Halo interactif qui suit la souris */}
      <motion.div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{ background: spotlightBg }}
      />

      {/* Orbes lumineux flottants */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], x: [0, 40, 0], y: [0, -30, 0] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-28 -left-28 w-96 h-96 rounded-full bg-[#2D6A4F]/35 blur-3xl pointer-events-none"
      />
      <motion.div
        animate={{ scale: [1, 1.25, 1], x: [0, -35, 0], y: [0, 35, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-[#52B788]/20 blur-3xl pointer-events-none"
      />

      {/* Carte centrale */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md rounded-3xl bg-[#F7F4EB]/95 backdrop-blur-xl border border-white/30 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.55)] p-8 sm:p-10"
      >
        {/* Signature + Logo + Titre */}
        <div className="flex flex-col items-center mb-7">
          <span className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[#2D6A4F] mb-3">
            made by abderr
          </span>

          <motion.div
            whileHover={{ scale: 1.07, rotate: [-1.5, 1.5, 0] }}
            transition={{ duration: 0.3 }}
            className="mb-3"
          >
            <Image
              src="/logo.png"
              alt="Logo Askit"
              width={72}
              height={72}
              priority
              className="object-contain"
            />
          </motion.div>

          <h1
            className={`${brandFont.className} text-4xl font-bold tracking-tight bg-gradient-to-r from-[#0B2419] via-[#1B4332] to-[#2D6A4F] bg-clip-text text-transparent`}
          >
            Askit
          </h1>
          <p className="text-xs font-medium text-[#5C7469] mt-1">
            {mode === "LOGIN"
              ? "Connexion à ton espace pédagogique"
              : "Demande d'ouverture de compte élève"}
          </p>
        </div>

        {error && (
          <motion.div
            key={errorKey}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
            transition={{ duration: 0.3 }}
            className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm text-center font-medium"
          >
            {error}
          </motion.div>
        )}

        {successMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === "LOGIN" ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Nom d&apos;utilisateur
              </label>
              <div className="relative group">
                <User className="w-4 h-4 text-[#5C7469] group-focus-within:text-[#143628] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ex: dupont.lucas"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-[#DFD8C8] text-[#143628] placeholder:text-[#9AA8A1] focus:outline-none focus:ring-2 focus:ring-[#40916C] focus:border-[#40916C] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Mot de passe
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-[#5C7469] group-focus-within:text-[#143628] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-white border border-[#DFD8C8] text-[#143628] placeholder:text-[#9AA8A1] focus:outline-none focus:ring-2 focus:ring-[#40916C] focus:border-[#40916C] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#5C7469] hover:text-[#143628] transition cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: loading ? 1 : 1.015 }}
              whileTap={{ scale: loading ? 1 : 0.985 }}
              className="w-full py-3.5 rounded-xl bg-[#143628] hover:bg-[#1B4332] text-white font-semibold shadow-lg shadow-[#143628]/25 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Se connecter</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>

            <div className="pt-3 border-t border-[#E5DFD0] text-center">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setSuccessMsg("");
                  setMode("REGISTER");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2D6A4F] hover:text-[#143628] transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>T&apos;as pas de compte ? Créer un compte</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                  Prénom
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Lucas"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#40916C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                  Nom
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dupont"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#40916C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                Adresse Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#5C7469] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="lucas.dupont@ecole.fr"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#40916C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1">
                Classe
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-[#5C7469] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  required
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#40916C]"
                >
                  <option value="">-- Sélectionne ta classe --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.level ? `(${c.level})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: loading ? 1 : 1.015 }}
              whileTap={{ scale: loading ? 1 : 0.985 }}
              className="w-full py-3 rounded-xl bg-[#143628] hover:bg-[#1B4332] text-white text-sm font-semibold shadow-lg shadow-[#143628]/25 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Envoyer ma demande</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>

            <div className="pt-2.5 border-t border-[#E5DFD0] text-center">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setSuccessMsg("");
                  setMode("LOGIN");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5C7469] hover:text-[#143628] transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour à la connexion</span>
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, CheckCircle2 } from "lucide-react";

interface AllowRetakeButtonProps {
  assessmentId: string;
  studentId: string;
  studentName: string;
  onSuccess?: () => void;
}

export default function AllowRetakeButton({
  assessmentId,
  studentId,
  studentName,
  onSuccess,
}: AllowRetakeButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleAllowRetake() {
    const confirmed = window.confirm(
      `Autoriser ${studentName} à repasser cet examen ?\n\nSa copie précédente et sa note automatique actuelle seront réinitialisées.`
    );
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch("/api/admin/allow-retake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, studentId }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Erreur lors de la réinitialisation.");
      } else {
        setDone(true);
        if (onSuccess) onSuccess();
        router.refresh();
      }
    } catch {
      alert("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Autorisé à repasser</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleAllowRetake}
      disabled={loading}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition cursor-pointer disabled:opacity-50"
    >
      <RotateCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
      <span>{loading ? "Autorisation..." : "Autoriser à repasser"}</span>
    </button>
  );
}

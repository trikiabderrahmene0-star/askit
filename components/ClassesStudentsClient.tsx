"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  UserPlus,
  Plus,
  Search,
  Copy,
  Check,
  Printer,
  Trash2,
  KeyRound,
  GraduationCap,
  FolderPlus,
  X,
  RefreshCw,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Save,
  Eye,
  EyeOff,
} from "lucide-react";
import { downloadStudentCredentialsPdf } from "@/lib/student-credential-pdf";

export interface ClassRecord {
  id: string;
  name: string;
  level: string;
  academic_year: string;
  created_at: string;
}

export interface StudentRecord {
  id: string;
  full_name: string;
  username: string | null;
  password?: string | null;
  email?: string | null;
  class_id: string | null;
  created_at: string;
}

export interface GeneratedCredential {
  id?: string;
  fullName: string;
  username: string;
  password: string;
  classId: string | null;
}

interface ClassesStudentsClientProps {
  initialClasses: ClassRecord[];
  initialStudents: StudentRecord[];
  initialPendingStudents?: StudentRecord[];
}

function previewSlug(str: string) {
  return str
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function generateClientPassword() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  return `${pick(upper)}${pick(digits)}${pick(lower)}${pick(upper)}-${pick(digits)}${pick(lower)}${pick(upper)}${pick(digits)}`;
}

export default function ClassesStudentsClient({
  initialClasses,
  initialStudents,
  initialPendingStudents = [],
}: ClassesStudentsClientProps) {
  const [classes, setClasses] = useState<ClassRecord[]>(initialClasses);
  const [students, setStudents] = useState<StudentRecord[]>(initialStudents);
  const [pendingStudents, setPendingStudents] = useState<StudentRecord[]>(
    initialPendingStudents
  );
  const [pendingDrafts, setPendingDrafts] = useState<
    Record<string, { username: string; password: string; classId: string }>
  >(() => {
    const init: Record<
      string,
      { username: string; password: string; classId: string }
    > = {};
    for (const req of initialPendingStudents) {
      init[req.id] = {
        username: req.username || "",
        password: generateClientPassword(),
        classId: req.class_id || "",
      };
    }
    return init;
  });
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // Filtre actif
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Modale / Panneau création de classe
  const [classFormOpen, setClassFormOpen] = useState(false);
  const [className, setClassName] = useState("");
  const [classLevel, setClassLevel] = useState("Collège");
  const [academicYear, setAcademicYear] = useState("2026-2027");
  const [savingClass, setSavingClass] = useState(false);

  // Panneau ajout d'élèves (Individuel ou Import rapide)
  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [addMode, setAddMode] = useState<"SINGLE" | "BULK">("SINGLE");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [customPassword, setCustomPassword] = useState(() =>
    generateClientPassword()
  );
  const [bulkText, setBulkText] = useState("");
  const [targetClassId, setTargetClassId] = useState<string>("");
  const [savingStudent, setSavingStudent] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");

  // Fiche d'identifiants générée / éditable (modale imprimable & PDF)
  const [credentialsModal, setCredentialsModal] = useState<
    GeneratedCredential[]
  >([]);
  const [modalError, setModalError] = useState("");
  const [savingCreds, setSavingCreds] = useState(false);
  const [savedCredsBanner, setSavedCredsBanner] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));

  // Aperçu en direct de l'identifiant nom.prenom
  const usernamePreview = (() => {
    const f = previewSlug(firstName);
    const l = previewSlug(lastName);
    if (l && f) return `${l}.${f}`;
    return l || f || "nom.prenom";
  })();

  // =========================================================================
  // ACTIONS CLASSES
  // =========================================================================
  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!className.trim()) return;

    setSavingClass(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: className,
          level: classLevel,
          academicYear,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la création de la classe.");
      } else {
        setClasses((prev) => [...prev, data.classItem]);
        setClassName("");
        setClassFormOpen(false);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la création de la classe.");
    } finally {
      setSavingClass(false);
    }
  }

  async function handleDeleteClass(id: string) {
    const res = await fetch(`/api/classes?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setClasses((prev) => prev.filter((c) => c.id !== id));
      setStudents((prev) =>
        prev.map((s) => (s.class_id === id ? { ...s, class_id: null } : s))
      );
      if (selectedClassFilter === id) {
        setSelectedClassFilter("ALL");
      }
    }
  }

  // =========================================================================
  // ACTIONS ÉLÈVES & GÉNÉRATEUR D'IDENTIFIANTS
  // =========================================================================
  async function handleCreateStudents(e: React.FormEvent) {
    e.preventDefault();
    setSavingStudent(true);
    setErrorMsg("");

    try {
      const payload =
        addMode === "SINGLE"
          ? {
              mode: "SINGLE",
              firstName,
              lastName,
              password: customPassword,
              classId: targetClassId || null,
            }
          : {
              mode: "BULK",
              lines: bulkText.split("\n"),
              classId: targetClassId || null,
            };

      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible de créer les comptes élèves.");
      } else {
        setStudents((prev) => [...(data.students || []), ...prev]);
        setModalError("");
        setSavedCredsBanner(false);
        setCredentialsModal(data.credentials || []);
        setFirstName("");
        setLastName("");
        setBulkText("");
        setCustomPassword(generateClientPassword());
        setStudentFormOpen(false);
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la création des élèves.");
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleApprovePending(req: StudentRecord) {
    const draft = pendingDrafts[req.id] || {
      username: req.username || "",
      password: generateClientPassword(),
      classId: req.class_id || "",
    };
    setApprovingId(req.id);
    setErrorMsg("");

    try {
      const res = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: req.id,
          action: "APPROVE_REQUEST",
          username: draft.username,
          password: draft.password,
          classId: draft.classId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la validation du compte.");
      } else {
        setPendingStudents((prev) => prev.filter((p) => p.id !== req.id));
        if (data.student) {
          setStudents((prev) => [data.student, ...prev]);
        }
        if (data.credential) {
          setModalError("");
          setSavedCredsBanner(false);
          setCredentialsModal([data.credential]);
        }
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la validation.");
    } finally {
      setApprovingId(null);
    }
  }

  async function handleRejectPending(id: string) {
    const res = await fetch(`/api/students?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setPendingStudents((prev) => prev.filter((p) => p.id !== id));
    }
  }

  async function handleChangeStudentClass(studentId: string, newClassId: string) {
    const res = await fetch("/api/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: studentId,
        classId: newClassId || null,
      }),
    });

    if (res.ok) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentId ? { ...s, class_id: newClassId || null } : s
        )
      );
    }
  }

  // Ouvre la fiche d'identifiants avec les valeurs ACTUELLES sans écraser le mot de passe
  function handleOpenStudentCard(st: StudentRecord) {
    setModalError("");
    setSavedCredsBanner(false);
    setCredentialsModal([
      {
        id: st.id,
        fullName: st.full_name,
        username: st.username || "",
        password: st.password || "",
        classId: st.class_id,
      },
    ]);
  }

  // Enregistre les modifications d'identifiant / mot de passe depuis la modale
  async function handleSaveModalCredentials(
    cred: GeneratedCredential,
    index: number,
    alsoDownloadPdf = false
  ) {
    if (!cred.id) return;
    setModalError("");
    setSavedCredsBanner(false);
    setSavingCreds(true);

    try {
      const res = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cred.id,
          action: "UPDATE_CREDENTIALS",
          username: cred.username,
          password: cred.password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Erreur lors de l'enregistrement.");
        return false;
      }

      const updatedCred: GeneratedCredential = data.credential || {
        ...cred,
        username: cred.username.trim().toLowerCase(),
        password: cred.password.trim(),
      };

      setCredentialsModal((prev) =>
        prev.map((item, idx) => (idx === index ? updatedCred : item))
      );

      setStudents((prev) =>
        prev.map((s) =>
          s.id === cred.id
            ? {
                ...s,
                username: updatedCred.username,
                password: updatedCred.password,
              }
            : s
        )
      );

      setSavedCredsBanner(true);
      setTimeout(() => setSavedCredsBanner(false), 2500);

      if (alsoDownloadPdf) {
        setDownloadingPdf(true);
        try {
          await downloadStudentCredentialsPdf([updatedCred], classMap);
        } finally {
          setDownloadingPdf(false);
        }
      }
      return true;
    } catch {
      setModalError("Erreur réseau lors de la sauvegarde.");
      return false;
    } finally {
      setSavingCreds(false);
    }
  }

  async function handleDownloadModalPdf() {
    setModalError("");
    // Si 1 élève avec ID, on sauvegarde automatiquement ses champs modifiés avant de générer le PDF
    if (credentialsModal.length === 1 && credentialsModal[0].id) {
      await handleSaveModalCredentials(credentialsModal[0], 0, true);
      return;
    }

    setDownloadingPdf(true);
    try {
      await downloadStudentCredentialsPdf(credentialsModal, classMap);
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleDeleteStudent(studentId: string) {
    const res = await fetch(`/api/students?id=${studentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
    }
  }

  function handleCopyCredential(cred: GeneratedCredential, key: string) {
    const classLabel = cred.classId
      ? classMap.get(cred.classId) || "Non assignée"
      : "Non assignée";
    const text = `Askit — Fiche de connexion élève\nÉlève : ${cred.fullName} (${classLabel})\nIdentifiant : ${cred.username}\nMot de passe : ${cred.password}`;
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleCopyAllCredentials() {
    const allText = credentialsModal
      .map((cred) => {
        const classLabel = cred.classId
          ? classMap.get(cred.classId) || "—"
          : "—";
        return `${cred.fullName} (${classLabel}) | Identifiant : ${cred.username} | Mot de passe : ${cred.password}`;
      })
      .join("\n");
    navigator.clipboard.writeText(allText);
    setCopiedId("ALL");
    setTimeout(() => setCopiedId(null), 2000);
  }

  // Filtrage des élèves affichés
  const filteredStudents = students.filter((st) => {
    const matchesClass =
      selectedClassFilter === "ALL"
        ? true
        : selectedClassFilter === "UNASSIGNED"
        ? !st.class_id
        : st.class_id === selectedClassFilter;

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      st.full_name.toLowerCase().includes(q) ||
      (st.username || "").toLowerCase().includes(q);

    return matchesClass && matchesSearch;
  });

  const unassignedCount = students.filter((s) => !s.class_id).length;

  return (
    <div className="space-y-8 pb-16">
      {/* Styles dédiés à l'impression propre des fiches d'identifiants */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-credentials,
          #printable-credentials * {
            visibility: visible !important;
          }
          #printable-credentials {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: white !important;
            padding: 16px !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Mes élèves et mes classes
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Organisez vos niveaux, inscrivez vos élèves, modifiez leurs accès et générez leurs fiches PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => {
              setErrorMsg("");
              setStudentFormOpen(false);
              setClassFormOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] hover:bg-[#FAF9F5] text-[#143628] text-sm font-semibold transition cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-[#2D6A4F]" />
            <span>Nouvelle classe</span>
          </button>

          <button
            onClick={() => {
              setErrorMsg("");
              setClassFormOpen(false);
              setCustomPassword(generateClientPassword());
              if (
                selectedClassFilter !== "ALL" &&
                selectedClassFilter !== "UNASSIGNED"
              ) {
                setTargetClassId(selectedClassFilter);
              }
              setStudentFormOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold shadow-lg shadow-[#143628]/20 transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Ajouter des élèves</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* =====================================================================
          FORMULAIRE 1 : CRÉATION DE CLASSE / NIVEAU
         ===================================================================== */}
      <AnimatePresence>
        {classFormOpen && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleCreateClass}
            className="bg-white rounded-3xl border border-[#DFD8C8] p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#EFECE2] pb-3">
              <h2 className="text-base font-bold text-[#143628] flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#2D6A4F]" />
                <span>Créer une classe ou un groupe de niveau</span>
              </h2>
              <button
                type="button"
                onClick={() => setClassFormOpen(false)}
                className="p-1.5 rounded-lg text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Nom de la classe *
                </label>
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="ex: 3ème A, Terminale S, BTS 1..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Niveau
                </label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                >
                  <option value="Primaire">Primaire</option>
                  <option value="Collège">Collège</option>
                  <option value="Lycée">Lycée</option>
                  <option value="Supérieur">Enseignement Supérieur</option>
                  <option value="Formation">Formation continue</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                  Année scolaire
                </label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClassFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#F7F4EB] text-xs font-semibold text-[#143628] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingClass}
                className="px-5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                {savingClass ? "Création..." : "Créer la classe"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* =====================================================================
          FORMULAIRE 2 : AJOUT D'ÉLÈVES & GÉNÉRATEUR D'IDENTIFIANTS
         ===================================================================== */}
      <AnimatePresence>
        {studentFormOpen && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleCreateStudents}
            className="bg-white rounded-3xl border border-[#DFD8C8] p-6 sm:p-8 shadow-sm space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE2] pb-4">
              <div className="flex items-center gap-2 bg-[#F7F4EB] p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAddMode("SINGLE")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    addMode === "SINGLE"
                      ? "bg-[#143628] text-white"
                      : "text-[#5C7469] hover:text-[#143628]"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Ajout individuel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode("BULK")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    addMode === "BULK"
                      ? "bg-[#143628] text-white"
                      : "text-[#5C7469] hover:text-[#143628]"
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Import rapide (liste)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setStudentFormOpen(false)}
                className="p-1.5 rounded-lg text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {addMode === "SINGLE" ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Prénom *
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="ex: Lina"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Nom *
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="ex: Benali"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Classe (optionnel)
                  </label>
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                  >
                    <option value="">-- Sans classe --</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3 p-4 rounded-2xl bg-[#E6F2EC] border border-[#C6E0D3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2D6A4F]">
                      Aperçu des identifiants générés
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#143628]">
                      <span>
                        Identifiant :{" "}
                        <strong className="font-mono bg-white px-2 py-0.5 rounded border border-[#C6E0D3]">
                          {usernamePreview}
                        </strong>
                      </span>
                      <span className="flex items-center gap-1.5">
                        Mot de passe :{" "}
                        <input
                          type="text"
                          value={customPassword}
                          onChange={(e) => setCustomPassword(e.target.value)}
                          className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-[#C6E0D3] w-32 text-[#143628]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCustomPassword(generateClientPassword())
                          }
                          title="Générer un nouveau mot de passe"
                          className="p-1 rounded-lg bg-white hover:bg-[#FAF9F5] border border-[#C6E0D3] cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#143628]" />
                        </button>
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingStudent}
                    className="px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold shadow-md transition cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {savingStudent
                      ? "Génération..."
                      : "Créer l'élève & afficher sa fiche"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                      Liste des élèves (un élève par ligne : Prénom Nom)
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={"Lina Benali\nLucas Martin\nChloé Moreau\nYanis Diallo"}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                    />
                  </div>

                  <div className="flex flex-col justify-between bg-[#FAF9F5] p-4 rounded-2xl border border-[#E5DFD0] space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                        Classe cible
                      </label>
                      <select
                        value={targetClassId}
                        onChange={(e) => setTargetClassId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-sm"
                      >
                        <option value="">-- Sans classe --</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-[#5C7469] mt-2">
                        Chaque élève recevra automatiquement son identifiant unique <strong>nom.prenom</strong> et un mot de passe sécurisé prêt à télécharger en PDF.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={savingStudent}
                      className="w-full py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                    >
                      {savingStudent
                        ? "Import en cours..."
                        : "Importer & Générer les fiches"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.form>
        )}
      </AnimatePresence>

      {/* =====================================================================
          DEMANDES D'AUTORISATION DE CRÉATION DE COMPTE ÉLÈVE
         ===================================================================== */}
      {pendingStudents.length > 0 && (
        <div className="bg-amber-50/80 rounded-3xl border border-amber-200 p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#143628]">
                  Demandes de création de compte ({pendingStudents.length})
                </h2>
                <p className="text-xs text-[#5C7469]">
                  Vérifiez ou ajustez l&apos;identifiant (nom.prenom) et le mot de passe avant de valider l&apos;accès.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {pendingStudents.map((req) => {
              const draft = pendingDrafts[req.id] || {
                username: req.username || "",
                password: generateClientPassword(),
                classId: req.class_id || "",
              };

              return (
                <div
                  key={req.id}
                  className="bg-white rounded-2xl border border-amber-200/80 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-[200px]">
                    <p className="font-bold text-sm text-[#143628]">
                      {req.full_name}
                    </p>
                    <p className="text-xs text-[#5C7469]">
                      {req.email || "Email non renseigné"}
                    </p>
                    <select
                      value={draft.classId}
                      onChange={(e) =>
                        setPendingDrafts((prev) => ({
                          ...prev,
                          [req.id]: { ...draft, classId: e.target.value },
                        }))
                      }
                      className="mt-1 px-2.5 py-1 rounded-lg bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
                    >
                      <option value="">Sans classe</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
                        Identifiant (nom.prenom)
                      </label>
                      <input
                        type="text"
                        value={draft.username}
                        onChange={(e) =>
                          setPendingDrafts((prev) => ({
                            ...prev,
                            [req.id]: { ...draft, username: e.target.value },
                          }))
                        }
                        className="font-mono text-xs font-bold px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-[#143628] w-44"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C7469] mb-1">
                        Mot de passe (modifiable)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draft.password}
                          onChange={(e) =>
                            setPendingDrafts((prev) => ({
                              ...prev,
                              [req.id]: { ...draft, password: e.target.value },
                            }))
                          }
                          className="font-mono text-xs font-bold px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-[#143628] w-36"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDrafts((prev) => ({
                              ...prev,
                              [req.id]: {
                                ...draft,
                                password: generateClientPassword(),
                              },
                            }))
                          }
                          title="Régénérer un mot de passe"
                          className="p-2 rounded-xl bg-[#F7F4EB] hover:bg-[#E5DFD0] border border-[#DFD8C8] cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#143628]" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-4 sm:pt-4">
                      <button
                        type="button"
                        disabled={approvingId === req.id}
                        onClick={() => handleApprovePending(req)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {approvingId === req.id ? "Validation..." : "Valider"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRejectPending(req.id)}
                        title="Refuser la demande"
                        className="p-2 rounded-xl text-red-600 hover:bg-red-50 border border-red-200 transition cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          CARTES DES CLASSES / NIVEAUX (FILTRAGE INTERACTIF)
         ===================================================================== */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#5C7469]">
            Mes classes ({classes.length})
          </h2>
          {selectedClassFilter !== "ALL" && (
            <button
              onClick={() => setSelectedClassFilter("ALL")}
              className="text-xs font-semibold text-[#2D6A4F] hover:underline cursor-pointer"
            >
              Afficher tous les élèves ({students.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => setSelectedClassFilter("ALL")}
            className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
              selectedClassFilter === "ALL"
                ? "bg-[#143628] border-[#143628] text-white shadow-md"
                : "bg-white border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <Users
                className={`w-5 h-5 ${
                  selectedClassFilter === "ALL"
                    ? "text-[#A7D7C5]"
                    : "text-[#2D6A4F]"
                }`}
              />
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  selectedClassFilter === "ALL"
                    ? "bg-white/15 text-white"
                    : "bg-[#E6F2EC] text-[#143628]"
                }`}
              >
                {students.length} élève(s)
              </span>
            </div>
            <p className="font-bold text-base">Tous les élèves</p>
            <p
              className={`text-xs mt-0.5 ${
                selectedClassFilter === "ALL"
                  ? "text-white/75"
                  : "text-[#6B8277]"
              }`}
            >
              {unassignedCount > 0
                ? `Dont ${unassignedCount} sans classe`
                : "Effectif complet"}
            </p>
          </button>

          {classes.map((cls) => {
            const count = students.filter((s) => s.class_id === cls.id).length;
            const active = selectedClassFilter === cls.id;

            return (
              <div
                key={cls.id}
                onClick={() => setSelectedClassFilter(cls.id)}
                className={`p-4 rounded-2xl border transition cursor-pointer flex flex-col justify-between ${
                  active
                    ? "bg-[#143628] border-[#143628] text-white shadow-md"
                    : "bg-white border-[#E5DFD0] text-[#143628] hover:border-[#2D6A4F]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      active
                        ? "bg-white/15 text-white"
                        : "bg-[#F7F4EB] text-[#5C7469]"
                    }`}
                  >
                    {cls.level}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClass(cls.id);
                    }}
                    title="Supprimer cette classe"
                    className={`p-1 rounded-lg transition cursor-pointer ${
                      active
                        ? "text-white/70 hover:text-white hover:bg-white/10"
                        : "text-red-500 hover:bg-red-50"
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <p className="font-bold text-base line-clamp-1">{cls.name}</p>
                  <p
                    className={`text-xs mt-0.5 ${
                      active ? "text-white/75" : "text-[#6B8277]"
                    }`}
                  >
                    {count} élève(s) • {cls.academic_year}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          TABLEAU DES ÉLÈVES & GESTION DES AFFECTATIONS
         ===================================================================== */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#EFECE2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#143628]">
              Liste des élèves ({filteredStudents.length})
            </h2>
            <p className="text-xs text-[#5C7469]">
              Cliquez sur « Fiche identifiants » pour consulter, modifier ou télécharger le PDF d&apos;un élève.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nom ou identifiant..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
            />
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[#143628]">
              Aucun élève trouvé dans cette sélection
            </p>
            <button
              type="button"
              onClick={() => setStudentFormOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143628] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter un élève</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE2] bg-[#FAF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                  <th className="py-3.5 px-5">Élève</th>
                  <th className="py-3.5 px-5">Identifiant</th>
                  <th className="py-3.5 px-5">Mot de passe</th>
                  <th className="py-3.5 px-5">Classe</th>
                  <th className="py-3.5 px-5 text-right">Identifiants & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE2] text-sm">
                {filteredStudents.map((st) => {
                  const isVisible = Boolean(visiblePasswords[st.id]);
                  return (
                    <tr key={st.id} className="hover:bg-[#FAF9F5]/70 transition">
                      <td className="py-3.5 px-5 font-bold text-[#143628]">
                        {st.full_name}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[#F7F4EB] border border-[#DFD8C8] text-[#143628]">
                          {st.username || "—"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-[#FAF9F5] border border-[#DFD8C8] text-[#143628]">
                            {st.password
                              ? isVisible
                                ? st.password
                                : "••••••••"
                              : "Non défini"}
                          </span>
                          {st.password && (
                            <button
                              type="button"
                              onClick={() =>
                                setVisiblePasswords((prev) => ({
                                  ...prev,
                                  [st.id]: !prev[st.id],
                                }))
                              }
                              title={isVisible ? "Masquer" : "Afficher"}
                              className="p-1 text-[#6B8277] hover:text-[#143628] cursor-pointer"
                            >
                              {isVisible ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-5">
                        <select
                          value={st.class_id || ""}
                          onChange={(e) =>
                            handleChangeStudentClass(st.id, e.target.value)
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs font-semibold text-[#143628] focus:outline-none focus:border-[#2D6A4F]"
                        >
                          <option value="">Sans classe</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenStudentCard(st)}
                            title="Consulter, modifier ou télécharger la fiche PDF de l'élève"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-semibold transition cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Fiche identifiants</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(st.id)}
                            title="Supprimer l'élève"
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* =====================================================================
          MODALE FICHE D'IDENTIFIANTS ÉDITABLE, COPIABLE & PDF
         ===================================================================== */}
      <AnimatePresence>
        {credentialsModal.length > 0 && (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* En-tête modale */}
              <div className="p-5 sm:p-6 border-b border-[#EFECE2] flex flex-wrap items-center justify-between gap-3 no-print">
                <div>
                  <h3 className="text-lg font-bold text-[#143628]">
                    Fiche d&apos;identifiants élève ({credentialsModal.length})
                  </h3>
                  <p className="text-xs text-[#5C7469]">
                    Modifiez l&apos;identifiant ou le mot de passe si besoin, puis téléchargez la fiche PDF.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {credentialsModal.length > 1 && (
                    <button
                      type="button"
                      onClick={handleCopyAllCredentials}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F7F4EB] hover:bg-[#E5DFD0] text-[#143628] text-xs font-semibold transition cursor-pointer"
                    >
                      {copiedId === "ALL" ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Tout copié !</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Tout copier</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={downloadingPdf || savingCreds}
                    onClick={handleDownloadModalPdf}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingPdf || savingCreds
                        ? "Génération PDF..."
                        : "Télécharger PDF"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-bold transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCredentialsModal([])}
                    className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {modalError && (
                <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium no-print">
                  {modalError}
                </div>
              )}

              {savedCredsBanner && (
                <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2 no-print">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Identifiants enregistrés avec succès !</span>
                </div>
              )}

              {/* Zone des cartes d'identifiants */}
              <div
                id="printable-credentials"
                className="p-6 overflow-y-auto space-y-4 bg-[#FAF9F5]"
              >
                {credentialsModal.map((cred, index) => {
                  const key = cred.id || `${cred.username}_${index}`;
                  const classLabel = cred.classId
                    ? classMap.get(cred.classId) || "Non assignée"
                    : "Non assignée";
                  const isEditable = Boolean(cred.id);

                  return (
                    <div
                      key={key}
                      className="bg-white rounded-2xl border-2 border-dashed border-[#C6D4CD] p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE2] pb-2.5">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                            Askit • Espace Élève
                          </span>
                          <h4 className="text-base font-bold text-[#143628]">
                            {cred.fullName}{" "}
                            <span className="text-xs font-medium text-[#6B8277]">
                              ({classLabel})
                            </span>
                          </h4>
                        </div>

                        <div className="no-print flex items-center gap-2">
                          {isEditable && (
                            <button
                              type="button"
                              disabled={savingCreds}
                              onClick={() =>
                                handleSaveModalCredentials(cred, index, false)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>
                                {savingCreds ? "Sauvegarde..." : "Enregistrer"}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyCredential(cred, key)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-semibold transition cursor-pointer"
                          >
                            {copiedId === key ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Copié !</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copier</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5DFD0]">
                          <label className="block text-[#6B8277] mb-1 font-semibold">
                            Nom d&apos;utilisateur (modifiable)
                          </label>
                          {isEditable ? (
                            <input
                              type="text"
                              value={cred.username}
                              onChange={(e) =>
                                setCredentialsModal((prev) =>
                                  prev.map((item, idx) =>
                                    idx === index
                                      ? { ...item, username: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="w-full font-mono text-sm font-bold text-[#143628] bg-white px-2.5 py-1.5 rounded-lg border border-[#DFD8C8] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                            />
                          ) : (
                            <p className="font-mono text-sm font-bold text-[#143628]">
                              {cred.username}
                            </p>
                          )}
                        </div>

                        <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5DFD0]">
                          <label className="block text-[#6B8277] mb-1 font-semibold">
                            Mot de passe (modifiable)
                          </label>
                          {isEditable ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={cred.password}
                                placeholder="Saisir un mot de passe..."
                                onChange={(e) =>
                                  setCredentialsModal((prev) =>
                                    prev.map((item, idx) =>
                                      idx === index
                                        ? { ...item, password: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="w-full font-mono text-sm font-bold text-[#143628] bg-white px-2.5 py-1.5 rounded-lg border border-[#DFD8C8] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setCredentialsModal((prev) =>
                                    prev.map((item, idx) =>
                                      idx === index
                                        ? {
                                            ...item,
                                            password: generateClientPassword(),
                                          }
                                        : item
                                    )
                                  )
                                }
                                title="Générer un nouveau mot de passe"
                                className="no-print p-2 rounded-lg bg-white hover:bg-[#F7F4EB] border border-[#DFD8C8] cursor-pointer shrink-0"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-[#143628]" />
                              </button>
                            </div>
                          ) : (
                            <p className="font-mono text-sm font-bold text-[#143628]">
                              {cred.password}
                            </p>
                          )}
                        </div>
                      </div>

                      <p className="text-[11px] text-[#6B8277]">
                        Conservez précieusement cette fiche pour accéder à vos entraînements, examens, cours et notes sur Askit.
                      </p>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

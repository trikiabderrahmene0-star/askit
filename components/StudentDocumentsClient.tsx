"use client";

import { useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  File,
  Download,
  Eye,
  Trash2,
  Search,
  BookOpen,
  X,
  CheckCircle2,
  AlertCircle,
  Send,
  UserCheck,
  Users,
  Calendar,
} from "lucide-react";

export interface StudentDocumentItem {
  id: string;
  title: string;
  subject: string;
  description: string | null;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
  sender_role: string;
  target_type: string;
  created_at: string;
}

interface StudentDocumentsClientProps {
  initialReceivedDocs: StudentDocumentItem[];
  initialSubmittedDocs: StudentDocumentItem[];
}

function formatFileSize(bytes: number) {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function detectPreviewKind(doc: StudentDocumentItem): "PDF" | "IMAGE" | "OTHER" {
  const type = (doc.file_type || "").toUpperCase();
  const name = (doc.file_name || doc.file_url || "").toLowerCase();

  if (type.includes("PDF") || name.endsWith(".pdf")) return "PDF";
  if (
    type.includes("IMAGE") ||
    /\.(png|jpe?g|webp|gif|svg)(\?|$)/.test(name)
  ) {
    return "IMAGE";
  }
  return "OTHER";
}

function getFileIcon(doc: StudentDocumentItem) {
  const kind = detectPreviewKind(doc);
  const name = (doc.file_name || "").toLowerCase();

  if (kind === "PDF") return <FileText className="w-5 h-5 text-red-600" />;
  if (kind === "IMAGE")
    return <ImageIcon className="w-5 h-5 text-emerald-700" />;
  if (name.endsWith(".xls") || name.endsWith(".xlsx") || name.endsWith(".csv")) {
    return <FileSpreadsheet className="w-5 h-5 text-green-700" />;
  }
  return <File className="w-5 h-5 text-[#143628]" />;
}

export default function StudentDocumentsClient({
  initialReceivedDocs,
  initialSubmittedDocs,
}: StudentDocumentsClientProps) {
  const [activeTab, setActiveTab] = useState<"RECEIVED" | "SUBMITTED">(
    "RECEIVED"
  );
  const [receivedDocs] = useState<StudentDocumentItem[]>(initialReceivedDocs);
  const [submittedDocs, setSubmittedDocs] =
    useState<StudentDocumentItem[]>(initialSubmittedDocs);

  // Filtres pour les documents reçus
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Modale de prévisualisation
  const [previewDoc, setPreviewDoc] = useState<StudentDocumentItem | null>(
    null
  );

  // Formulaire de dépôt de devoir (Upload)
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Mathématiques");
  const [comment, setComment] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Matières disponibles dans les documents reçus
  const subjectsList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of receivedDocs) {
      const s = d.subject?.trim() || "Général";
      counts.set(s, (counts.get(s) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [receivedDocs]);

  // Filtrage des documents reçus
  const filteredReceivedDocs = useMemo(() => {
    return receivedDocs.filter((doc) => {
      if (selectedSubject !== "ALL" && doc.subject !== selectedSubject) {
        return false;
      }
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchTitle = (doc.title || doc.file_name)
          .toLowerCase()
          .includes(q);
        const matchSubj = (doc.subject || "").toLowerCase().includes(q);
        const matchDesc = (doc.description || "").toLowerCase().includes(q);
        if (!matchTitle && !matchSubj && !matchDesc) return false;
      }
      return true;
    });
  }, [receivedDocs, selectedSubject, searchQuery]);

  // Sélection ou glisser-déposer d'un fichier
  function handleFileChosen(file: File | undefined) {
    if (!file) return;
    setErrorMsg("");

    // Limite de sécurité de 4.5 Mo pour compatibilité serverless
    const maxBytes = 4.5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorMsg(
        "Le fichier dépasse la taille maximale autorisée (4,5 Mo). Compresse ton PDF ou ton image avant l'envoi."
      );
      return;
    }

    setSelectedFile(file);
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, "");
      setTitle(cleanName);
    }
  }

  // Envoi du devoir au professeur
  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg("Sélectionne d'abord un fichier à envoyer.");
      return;
    }
    if (!title.trim()) {
      setErrorMsg("Indique un titre pour ton devoir.");
      return;
    }

    setUploading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", title.trim());
      formData.append("subject", subject.trim() || "Devoir élève");
      formData.append("description", comment.trim());
      formData.append("targetType", "PROF");
      formData.append("targetIds", JSON.stringify([]));

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'envoi du fichier.");
      } else {
        const createdDoc: StudentDocumentItem = data.document || {
          id: crypto.randomUUID(),
          title: title.trim(),
          subject: subject.trim(),
          description: comment.trim() || null,
          file_name: selectedFile.name,
          file_url: data.fileUrl || "",
          file_type: selectedFile.type || "OTHER",
          file_size: selectedFile.size,
          sender_role: "ELEVE",
          target_type: "PROF",
          created_at: new Date().toISOString(),
        };

        setSubmittedDocs((prev) => [createdDoc, ...prev]);
        setTitle("");
        setComment("");
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
        setSuccessMsg(
          "Ton devoir a bien été envoyé et transmis à ton professeur !"
        );
      }
    } catch {
      setErrorMsg("Erreur réseau pendant l'envoi du devoir.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteSubmitted(id: string) {
    const res = await fetch(`/api/documents?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSubmittedDocs((prev) => prev.filter((d) => d.id !== id));
    }
  }

  return (
    <div className="space-y-8 pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Mes documents
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Consulte les cours partagés par ton professeur et dépose tes devoirs en ligne.
          </p>
        </div>

        {/* Sélecteur d'onglets Reçus / Déposés */}
        <div className="flex bg-white p-1.5 rounded-2xl border border-[#DFD8C8] shadow-2xs w-fit">
          <button
            type="button"
            onClick={() => {
              setActiveTab("RECEIVED");
              setErrorMsg("");
              setSuccessMsg("");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === "RECEIVED"
                ? "bg-[#143628] text-white shadow-2xs"
                : "text-[#5C7469] hover:text-[#143628]"
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>Reçus ({receivedDocs.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("SUBMITTED");
              setErrorMsg("");
              setSuccessMsg("");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              activeTab === "SUBMITTED"
                ? "bg-[#143628] text-white shadow-2xs"
                : "text-[#5C7469] hover:text-[#143628]"
            }`}
          >
            <UploadCloud className="w-4 h-4" />
            <span>Mes dépôts ({submittedDocs.length})</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg("")}
            className="text-xs underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* =====================================================================
          ONGLET 1 : DOCUMENTS REÇUS DU PROFESSEUR
         ===================================================================== */}
      {activeTab === "RECEIVED" && (
        <div className="space-y-6">
          {/* Barre de filtres */}
          <div className="bg-white rounded-3xl border border-[#E5DFD0] p-5 shadow-xs space-y-4">
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C7469] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#2D6A4F]" />
                Filtrer par matière
              </span>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSubject("ALL")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    selectedSubject === "ALL"
                      ? "bg-[#143628] text-white border-[#143628]"
                      : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:bg-[#F1ECE0]"
                  }`}
                >
                  Toutes ({receivedDocs.length})
                </button>

                {subjectsList.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSelectedSubject(s.name)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      selectedSubject === s.name
                        ? "bg-[#143628] text-white border-[#143628]"
                        : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8] hover:bg-[#F1ECE0]"
                    }`}
                  >
                    {s.name} ({s.count})
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#EFECE2] relative">
              <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2 translate-y-1.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un cours, une fiche de révision ou un mot-clé..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>
          </div>

          {/* Liste des ressources reçues */}
          {filteredReceivedDocs.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto">
                <FolderOpen className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-[#143628]">
                Aucun document reçu
              </h2>
              <p className="text-sm text-[#5C7469] max-w-md mx-auto">
                {receivedDocs.length === 0
                  ? "Ton professeur n'a pas encore publié de support de cours pour ta classe."
                  : "Aucun document ne correspond à ta recherche."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredReceivedDocs.map((doc, idx) => {
                const isPersonal = doc.target_type === "STUDENTS";
                const previewKind = detectPreviewKind(doc);

                return (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs hover:shadow-md hover:border-[#2D6A4F] transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      {/* Matière + Badge Classe ou Individuel */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-xs font-bold">
                          {doc.subject || "Cours"}
                        </span>

                        {isPersonal ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                            <UserCheck className="w-3 h-3" />
                            <span>Pour toi</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F7F4EB] text-[#5C7469] text-[10px] font-bold">
                            <Users className="w-3 h-3" />
                            <span>Classe</span>
                          </span>
                        )}
                      </div>

                      {/* Icône + Titre */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF9F5] border border-[#E5DFD0] flex items-center justify-center shrink-0">
                          {getFileIcon(doc)}
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-base font-bold text-[#143628] line-clamp-2">
                            {doc.title || doc.file_name}
                          </h2>
                          <p className="text-[11px] text-[#6B8277] truncate mt-0.5">
                            {doc.file_name}
                            {doc.file_size > 0
                              ? ` • ${formatFileSize(doc.file_size)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {/* Description du prof */}
                      {doc.description && (
                        <p className="text-xs text-[#4A6358] bg-[#FAF9F5] p-3 rounded-xl border border-[#EFECE2] line-clamp-3">
                          {doc.description}
                        </p>
                      )}

                      <p className="text-[11px] text-[#6B8277] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          Publié le{" "}
                          {new Date(doc.created_at).toLocaleDateString("fr-FR", {
                            day: "2-digit",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                      </p>
                    </div>

                    {/* Boutons Prévisualiser & Télécharger */}
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="py-2.5 px-3 rounded-xl bg-[#FAF9F5] hover:bg-[#E6F2EC] border border-[#DFD8C8] text-[#143628] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>
                          {previewKind === "OTHER" ? "Détails" : "Aperçu"}
                        </span>
                      </button>

                      <a
                        href={doc.file_url}
                        download={doc.file_name || true}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 px-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Télécharger</span>
                      </a>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          ONGLET 2 : DÉPOSER UN DEVOIR / FICHIER AU PROFESSEUR (UPLOAD)
         ===================================================================== */}
      {activeTab === "SUBMITTED" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Formulaire d'envoi (5 colonnes) */}
          <form
            onSubmit={handleUploadSubmit}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-5 h-fit"
          >
            <div>
              <h2 className="text-lg font-bold text-[#143628] flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-[#2D6A4F]" />
                <span>Envoyer un devoir au prof</span>
              </h2>
              <p className="text-xs text-[#5C7469] mt-1">
                Dépose ton travail (PDF, Word, photo de copie, présentation — max 4,5 Mo).
              </p>
            </div>

            {/* Zone glisser-déposer */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileChosen(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center transition cursor-pointer ${
                isDragging
                  ? "border-[#143628] bg-[#E6F2EC]"
                  : selectedFile
                  ? "border-[#2D6A4F] bg-[#E6F2EC]/50"
                  : "border-[#DFD8C8] bg-[#FAF9F5] hover:border-[#2D6A4F]"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={(e) => handleFileChosen(e.target.files?.[0])}
              />

              <UploadCloud className="w-8 h-8 text-[#2D6A4F] mx-auto mb-2" />
              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#143628] truncate">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-[#2D6A4F]">
                    {formatFileSize(selectedFile.size)} • Cliquer pour changer
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#143628]">
                    Clique ici ou glisse ton fichier
                  </p>
                  <p className="text-[11px] text-[#6B8277]">
                    PDF, DOCX, XLSX, PPTX, JPG, PNG (max. 4,5 Mo)
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Titre du devoir *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ex: Devoir maison n°3 — Fonction dérivée"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Matière
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="ex: Mathématiques, Français..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Commentaire pour le professeur (optionnel)
              </label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Ajoute une précision sur ton travail ou une question..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="w-full py-3 px-4 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold shadow-md shadow-[#143628]/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-45"
            >
              <Send className="w-4 h-4" />
              <span>
                {uploading ? "Envoi en cours..." : "Transmettre au professeur"}
              </span>
            </button>
          </form>

          {/* Historique des fichiers déposés par l'élève (7 colonnes) */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#143628]">
                Historique de mes envois ({submittedDocs.length})
              </h2>
              <p className="text-xs text-[#5C7469]">
                Tous les fichiers que tu as déposés apparaissent immédiatement dans l&apos;espace de ton professeur.
              </p>
            </div>

            {submittedDocs.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#FAF9F5] border border-dashed border-[#DFD8C8] text-center space-y-2">
                <FileText className="w-8 h-8 text-[#9AA8A1] mx-auto" />
                <p className="text-sm font-bold text-[#143628]">
                  Aucun devoir déposé pour le moment
                </p>
                <p className="text-xs text-[#6B8277]">
                  Utilise le formulaire à gauche pour remettre ton premier devoir en ligne.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFECE2] border border-[#EFECE2] rounded-2xl overflow-hidden">
                {submittedDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 bg-[#FAF9F5]/50 hover:bg-[#FAF9F5] transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white border border-[#E5DFD0] flex items-center justify-center shrink-0">
                        {getFileIcon(doc)}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#E6F2EC] text-[#143628] text-[10px] font-bold">
                            {doc.subject || "Devoir"}
                          </span>
                          <span className="text-[11px] text-[#6B8277]">
                            Envoyé le{" "}
                            {new Date(doc.created_at).toLocaleDateString(
                              "fr-FR",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </span>
                        </div>

                        <p className="text-sm font-bold text-[#143628] truncate">
                          {doc.title || doc.file_name}
                        </p>

                        {doc.description && (
                          <p className="text-xs text-[#5C7469] italic line-clamp-2">
                            « {doc.description} »
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        title="Aperçu"
                        className="p-2 rounded-xl bg-white hover:bg-[#E6F2EC] border border-[#DFD8C8] text-[#143628] transition cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <a
                        href={doc.file_url}
                        download={doc.file_name || true}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Télécharger"
                        className="p-2 rounded-xl bg-white hover:bg-[#E6F2EC] border border-[#DFD8C8] text-[#143628] transition"
                      >
                        <Download className="w-4 h-4" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDeleteSubmitted(doc.id)}
                        title="Supprimer cet envoi"
                        className="p-2 rounded-xl bg-white hover:bg-red-50 border border-[#DFD8C8] text-red-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODALE DE PRÉVISUALISATION INTÉGRÉE (PDF / IMAGE / TÉLÉCHARGEMENT)
         ===================================================================== */}
      <AnimatePresence>
        {previewDoc && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Barre supérieure */}
              <div className="p-4 sm:px-6 border-b border-[#EFECE2] flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#2D6A4F]">
                    {previewDoc.subject}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-[#143628] truncate">
                    {previewDoc.title || previewDoc.file_name}
                  </h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={previewDoc.file_url}
                    download={previewDoc.file_name || true}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-bold transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Télécharger</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Zone d'aperçu */}
              <div className="flex-1 bg-[#FAF9F5] overflow-auto flex items-center justify-center min-h-[420px]">
                {detectPreviewKind(previewDoc) === "PDF" ? (
                  <iframe
                    src={previewDoc.file_url}
                    title={previewDoc.title || previewDoc.file_name}
                    className="w-full h-[70vh] border-0"
                  />
                ) : detectPreviewKind(previewDoc) === "IMAGE" ? (
                  <div className="p-6 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewDoc.file_url}
                      alt={previewDoc.title || previewDoc.file_name}
                      className="max-h-[68vh] max-w-full rounded-xl shadow-sm object-contain"
                    />
                  </div>
                ) : (
                  <div className="p-10 text-center space-y-4 max-w-md">
                    <div className="w-16 h-16 rounded-2xl bg-white border border-[#E5DFD0] flex items-center justify-center mx-auto">
                      {getFileIcon(previewDoc)}
                    </div>
                    <h4 className="text-base font-bold text-[#143628]">
                      Aperçu direct non disponible pour ce format
                    </h4>
                    <p className="text-xs text-[#5C7469]">
                      Ce fichier ({previewDoc.file_name}) peut être téléchargé et ouvert directement sur ton appareil.
                    </p>
                    {previewDoc.description && (
                      <p className="text-xs text-[#143628] bg-white p-3.5 rounded-xl border border-[#E5DFD0]">
                        {previewDoc.description}
                      </p>
                    )}
                    <a
                      href={previewDoc.file_url}
                      download={previewDoc.file_name || true}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] text-white text-xs font-bold"
                    >
                      <Download className="w-4 h-4" />
                      <span>Télécharger le fichier</span>
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
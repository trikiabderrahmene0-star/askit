"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen,
  Inbox,
  Upload,
  Plus,
  X,
  FileText,
  Image as ImageIcon,
  Presentation,
  File,
  Download,
  Trash2,
  Users,
  UserCheck,
  Search,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

export interface DocumentItem {
  id: string;
  title: string;
  subject: string;
  description: string | null;
  file_name: string;
  file_url: string;
  file_type: "PDF" | "WORD" | "IMAGE" | "PPT" | "OTHER" | string;
  file_size: number;
  uploaded_by: string;
  sender_role: string;
  target_type: "CLASSES" | "STUDENTS" | string;
  target_ids: string[];
  created_at: string;
  student_name?: string;
  class_id?: string | null;
  class_name?: string;
}

interface DocumentsClientProps {
  initialSharedDocs: DocumentItem[];
  initialStudentDocs: DocumentItem[];
  classes: { id: string; name: string }[];
  students: { id: string; full_name: string; class_id: string | null }[];
}

function formatBytes(bytes: number) {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function getFileBadge(fileType: string) {
  switch (fileType) {
    case "PDF":
      return {
        label: "PDF",
        bg: "bg-red-50 text-red-700 border-red-200",
        Icon: FileText,
      };
    case "WORD":
      return {
        label: "Word",
        bg: "bg-blue-50 text-blue-700 border-blue-200",
        Icon: FileText,
      };
    case "PPT":
      return {
        label: "Présentation",
        bg: "bg-amber-50 text-amber-800 border-amber-200",
        Icon: Presentation,
      };
    case "IMAGE":
      return {
        label: "Image",
        bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
        Icon: ImageIcon,
      };
    default:
      return {
        label: "Fichier",
        bg: "bg-[#F7F4EB] text-[#143628] border-[#DFD8C8]",
        Icon: File,
      };
  }
}

export default function DocumentsClient({
  initialSharedDocs,
  initialStudentDocs,
  classes,
  students,
}: DocumentsClientProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<"SHARED" | "RECEIVED">("SHARED");
  const [sharedDocs, setSharedDocs] =
    useState<DocumentItem[]>(initialSharedDocs);
  const [studentDocs] = useState<DocumentItem[]>(initialStudentDocs);

  // Formulaire d'upload Prof
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [targetType, setTargetType] = useState<"CLASSES" | "STUDENTS">(
    "CLASSES"
  );
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Filtres onglet Élèves
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");

  function toggleTarget(id: string) {
    setSelectedTargets((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  }

  function resetUploadForm() {
    setSelectedFile(null);
    setTitle("");
    setSubject("");
    setDescription("");
    setTargetType("CLASSES");
    setSelectedTargets([]);
    setErrorMsg("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    if (!title.trim()) {
      const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
      setTitle(cleanTitle);
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg("Veuillez sélectionner un fichier (PDF, Word, Image ou PPT).");
      return;
    }

    setUploading(true);
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", title || selectedFile.name);
      formData.append("subject", subject || "Général");
      formData.append("description", description);
      formData.append("targetType", targetType);
      formData.append("targetIds", JSON.stringify(selectedTargets));

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'envoi du document.");
        setUploading(false);
        return;
      }

      setSharedDocs((prev) => [data.document, ...prev]);
      resetUploadForm();
      setUploadOpen(false);
    } catch {
      setErrorMsg("Erreur réseau pendant l'envoi du fichier.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDoc(id: string) {
    const res = await fetch(`/api/documents?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSharedDocs((prev) => prev.filter((d) => d.id !== id));
    }
  }

  // Filtrage des fichiers reçus des élèves
  const filteredStudentDocs = studentDocs.filter((doc) => {
    const matchesClass =
      classFilter === "ALL" || doc.class_id === classFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      doc.title.toLowerCase().includes(q) ||
      doc.file_name.toLowerCase().includes(q) ||
      (doc.student_name || "").toLowerCase().includes(q);
    return matchesClass && matchesSearch;
  });

  return (
    <div className="space-y-8 pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Mes documents
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Partagez vos supports de cours aux classes et téléchargez les travaux déposés par vos élèves.
          </p>
        </div>

        {activeTab === "SHARED" && (
          <button
            onClick={() => {
              resetUploadForm();
              setUploadOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold shadow-lg shadow-[#143628]/20 transition cursor-pointer"
          >
            {uploadOpen ? (
              <>
                <X className="w-4 h-4" />
                <span>Fermer</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Partager un document</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Navigation par onglets */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-[#E5DFD0] w-fit shadow-xs">
        <button
          onClick={() => setActiveTab("SHARED")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === "SHARED"
              ? "bg-[#143628] text-white shadow-xs"
              : "text-[#5C7469] hover:text-[#143628]"
          }`}
        >
          <FolderOpen className="w-4 h-4" />
          <span>Supports partagés ({sharedDocs.length})</span>
        </button>

        <button
          onClick={() => {
            setUploadOpen(false);
            setActiveTab("RECEIVED");
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
            activeTab === "RECEIVED"
              ? "bg-[#143628] text-white shadow-xs"
              : "text-[#5C7469] hover:text-[#143628]"
          }`}
        >
          <Inbox className="w-4 h-4" />
          <span>Fichiers envoyés par les élèves ({studentDocs.length})</span>
        </button>
      </div>

      {/* =====================================================================
          ONGLET 1 : PARTAGE DE DOCUMENTS PROF -> ÉLÈVES
         ===================================================================== */}
      {activeTab === "SHARED" && (
        <div className="space-y-6">
          <AnimatePresence>
            {uploadOpen && (
              <motion.form
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                onSubmit={handleUploadSubmit}
                className="bg-white rounded-3xl border border-[#DFD8C8] p-6 sm:p-8 shadow-sm space-y-6"
              >
                <div className="flex items-center justify-between border-b border-[#EFECE2] pb-4">
                  <h2 className="text-lg font-bold text-[#143628]">
                    Nouveau document pédagogique
                  </h2>
                  <span className="text-xs text-[#5C7469]">
                    Formats acceptés : PDF, Word, Images, Présentations
                  </span>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Zone fichier + métadonnées */}
                  <div className="lg:col-span-7 space-y-4">
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                        onChange={handleFilePick}
                        className="hidden"
                      />
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="p-6 rounded-2xl border-2 border-dashed border-[#C6D4CD] bg-[#FAF9F5] hover:bg-[#F1ECE0] transition text-center cursor-pointer space-y-2"
                      >
                        <div className="w-11 h-11 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto">
                          {selectedFile ? (
                            <CheckCircle2 className="w-6 h-6 text-[#2D6A4F]" />
                          ) : (
                            <Upload className="w-6 h-6" />
                          )}
                        </div>
                        {selectedFile ? (
                          <div>
                            <p className="text-sm font-bold text-[#143628]">
                              {selectedFile.name}
                            </p>
                            <p className="text-xs text-[#5C7469]">
                              {formatBytes(selectedFile.size)} — Cliquez pour changer
                            </p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-sm font-bold text-[#143628]">
                              Cliquez pour sélectionner un fichier
                            </p>
                            <p className="text-xs text-[#5C7469]">
                              PDF, Word (.doc, .docx), Images (.png, .jpg), Présentations (.ppt, .pptx)
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                          Titre du document *
                        </label>
                        <input
                          type="text"
                          required
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="ex: Cours Chapitre 4 — Les Ondes"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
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
                          placeholder="ex: Physique-Chimie"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                        Consigne ou description (optionnel)
                      </label>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="ex: À lire et imprimer avant la séance de jeudi..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                      />
                    </div>
                  </div>

                  {/* Ciblage Classes ou Élèves */}
                  <div className="lg:col-span-5 flex flex-col justify-between bg-[#FAF9F5] rounded-2xl border border-[#E5DFD0] p-5 space-y-4">
                    <div className="space-y-3">
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#143628]">
                        Attribution ciblée
                      </label>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetType("CLASSES");
                            setSelectedTargets([]);
                          }}
                          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                            targetType === "CLASSES"
                              ? "bg-[#143628] text-white border-[#143628]"
                              : "bg-white text-[#143628] border-[#DFD8C8]"
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Par classe(s)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTargetType("STUDENTS");
                            setSelectedTargets([]);
                          }}
                          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                            targetType === "STUDENTS"
                              ? "bg-[#143628] text-white border-[#143628]"
                              : "bg-white text-[#143628] border-[#DFD8C8]"
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Par élève(s)</span>
                        </button>
                      </div>

                      <div className="max-h-44 overflow-y-auto p-2.5 rounded-xl bg-white border border-[#DFD8C8] space-y-1.5">
                        {targetType === "CLASSES" ? (
                          classes.length === 0 ? (
                            <p className="text-xs text-[#6B8277] text-center py-3">
                              Aucune classe créée pour le moment.
                            </p>
                          ) : (
                            classes.map((c) => (
                              <label
                                key={c.id}
                                className="flex items-center gap-2.5 text-xs font-medium text-[#143628] cursor-pointer p-1.5 hover:bg-[#FAF9F5] rounded-lg"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedTargets.includes(c.id)}
                                  onChange={() => toggleTarget(c.id)}
                                  className="accent-[#143628]"
                                />
                                <span>{c.name}</span>
                              </label>
                            ))
                          )
                        ) : students.length === 0 ? (
                          <p className="text-xs text-[#6B8277] text-center py-3">
                            Aucun élève inscrit pour le moment.
                          </p>
                        ) : (
                          students.map((st) => (
                            <label
                              key={st.id}
                              className="flex items-center gap-2.5 text-xs font-medium text-[#143628] cursor-pointer p-1.5 hover:bg-[#FAF9F5] rounded-lg"
                            >
                              <input
                                type="checkbox"
                                checked={selectedTargets.includes(st.id)}
                                onChange={() => toggleTarget(st.id)}
                                className="accent-[#143628]"
                              />
                              <span>{st.full_name}</span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={uploading}
                      className="w-full py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                    >
                      {uploading
                        ? "Envoi en cours..."
                        : "Publier le document"}
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Grille des documents partagés */}
          {sharedDocs.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto mb-4">
                <FolderOpen className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-[#143628]">
                Aucun document partagé
              </h2>
              <p className="text-sm text-[#5C7469] max-w-md mx-auto mt-1 mb-6">
                Importez vos cours en PDF, Word, diapositives ou images et attribuez-les directement à vos classes.
              </p>
              <button
                onClick={() => setUploadOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] text-white text-sm font-semibold hover:bg-[#1E4D3B] transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un premier fichier</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {sharedDocs.map((doc) => {
                const badge = getFileBadge(doc.file_type);
                const BadgeIcon = badge.Icon;

                return (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-2xl border border-[#E5DFD0] p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${badge.bg}`}
                        >
                          <BadgeIcon className="w-3.5 h-3.5" />
                          <span>{badge.label}</span>
                        </span>
                        <span className="text-xs font-medium text-[#6B8277]">
                          {doc.subject}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-[#143628] line-clamp-1">
                        {doc.title}
                      </h3>

                      {doc.description && (
                        <p className="text-xs text-[#5C7469] mt-1 line-clamp-2">
                          {doc.description}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#4A6358]">
                        <span className="px-2.5 py-1 rounded-md bg-[#F7F4EB]">
                          {formatBytes(doc.file_size)}
                        </span>
                        <span className="px-2.5 py-1 rounded-md bg-[#F7F4EB]">
                          {doc.target_ids?.length || 0}{" "}
                          {doc.target_type === "CLASSES"
                            ? "classe(s)"
                            : "élève(s)"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#EFECE2] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#6B8277]">
                        {new Date(doc.created_at).toLocaleDateString("fr-FR")}
                      </span>

                      <div className="flex items-center gap-2">
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={doc.file_name}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F2EC] hover:bg-[#D4E9DE] text-[#143628] text-xs font-semibold transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Ouvrir</span>
                        </a>

                        <button
                          onClick={() => handleDeleteDoc(doc.id)}
                          title="Supprimer"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          ONGLET 2 : FICHIERS ENVOYÉS PAR LES ÉLÈVES
         ===================================================================== */}
      {activeTab === "RECEIVED" && (
        <div className="space-y-6">
          {/* Barre de filtres */}
          <div className="bg-white p-4 rounded-2xl border border-[#E5DFD0] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#6B8277] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un élève ou un fichier..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-xs sm:text-sm font-medium text-[#143628]"
            >
              <option value="ALL">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {filteredStudentDocs.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-[#DFD8C8] p-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center mx-auto mb-4">
                <Inbox className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-[#143628]">
                Aucun fichier reçu des élèves
              </h2>
              <p className="text-sm text-[#5C7469] max-w-md mx-auto mt-1">
                Lorsqu&apos;un élève vous transmettra un devoir, un exposé ou un document depuis son espace, il apparaîtra ici prêt à être téléchargé.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E5DFD0] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFECE2] bg-[#FAF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5C7469]">
                      <th className="py-3.5 px-5">Élève</th>
                      <th className="py-3.5 px-5">Classe</th>
                      <th className="py-3.5 px-5">Document</th>
                      <th className="py-3.5 px-5">Format</th>
                      <th className="py-3.5 px-5">Date</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE2] text-sm">
                    {filteredStudentDocs.map((doc) => {
                      const badge = getFileBadge(doc.file_type);
                      const BadgeIcon = badge.Icon;

                      return (
                        <tr
                          key={doc.id}
                          className="hover:bg-[#FAF9F5]/70 transition"
                        >
                          <td className="py-3.5 px-5 font-bold text-[#143628]">
                            {doc.student_name || "Élève"}
                          </td>
                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-1 rounded-md bg-[#F7F4EB] text-xs font-medium text-[#4A6358]">
                              {doc.class_name || "—"}
                            </span>
                          </td>
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-[#143628]">
                              {doc.title}
                            </p>
                            <p className="text-xs text-[#6B8277]">
                              {doc.file_name} • {formatBytes(doc.file_size)}
                            </p>
                          </td>
                          <td className="py-3.5 px-5">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold ${badge.bg}`}
                            >
                              <BadgeIcon className="w-3.5 h-3.5" />
                              <span>{badge.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-xs text-[#6B8277]">
                            {new Date(doc.created_at).toLocaleDateString(
                              "fr-FR",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <a
                              href={doc.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={doc.file_name}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs font-semibold transition"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Télécharger</span>
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
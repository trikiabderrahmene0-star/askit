"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import {
  Send,
  MessageSquare,
  Megaphone,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ImagePlus,
  X,
  Pencil,
  Trash2,
  Check,
} from "lucide-react";

export interface StudentMessageRecord {
  id: string;
  sender_id: string;
  receiver_id: string;
  class_id?: string | null;
  subject?: string | null;
  content: string;
  image_url?: string | null;
  is_read: boolean;
  is_announcement?: boolean;
  created_at: string;
}

interface TeacherOption {
  id: string;
  full_name: string;
}

interface StudentMessagesClientProps {
  currentUserId: string;
  studentClassId: string | null;
  teachers: TeacherOption[];
  initialMessages: StudentMessageRecord[];
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture impossible"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image invalide"));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function StudentMessagesClient({
  currentUserId,
  studentClassId,
  teachers,
  initialMessages,
}: StudentMessagesClientProps) {
  const [messages, setMessages] =
    useState<StudentMessageRecord[]>(initialMessages);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    teachers[0]?.id || ""
  );

  // Formulaire : Objet + Message + Photo
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Édition / suppression de ses propres messages
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Lightbox photo
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(initialMessages.length);

  const teacherMap = useMemo(
    () => new Map(teachers.map((t) => [t.id, t.full_name])),
    [teachers]
  );

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, []);

  // Synchronisation en temps réel toutes les 4 secondes
  useEffect(() => {
    async function pollMessages() {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/messages/poll?markRead=true", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch {
        // Silence
      }
    }

    const interval = setInterval(pollMessages, 4000);
    return () => clearInterval(interval);
  }, []);

  async function handleManualRefresh() {
    setIsSyncing(true);
    try {
      const res = await fetch("/api/messages/poll?markRead=true", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      }
    } finally {
      setIsSyncing(false);
    }
  }

  async function handlePickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Sélectionne uniquement une image (JPG, PNG, WebP...).");
      return;
    }
    try {
      const dataUrl = await compressImageFile(file);
      setAttachedImage(dataUrl);
    } catch {
      setErrorMsg("Impossible de charger cette photo.");
    }
  }

  async function handlePasteImage(e: React.ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          const dataUrl = await compressImageFile(file);
          setAttachedImage(dataUrl);
        }
        break;
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if ((!content.trim() && !attachedImage) || sending) return;

    if (!selectedTeacherId) {
      setErrorMsg("Aucun professeur disponible pour recevoir le message.");
      return;
    }

    setSending(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "STUDENT",
          receiverId: selectedTeacherId,
          classId: studentClassId,
          subject: subject.trim(),
          content: content.trim(),
          imageUrl: attachedImage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible d'envoyer le message.");
      } else {
        setMessages((prev) => [...prev, ...(data.messages || [])]);
        setSubject("");
        setContent("");
        setAttachedImage(null);
        setSuccessMsg("Message envoyé à ton professeur.");
        setTimeout(() => setSuccessMsg(""), 3000);
      }
    } catch {
      setErrorMsg("Erreur réseau pendant l'envoi du message.");
    } finally {
      setSending(false);
    }
  }

  async function handleSaveEdit(messageId: string) {
    setSavingEdit(true);
    try {
      const res = await fetch("/api/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, content: editingContent }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? data.message : m))
        );
        setEditingMsgId(null);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteOwnMessage(messageId: string) {
    const res = await fetch(`/api/messages?id=${messageId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    }
  }

  const activeTeacherName =
    teacherMap.get(selectedTeacherId) ||
    teachers[0]?.full_name ||
    "Mon professeur";

  return (
    <div className="space-y-6 pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Contacter mon prof
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Pose une question sur un cours ou un exercice et joins une photo de ton brouillon si besoin.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E5DFD0] text-xs font-semibold text-[#143628] w-fit">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Fil synchronisé en temps réel</span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNE GAUCHE : FORMULAIRE */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-3xl border border-[#E5DFD0] p-6 shadow-xs space-y-5"
        >
          <div className="border-b border-[#EFECE2] pb-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#143628]">
                Nouveau message
              </h2>
              <p className="text-xs text-[#5C7469]">
                Destinataire : <strong>{activeTeacherName}</strong>
              </p>
            </div>
          </div>

          {teachers.length > 1 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                Professeur destinataire
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-semibold text-[#143628]"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
              Objet
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="ex: Question sur l'exercice 3 de mathématiques"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
              Message
            </label>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={handlePasteImage}
              placeholder="Écris ta question ici (ou colle directement une photo de ton exercice)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F] resize-none"
            />
          </div>

          {/* Joindre une photo */}
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePickImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#E6F2EC] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#2D6A4F]" />
              <span>
                {attachedImage ? "Changer la photo" : "Joindre une photo"}
              </span>
            </button>

            {attachedImage && (
              <div className="relative inline-block ml-3 align-middle">
                <img
                  src={attachedImage}
                  alt="Aperçu"
                  className="h-20 rounded-xl border border-[#DFD8C8] object-cover"
                />
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={sending || (!content.trim() && !attachedImage)}
            className="w-full py-3 px-5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold shadow-md shadow-[#143628]/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-45"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? "Envoi en cours..." : "Envoyer le message"}</span>
          </button>
        </form>

        {/* COLONNE DROITE : FIL DE DISCUSSION */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden flex flex-col h-[620px]">
          <div className="p-4 sm:px-6 bg-[#FAF9F5] border-b border-[#EFECE2] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#143628] text-white flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#143628]">
                  Historique de la discussion
                </h2>
                <p className="text-xs text-[#5C7469]">
                  {messages.length} message{messages.length > 1 ? "s" : ""}{" "}
                  échangé{messages.length > 1 ? "s" : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              title="Actualiser maintenant"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#E6F2EC] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
              />
              <span>Actualiser</span>
            </button>
          </div>

          <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-4 bg-[#FAF9F5]/40">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#143628]">
                  Aucun message pour le moment
                </p>
                <p className="text-xs text-[#6B8277] max-w-xs">
                  Utilise le formulaire à gauche pour envoyer ton premier message à ton professeur. Ses réponses s&apos;afficheront ici automatiquement.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.sender_id === currentUserId;
                const senderLabel = isMine
                  ? "Moi"
                  : teacherMap.get(msg.sender_id) || "Professeur";
                const isEditingThis = editingMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`group flex flex-col ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-[#6B8277] mb-1 px-1">
                      {senderLabel}
                    </span>

                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 shadow-2xs space-y-2 ${
                        isMine
                          ? "bg-[#143628] text-white rounded-br-sm"
                          : "bg-white border border-[#E5DFD0] text-[#143628] rounded-bl-sm"
                      }`}
                    >
                      {msg.is_announcement && (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                          <Megaphone className="w-3 h-3" />
                          <span>Annonce de classe</span>
                        </div>
                      )}

                      {msg.subject && (
                        <p
                          className={`text-xs font-bold ${
                            isMine ? "text-[#A7D7C5]" : "text-[#2D6A4F]"
                          }`}
                        >
                          Objet : {msg.subject}
                        </p>
                      )}

                      {msg.image_url && (
                        <img
                          src={msg.image_url}
                          alt="Photo jointe"
                          onClick={() =>
                            setLightboxImage(msg.image_url || null)
                          }
                          className="max-h-60 rounded-xl object-contain border border-black/10 cursor-zoom-in bg-black/5"
                        />
                      )}

                      {isEditingThis ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-xl bg-white text-[#143628] text-sm border border-[#DFD8C8] focus:outline-none"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="px-2.5 py-1 rounded-lg bg-white/15 text-white text-[11px] cursor-pointer"
                            >
                              Annuler
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => handleSaveEdit(msg.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#A7D7C5] text-[#143628] text-[11px] font-bold cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>OK</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        msg.content && (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        )
                      )}

                      {/* Horodatage uniquement : aucun indicateur "Vu" visible côté élève */}
                      <div
                        className={`flex items-center justify-between gap-3 text-[10px] pt-1 ${
                          isMine ? "text-white/70" : "text-[#6B8277]"
                        }`}
                      >
                        <span>
                          {new Date(msg.created_at).toLocaleString("fr-FR", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>

                        {isMine && !isEditingThis && (
                          <div className="inline-flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingContent(msg.content);
                              }}
                              title="Modifier mon message"
                              className="p-1 rounded hover:bg-white/15 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOwnMessage(msg.id)}
                              title="Supprimer mon message"
                              className="p-1 rounded hover:bg-red-500/30 text-red-200 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>
        </section>
      </div>

      {/* Lightbox photo plein écran */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Photo agrandie"
            className="max-w-full max-h-[88vh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}

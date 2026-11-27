"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import {
  Send,
  MessageSquare,
  CheckCheck,
  Megaphone,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

export interface StudentMessageRecord {
  id: string;
  sender_id: string;
  receiver_id: string;
  class_id?: string | null;
  subject?: string | null;
  content: string;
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

  // Formulaire simple : Objet + Message
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(initialMessages.length);

  const teacherMap = useMemo(
    () => new Map(teachers.map((t) => [t.id, t.full_name])),
    [teachers]
  );

  // Défilement automatique uniquement lorsqu'un nouveau message arrive ou est envoyé
  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  // Défilement initial en bas du fil à l'ouverture
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, []);

  // Synchronisation en temps réel toutes les 4 secondes (si onglet visible)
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
        // Silence en cas de micro-coupure réseau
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || sending) return;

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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible d'envoyer le message.");
      } else {
        setMessages((prev) => [...prev, ...(data.messages || [])]);
        setSubject("");
        setContent("");
        setSuccessMsg("Message envoyé à ton professeur.");
        setTimeout(() => setSuccessMsg(""), 3000);
      }
    } catch {
      setErrorMsg("Erreur réseau pendant l'envoi du message.");
    } finally {
      setSending(false);
    }
  }

  const activeTeacherName =
    teacherMap.get(selectedTeacherId) || teachers[0]?.full_name || "Mon professeur";

  return (
    <div className="space-y-6 pb-12">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Contacter mon prof
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Pose une question sur un cours, un exercice ou un examen et suis les réponses en direct.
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

      {/* =====================================================================
          MISE EN PAGE INTÉGRÉE : FORMULAIRE (GAUCHE) + FIL DE DISCUSSION (DROITE)
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNE GAUCHE : FORMULAIRE SIMPLE (OBJET + MESSAGE) */}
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

          {/* Sélecteur affiché uniquement s'il y a plusieurs professeurs */}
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

          {/* Champ Objet */}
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

          {/* Champ Message */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
              Message *
            </label>
            <textarea
              rows={6}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Écris ta question ou ton message ici..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={sending || !content.trim()}
            className="w-full py-3 px-5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold shadow-md shadow-[#143628]/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-45"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? "Envoi en cours..." : "Envoyer le message"}</span>
          </button>
        </form>

        {/* COLONNE DROITE : FIL DE DISCUSSION INTÉGRÉ */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden flex flex-col h-[600px]">
          {/* En-tête du fil */}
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

          {/* Zone défilante des messages */}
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

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-[#6B8277] mb-1 px-1">
                      {senderLabel}
                    </span>

                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 shadow-2xs space-y-1.5 ${
                        isMine
                          ? "bg-[#143628] text-white rounded-br-sm"
                          : "bg-white border border-[#E5DFD0] text-[#143628] rounded-bl-sm"
                      }`}
                    >
                      {msg.is_announcement && (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold mb-1">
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

                      <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>

                      <div
                        className={`flex items-center justify-end gap-1.5 text-[10px] pt-1 ${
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
                        {isMine && (
                          <CheckCheck
                            className={`w-3.5 h-3.5 ${
                              msg.is_read ? "text-[#A7D7C5]" : "text-white/50"
                            }`}
                          />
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
    </div>
  );
}
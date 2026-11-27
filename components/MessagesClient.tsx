"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Plus,
  Search,
  Send,
  Users,
  UserCheck,
  X,
  CheckCheck,
  Megaphone,
  Filter,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

export interface MessageRecord {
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

interface MessagesClientProps {
  currentUserId: string;
  initialMessages: MessageRecord[];
  classes: { id: string; name: string; level?: string }[];
  students: { id: string; full_name: string; class_id: string | null }[];
}

function formatMessageTime(isoDate: string) {
  const d = new Date(isoDate);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (isToday) {
    return d.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function MessagesClient({
  currentUserId,
  initialMessages,
  classes,
  students,
}: MessagesClientProps) {
  const [messages, setMessages] = useState<MessageRecord[]>(initialMessages);

  // Filtres boîte de réception
  const [readFilter, setReadFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [studentSearch, setStudentSearch] = useState("");

  // Conversation sélectionnée (ID de l'élève)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );

  // Réponse directe dans le fil
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Modale Nouveau Message
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTargetType, setComposeTargetType] = useState<
    "STUDENT" | "CLASS"
  >("STUDENT");
  const [composeStudentId, setComposeStudentId] = useState<string>(
    students[0]?.id || ""
  );
  const [composeClassId, setComposeClassId] = useState<string>(
    classes[0]?.id || ""
  );
  const [composeSubject, setComposeSubject] = useState("");
  const [composeContent, setComposeContent] = useState("");
  const [sendingCompose, setSendingCompose] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [bannerSuccess, setBannerSuccess] = useState("");

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const classMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.name])),
    [classes]
  );
  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  // Construction des fils de discussion par élève
  const threads = useMemo(() => {
    const grouped = new Map<string, MessageRecord[]>();

    for (const msg of messages) {
      const counterpartId =
        msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;

      // On ne garde que les échanges avec des élèves connus
      if (!studentMap.has(counterpartId)) continue;

      const list = grouped.get(counterpartId) || [];
      list.push(msg);
      grouped.set(counterpartId, list);
    }

    const result = Array.from(grouped.entries()).map(([studentId, msgs]) => {
      const sorted = [...msgs].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      const lastMessage = sorted[sorted.length - 1];
      const unreadCount = sorted.filter(
        (m) => m.receiver_id === currentUserId && !m.is_read
      ).length;
      const student = studentMap.get(studentId)!;

      return {
        student,
        messages: sorted,
        lastMessage,
        unreadCount,
      };
    });

    // Tri du plus récent au plus ancien
    return result.sort(
      (a, b) =>
        new Date(b.lastMessage.created_at).getTime() -
        new Date(a.lastMessage.created_at).getTime()
    );
  }, [messages, currentUserId, studentMap]);

  const totalUnreadCount = useMemo(
    () => threads.reduce((acc, t) => acc + t.unreadCount, 0),
    [threads]
  );

  // Application des 3 filtres : Non lus, Par classe, Par élève
  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      if (readFilter === "UNREAD" && t.unreadCount === 0) return false;
      if (classFilter !== "ALL" && t.student.class_id !== classFilter) {
        return false;
      }
      const q = studentSearch.toLowerCase().trim();
      if (q) {
        const matchName = t.student.full_name.toLowerCase().includes(q);
        const matchContent = t.messages.some((m) =>
          m.content.toLowerCase().includes(q)
        );
        if (!matchName && !matchContent) return false;
      }
      return true;
    });
  }, [threads, readFilter, classFilter, studentSearch]);

  const activeThread = useMemo(
    () =>
      selectedStudentId
        ? threads.find((t) => t.student.id === selectedStudentId) || null
        : null,
    [threads, selectedStudentId]
  );

  // Sélection automatique du premier fil sur grand écran si aucun n'est ouvert
  useEffect(() => {
    if (!selectedStudentId && filteredThreads.length > 0) {
      handleSelectThread(filteredThreads[0].student.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll automatique en bas du fil actif
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length]);

  // Ouverture d'une conversation + marquage automatique comme "lu"
  async function handleSelectThread(studentId: string) {
    setSelectedStudentId(studentId);
    setErrorMsg("");

    const hasUnread = messages.some(
      (m) =>
        m.sender_id === studentId &&
        m.receiver_id === currentUserId &&
        !m.is_read
    );

    if (hasUnread) {
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_id === studentId && m.receiver_id === currentUserId
            ? { ...m, is_read: true }
            : m
        )
      );

      await fetch("/api/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderId: studentId }),
      });
    }
  }

  // Envoi d'une réponse directe dans le fil
  async function handleSendDirectReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId || !replyText.trim() || sendingReply) return;

    setSendingReply(true);
    setErrorMsg("");

    try {
      const student = studentMap.get(selectedStudentId);
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "STUDENT",
          receiverId: selectedStudentId,
          classId: student?.class_id || null,
          content: replyText,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'envoi de la réponse.");
      } else {
        setMessages((prev) => [...prev, ...(data.messages || [])]);
        setReplyText("");
      }
    } catch {
      setErrorMsg("Erreur réseau pendant l'envoi du message.");
    } finally {
      setSendingReply(false);
    }
  }

  // Envoi depuis la modale "Nouveau message" (Élève ou Annonce Classe)
  async function handleComposeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!composeContent.trim() || sendingCompose) return;

    setSendingCompose(true);
    setErrorMsg("");
    setBannerSuccess("");

    try {
      const targetStudent = studentMap.get(composeStudentId);
      const payload =
        composeTargetType === "CLASS"
          ? {
              targetType: "CLASS",
              classId: composeClassId,
              subject: composeSubject,
              content: composeContent,
            }
          : {
              targetType: "STUDENT",
              receiverId: composeStudentId,
              classId: targetStudent?.class_id || null,
              subject: composeSubject,
              content: composeContent,
            };

      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible d'envoyer le message.");
      } else {
        setMessages((prev) => [...prev, ...(data.messages || [])]);
        setComposeSubject("");
        setComposeContent("");
        setComposeOpen(false);

        if (composeTargetType === "STUDENT" && composeStudentId) {
          setSelectedStudentId(composeStudentId);
          setBannerSuccess("Message envoyé à l'élève.");
        } else {
          const clsName = classMap.get(composeClassId) || "la classe";
          setBannerSuccess(
            `Annonce diffusée à ${data.recipientsCount} élève(s) de ${clsName}.`
          );
        }
      }
    } catch {
      setErrorMsg("Erreur réseau lors de l'envoi.");
    } finally {
      setSendingCompose(false);
    }
  }

  const composeClassStudentsCount = useMemo(
    () => students.filter((s) => s.class_id === composeClassId).length,
    [students, composeClassId]
  );

  return (
    <div className="space-y-6 pb-10">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Messagerie
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Échangez individuellement avec vos élèves ou diffusez une annonce à toute une classe.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg("");
            setBannerSuccess("");
            if (!composeStudentId && students[0]) {
              setComposeStudentId(students[0].id);
            }
            if (!composeClassId && classes[0]) {
              setComposeClassId(classes[0].id);
            }
            setComposeOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-semibold shadow-lg shadow-[#143628]/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau message</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
            <span>{bannerSuccess}</span>
          </div>
          <button
            onClick={() => setBannerSuccess("")}
            className="text-xs underline cursor-pointer"
          >
            Fermer
          </button>
        </div>
      )}

      {/* =====================================================================
          INTERFACE SCINDÉE : BOÎTE DE RÉCEPTION (GAUCHE) + FIL ACTIF (DROITE)
         ===================================================================== */}
      <div className="bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
        {/* COLONNE GAUCHE : BOÎTE DE RÉCEPTION CENTRALISÉE & FILTRES */}
        <div className="lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-[#EFECE2] flex flex-col">
          <div className="p-4 bg-[#FAF9F5] border-b border-[#EFECE2] space-y-3">
            {/* Onglets Tous / Non lus */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex bg-white p-1 rounded-xl border border-[#DFD8C8] w-full">
                <button
                  type="button"
                  onClick={() => setReadFilter("ALL")}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    readFilter === "ALL"
                      ? "bg-[#143628] text-white"
                      : "text-[#5C7469] hover:text-[#143628]"
                  }`}
                >
                  Tous ({threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReadFilter("UNREAD")}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    readFilter === "UNREAD"
                      ? "bg-[#143628] text-white"
                      : "text-[#5C7469] hover:text-[#143628]"
                  }`}
                >
                  <span>Non lus</span>
                  {totalUnreadCount > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        readFilter === "UNREAD"
                          ? "bg-white text-[#143628]"
                          : "bg-emerald-600 text-white"
                      }`}
                    >
                      {totalUnreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Filtre par classe */}
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-[#6B8277] absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628]"
              >
                <option value="ALL">Toutes les classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Recherche par élève */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B8277] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Filtrer par élève..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#DFD8C8] text-xs text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
              />
            </div>
          </div>

          {/* Liste des fils de discussion */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#EFECE2] max-h-[520px]">
            {filteredThreads.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-[#9AA8A1] mx-auto" />
                <p className="text-xs font-bold text-[#143628]">
                  Aucune conversation trouvée
                </p>
                <p className="text-[11px] text-[#6B8277]">
                  Modifiez vos filtres ou cliquez sur « Nouveau message » pour démarrer un échange.
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = selectedStudentId === thread.student.id;
                const isMine = thread.lastMessage.sender_id === currentUserId;
                const classNameLabel = thread.student.class_id
                  ? classMap.get(thread.student.class_id) || "—"
                  : "Sans classe";

                return (
                  <button
                    key={thread.student.id}
                    type="button"
                    onClick={() => handleSelectThread(thread.student.id)}
                    className={`w-full p-4 text-left transition flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-[#E6F2EC]/80"
                        : "hover:bg-[#FAF9F5]"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                        isSelected
                          ? "bg-[#143628] text-white"
                          : "bg-[#F7F4EB] text-[#143628] border border-[#DFD8C8]"
                      }`}
                    >
                      {getInitials(thread.student.full_name)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#143628] truncate">
                          {thread.student.full_name}
                        </p>
                        <span className="text-[11px] text-[#6B8277] shrink-0">
                          {formatMessageTime(thread.lastMessage.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F7F4EB] text-[#5C7469]">
                          {classNameLabel}
                        </span>
                        {thread.lastMessage.is_announcement && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Annonce
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <p
                          className={`text-xs truncate ${
                            thread.unreadCount > 0
                              ? "font-bold text-[#143628]"
                              : "text-[#5C7469]"
                          }`}
                        >
                          {isMine ? "Vous : " : ""}
                          {thread.lastMessage.content}
                        </p>

                        {thread.unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#2D6A4F] text-white text-[10px] font-bold shrink-0">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* COLONNE DROITE : FIL DE CONVERSATION & RÉPONSE DIRECTE */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-[#FAF9F5]/40">
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#E6F2EC] text-[#143628] flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-[#143628]">
                Sélectionnez une conversation
              </h2>
              <p className="text-xs text-[#5C7469] max-w-sm">
                Choisissez un élève dans votre boîte de réception à gauche pour lire son message et lui répondre directement, ou envoyez une nouvelle annonce.
              </p>
              <button
                type="button"
                onClick={() => setComposeOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#143628] text-white text-xs font-semibold cursor-pointer mt-2"
              >
                <Plus className="w-4 h-4" />
                <span>Écrire un nouveau message</span>
              </button>
            </div>
          ) : (
            <>
              {/* En-tête du fil actif */}
              <div className="p-4 sm:px-6 bg-white border-b border-[#EFECE2] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#143628] text-white flex items-center justify-center text-xs font-bold">
                    {getInitials(activeThread.student.full_name)}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#143628]">
                      {activeThread.student.full_name}
                    </h2>
                    <p className="text-xs text-[#5C7469]">
                      Classe :{" "}
                      <strong>
                        {activeThread.student.class_id
                          ? classMap.get(activeThread.student.class_id) || "—"
                          : "Sans classe"}
                      </strong>{" "}
                      • {activeThread.messages.length} message(s)
                    </p>
                  </div>
                </div>
              </div>

              {/* Zone des messages du fil */}
              <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-4 max-h-[430px]">
                {activeThread.messages.map((msg) => {
                  const isMine = msg.sender_id === currentUserId;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[82%] sm:max-w-[72%] rounded-2xl p-4 shadow-2xs space-y-1.5 ${
                          isMine
                            ? "bg-[#143628] text-white rounded-br-sm"
                            : "bg-white border border-[#E5DFD0] text-[#143628] rounded-bl-sm"
                        }`}
                      >
                        {msg.is_announcement && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[10px] font-bold mb-1">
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
                })}
                <div ref={threadEndRef} />
              </div>

              {/* Zone de réponse directe dans le fil */}
              <form
                onSubmit={handleSendDirectReply}
                className="p-4 bg-white border-t border-[#EFECE2] flex items-end gap-3"
              >
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendDirectReply(e);
                    }
                  }}
                  placeholder={`Répondre directement à ${activeThread.student.full_name}... (Entrée pour envoyer)`}
                  className="flex-1 px-4 py-2.5 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F] resize-none"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold transition cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{sendingReply ? "..." : "Envoyer"}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* =====================================================================
          MODALE "NOUVEAU MESSAGE" (ÉLÈVE PRÉCIS OU ANNONCE À UNE CLASSE)
         ===================================================================== */}
      <AnimatePresence>
        {composeOpen && (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.form
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onSubmit={handleComposeSubmit}
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-xl w-full shadow-2xl overflow-hidden"
            >
              <div className="p-5 sm:p-6 border-b border-[#EFECE2] flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#143628]">
                    Nouveau message
                  </h3>
                  <p className="text-xs text-[#5C7469]">
                    Contactez un élève individuellement ou diffusez une annonce à toute une classe.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="p-2 rounded-xl text-[#6B8277] hover:bg-[#F7F4EB] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Sélecteur Élève précis / Annonce classe */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Type d&apos;envoi
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setComposeTargetType("STUDENT")}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        composeTargetType === "STUDENT"
                          ? "bg-[#143628] text-white border-[#143628]"
                          : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                      }`}
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Élève précis</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setComposeTargetType("CLASS")}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        composeTargetType === "CLASS"
                          ? "bg-[#143628] text-white border-[#143628]"
                          : "bg-[#FAF9F5] text-[#143628] border-[#DFD8C8]"
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>Annonce à une classe</span>
                    </button>
                  </div>
                </div>

                {/* Destinataire */}
                {composeTargetType === "STUDENT" ? (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                      Élève destinataire *
                    </label>
                    <select
                      required
                      value={composeStudentId}
                      onChange={(e) => setComposeStudentId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-semibold text-[#143628]"
                    >
                      <option value="">-- Sélectionnez un élève --</option>
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.full_name}{" "}
                          {st.class_id
                            ? `(${classMap.get(st.class_id) || ""})`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                      Classe destinataire *
                    </label>
                    <select
                      required
                      value={composeClassId}
                      onChange={(e) => setComposeClassId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm font-semibold text-[#143628]"
                    >
                      <option value="">-- Sélectionnez une classe --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.level})
                        </option>
                      ))}
                    </select>
                    {composeClassId && (
                      <p className="text-[11px] text-[#2D6A4F] font-semibold mt-1.5">
                        L&apos;annonce sera remise individuellement aux{" "}
                        {composeClassStudentsCount} élève(s) de cette classe.
                      </p>
                    )}
                  </div>
                )}

                {/* Objet optionnel */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Objet (optionnel)
                  </label>
                  <input
                    type="text"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder={
                      composeTargetType === "CLASS"
                        ? "ex: Préparation du devoir sur table de vendredi"
                        : "ex: Suivi de ton dernier entraînement"
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm"
                  />
                </div>

                {/* Message */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Message *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={composeContent}
                    onChange={(e) => setComposeContent(e.target.value)}
                    placeholder="Rédigez votre message ou votre annonce ici..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                  />
                </div>
              </div>

              <div className="p-5 border-t border-[#EFECE2] bg-[#FAF9F5] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#DFD8C8] text-xs font-semibold text-[#143628] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={sendingCompose}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {sendingCompose
                      ? "Envoi en cours..."
                      : composeTargetType === "CLASS"
                      ? "Diffuser l'annonce"
                      : "Envoyer le message"}
                  </span>
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

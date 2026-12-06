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
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  ImagePlus,
  Sparkles,
  Loader2,
  Check,
} from "lucide-react";

export interface MessageRecord {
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

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture du fichier impossible"));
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

export default function MessagesClient({
  currentUserId,
  initialMessages,
  classes,
  students,
}: MessagesClientProps) {
  const [messages, setMessages] = useState<MessageRecord[]>(initialMessages);

  // Bouton exclusif prof/admin : voir si l'élève a vu le message (invisible pour l'élève)
  const [showPrivateSeenStatus, setShowPrivateSeenStatus] =
    useState<boolean>(true);

  // Filtres boîte de réception
  const [readFilter, setReadFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [studentSearch, setStudentSearch] = useState("");

  // Conversation sélectionnée (ID de l'élève)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );

  // Réponse directe dans le fil + Photo + Correction IA
  const [replyText, setReplyText] = useState("");
  const [replyImage, setReplyImage] = useState<string | null>(null);
  const [sendingReply, setSendingReply] = useState(false);
  const [correctingReply, setCorrectingReply] = useState(false);
  const replyFileRef = useRef<HTMLInputElement | null>(null);

  // Édition inline d'un message existant
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgContent, setEditingMsgContent] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [correctingEdit, setCorrectingEdit] = useState(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);

  // Aperçu photo plein écran
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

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
  const [composeImage, setComposeImage] = useState<string | null>(null);
  const [sendingCompose, setSendingCompose] = useState(false);
  const [correctingCompose, setCorrectingCompose] = useState(false);
  const composeFileRef = useRef<HTMLInputElement | null>(null);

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

  // Synchronisation périodique pour voir en direct quand l'élève lit le message
  useEffect(() => {
    async function pollMessages() {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/messages/poll", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch {
        // Ignorer micro-coupure
      }
    }
    const interval = setInterval(pollMessages, 5000);
    return () => clearInterval(interval);
  }, []);

  // Construction des fils de discussion par élève
  const threads = useMemo(() => {
    const grouped = new Map<string, MessageRecord[]>();

    for (const msg of messages) {
      const counterpartId =
        msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;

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

  useEffect(() => {
    if (!selectedStudentId && filteredThreads.length > 0) {
      handleSelectThread(filteredThreads[0].student.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length]);

  async function handleSelectThread(studentId: string) {
    setSelectedStudentId(studentId);
    setEditingMsgId(null);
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

  // Gestion des photos
  async function handlePickImage(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "REPLY" | "COMPOSE"
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Veuillez sélectionner une image (JPG, PNG, WebP...).");
      return;
    }
    try {
      const dataUrl = await compressImageFile(file);
      if (target === "REPLY") setReplyImage(dataUrl);
      else setComposeImage(dataUrl);
    } catch {
      setErrorMsg("Impossible de charger cette photo.");
    }
  }

  async function handlePasteImage(
    e: React.ClipboardEvent,
    target: "REPLY" | "COMPOSE"
  ) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          const dataUrl = await compressImageFile(file);
          if (target === "REPLY") setReplyImage(dataUrl);
          else setComposeImage(dataUrl);
        }
        break;
      }
    }
  }

  // Correction IA du message du prof
  async function handleCorrectWithAI(target: "REPLY" | "COMPOSE" | "EDIT") {
    const textToFix =
      target === "REPLY"
        ? replyText
        : target === "COMPOSE"
        ? composeContent
        : editingMsgContent;
    const subjToFix = target === "COMPOSE" ? composeSubject : "";

    if (!textToFix.trim() && !subjToFix.trim()) {
      setErrorMsg("Écrivez d'abord un message à corriger.");
      return;
    }

    setErrorMsg("");
    if (target === "REPLY") setCorrectingReply(true);
    else if (target === "COMPOSE") setCorrectingCompose(true);
    else setCorrectingEdit(true);

    try {
      const res = await fetch("/api/ai/correct-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToFix, subject: subjToFix }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la correction IA.");
      } else {
        if (target === "REPLY" && data.correctedText) {
          setReplyText(data.correctedText);
        } else if (target === "COMPOSE") {
          if (data.correctedText) setComposeContent(data.correctedText);
          if (data.correctedSubject) setComposeSubject(data.correctedSubject);
        } else if (target === "EDIT" && data.correctedText) {
          setEditingMsgContent(data.correctedText);
        }
      }
    } catch {
      setErrorMsg("Erreur réseau pendant la correction IA.");
    } finally {
      if (target === "REPLY") setCorrectingReply(false);
      else if (target === "COMPOSE") setCorrectingCompose(false);
      else setCorrectingEdit(false);
    }
  }

  // Envoi d'une réponse directe dans le fil
  async function handleSendDirectReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentId || (!replyText.trim() && !replyImage) || sendingReply)
      return;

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
          imageUrl: replyImage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de l'envoi de la réponse.");
      } else {
        setMessages((prev) => [...prev, ...(data.messages || [])]);
        setReplyText("");
        setReplyImage(null);
      }
    } catch {
      setErrorMsg("Erreur réseau pendant l'envoi du message.");
    } finally {
      setSendingReply(false);
    }
  }

  // Modifier un message déjà envoyé
  function startEditingMessage(msg: MessageRecord) {
    setEditingMsgId(msg.id);
    setEditingMsgContent(msg.content);
    setErrorMsg("");
  }

  async function handleSaveEditedMessage(messageId: string) {
    setSavingEdit(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageId,
          content: editingMsgContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible de modifier le message.");
      } else if (data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? data.message : m))
        );
        setEditingMsgId(null);
        setEditingMsgContent("");
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la modification.");
    } finally {
      setSavingEdit(false);
    }
  }

  // Supprimer un message définitivement sans laisser de trace
  async function handleDeleteMessage(messageId: string) {
    setDeletingMsgId(messageId);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/messages?id=${messageId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        setErrorMsg(data.error || "Impossible de supprimer le message.");
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
        if (editingMsgId === messageId) {
          setEditingMsgId(null);
        }
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la suppression.");
    } finally {
      setDeletingMsgId(null);
    }
  }

  // Envoi depuis la modale "Nouveau message"
  async function handleComposeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if ((!composeContent.trim() && !composeImage) || sendingCompose) return;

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
              imageUrl: composeImage,
            }
          : {
              targetType: "STUDENT",
              receiverId: composeStudentId,
              classId: targetStudent?.class_id || null,
              subject: composeSubject,
              content: composeContent,
              imageUrl: composeImage,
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
        setComposeImage(null);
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#143628]">
            Messagerie
          </h1>
          <p className="text-sm text-[#5C7469] mt-1">
            Modifiez ou supprimez vos messages sans trace, joignez des photos et suivez les lectures en privé.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Bouton exclusif administrateur/professeur : accusé de lecture privé */}
          <button
            type="button"
            onClick={() => setShowPrivateSeenStatus((prev) => !prev)}
            title="Seul vous voyez si l'élève a vu vos messages. L'élève ne voit jamais aucun accusé de lecture."
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
              showPrivateSeenStatus
                ? "bg-[#E6F2EC] border-[#B9D8C8] text-[#143628]"
                : "bg-white border-[#DFD8C8] text-[#5C7469]"
            }`}
          >
            {showPrivateSeenStatus ? (
              <Eye className="w-4 h-4 text-[#2D6A4F]" />
            ) : (
              <EyeOff className="w-4 h-4 text-[#6B8277]" />
            )}
            <span>
              Vu élève (privé) : {showPrivateSeenStatus ? "Activé" : "Masqué"}
            </span>
          </button>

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
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-xs sm:text-sm font-semibold shadow-lg shadow-[#143628]/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau message</span>
          </button>
        </div>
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
      <div className="bg-white rounded-3xl border border-[#E5DFD0] shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* COLONNE GAUCHE */}
        <div className="lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-[#EFECE2] flex flex-col">
          <div className="p-4 bg-[#FAF9F5] border-b border-[#EFECE2] space-y-3">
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

          <div className="flex-1 overflow-y-auto divide-y divide-[#EFECE2] max-h-[540px]">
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
                      isSelected ? "bg-[#E6F2EC]/80" : "hover:bg-[#FAF9F5]"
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
                          {thread.lastMessage.content ||
                            (thread.lastMessage.image_url ? "📷 Photo" : "")}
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

        {/* COLONNE DROITE : FIL DE CONVERSATION */}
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
                Choisissez un élève dans votre boîte de réception à gauche pour lire son message, lui répondre ou joindre une photo.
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
              <div className="p-4 sm:px-6 bg-white border-b border-[#EFECE2] flex flex-wrap items-center justify-between gap-3">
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
                      — {activeThread.messages.length} message(s)
                    </p>
                  </div>
                </div>

                {showPrivateSeenStatus && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF9F5] border border-[#DFD8C8] text-[11px] font-semibold text-[#5C7469]">
                    <Eye className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    <span>Accusé de lecture visible uniquement par vous</span>
                  </span>
                )}
              </div>

              {/* Zone des messages du fil */}
              <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-4 max-h-[440px]">
                {activeThread.messages.map((msg) => {
                  const isMine = msg.sender_id === currentUserId;
                  const isEditingThis = editingMsgId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[74%] rounded-2xl p-4 shadow-2xs space-y-2 ${
                          isMine
                            ? "bg-[#143628] text-white rounded-br-sm"
                            : "bg-white border border-[#E5DFD0] text-[#143628] rounded-bl-sm"
                        }`}
                      >
                        {msg.is_announcement && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[10px] font-bold">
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

                        {/* Photo jointe */}
                        {msg.image_url && (
                          <div className="pt-0.5">
                            <img
                              src={msg.image_url}
                              alt="Pièce jointe"
                              onClick={() =>
                                setLightboxImage(msg.image_url || null)
                              }
                              className="max-h-64 rounded-xl object-contain border border-black/10 cursor-zoom-in bg-black/5"
                            />
                          </div>
                        )}

                        {/* Contenu texte ou mode édition */}
                        {isEditingThis ? (
                          <div className="space-y-2 pt-1">
                            <textarea
                              rows={3}
                              value={editingMsgContent}
                              onChange={(e) =>
                                setEditingMsgContent(e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl bg-white text-[#143628] text-sm border border-[#DFD8C8] focus:outline-none"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                disabled={correctingEdit}
                                onClick={() => handleCorrectWithAI("EDIT")}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#143628] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                {correctingEdit ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3 h-3 text-[#2D6A4F]" />
                                )}
                                <span>Corriger IA</span>
                              </button>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingMsgId(null)}
                                  className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Annuler
                                </button>
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() =>
                                    handleSaveEditedMessage(msg.id)
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#A7D7C5] text-[#143628] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>
                                    {savingEdit ? "..." : "Enregistrer"}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          msg.content && (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>
                          )
                        )}

                        {/* Pied de bulle : Date + Accusé de lecture privé + Actions Modifier/Supprimer */}
                        <div
                          className={`flex flex-wrap items-center justify-between gap-3 text-[10px] pt-1 ${
                            isMine ? "text-white/75" : "text-[#6B8277]"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span>
                              {new Date(msg.created_at).toLocaleString(
                                "fr-FR",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}
                            </span>

                            {/* Visible UNIQUEMENT par le prof/admin quand activé */}
                            {isMine && showPrivateSeenStatus && (
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
                                  msg.is_read
                                    ? "bg-[#A7D7C5]/20 text-[#A7D7C5]"
                                    : "bg-white/10 text-white/60"
                                }`}
                              >
                                <CheckCheck className="w-3 h-3" />
                                <span>
                                  {msg.is_read ? "Vu par l'élève" : "Non vu"}
                                </span>
                              </span>
                            )}
                          </div>

                          {/* Boutons Modifier & Supprimer sans trace */}
                          {!isEditingThis && (
                            <div className="inline-flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition">
                              {isMine && (
                                <button
                                  type="button"
                                  onClick={() => startEditingMessage(msg)}
                                  title="Modifier ce message"
                                  className="p-1 rounded hover:bg-white/15 transition cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={deletingMsgId === msg.id}
                                onClick={() => handleDeleteMessage(msg.id)}
                                title="Supprimer définitivement (sans trace)"
                                className={`p-1 rounded transition cursor-pointer ${
                                  isMine
                                    ? "hover:bg-red-500/30 text-red-200"
                                    : "hover:bg-red-50 text-red-600"
                                }`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={threadEndRef} />
              </div>

              {/* Zone de réponse directe avec Photo + Bouton Corriger IA */}
              <form
                onSubmit={handleSendDirectReply}
                className="p-4 bg-white border-t border-[#EFECE2] space-y-2.5"
              >
                {replyImage && (
                  <div className="relative inline-block">
                    <img
                      src={replyImage}
                      alt="Aperçu photo"
                      className="h-20 rounded-xl border border-[#DFD8C8] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setReplyImage(null)}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={replyFileRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handlePickImage(e, "REPLY")}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => replyFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#E6F2EC] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      <span>Joindre une photo</span>
                    </button>

                    <button
                      type="button"
                      disabled={correctingReply || !replyText.trim()}
                      onClick={() => handleCorrectWithAI("REPLY")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E6F2EC] hover:bg-[#D4E9DE] border border-[#B9D8C8] text-xs font-bold text-[#143628] transition cursor-pointer disabled:opacity-45"
                    >
                      {correctingReply ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      )}
                      <span>
                        {correctingReply
                          ? "Correction..."
                          : "Corriger mon message (IA)"}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="flex items-end gap-3">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onPaste={(e) => handlePasteImage(e, "REPLY")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendDirectReply(e);
                      }
                    }}
                    placeholder={`Répondre à ${activeThread.student.full_name}... (Entrée pour envoyer, ou collez une photo)`}
                    className="flex-1 px-4 py-2.5 rounded-2xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F] resize-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      sendingReply || (!replyText.trim() && !replyImage)
                    }
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#143628] hover:bg-[#1E4D3B] text-white text-sm font-bold transition cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sendingReply ? "..." : "Envoyer"}</span>
                  </button>
                </div>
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
              className="bg-white rounded-3xl border border-[#DFD8C8] max-w-xl w-full shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            >
              <div className="p-5 sm:p-6 border-b border-[#EFECE2] flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#143628]">
                    Nouveau message
                  </h3>
                  <p className="text-xs text-[#5C7469]">
                    Contactez un élève ou diffusez une annonce avec photo et correction IA.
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

              <div className="p-6 space-y-4 overflow-y-auto">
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

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#143628]">
                      Message
                    </label>
                    <button
                      type="button"
                      disabled={
                        correctingCompose ||
                        (!composeContent.trim() && !composeSubject.trim())
                      }
                      onClick={() => handleCorrectWithAI("COMPOSE")}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#E6F2EC] hover:bg-[#D4E9DE] border border-[#B9D8C8] text-xs font-bold text-[#143628] transition cursor-pointer disabled:opacity-45"
                    >
                      {correctingCompose ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      )}
                      <span>
                        {correctingCompose
                          ? "Correction en cours..."
                          : "Corriger mon message (IA)"}
                      </span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={composeContent}
                    onChange={(e) => setComposeContent(e.target.value)}
                    onPaste={(e) => handlePasteImage(e, "COMPOSE")}
                    placeholder="Rédigez votre message ici (ou collez directement une image)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
                  />
                </div>

                {/* Joindre une photo */}
                <div className="space-y-2">
                  <input
                    ref={composeFileRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePickImage(e, "COMPOSE")}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => composeFileRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#E6F2EC] border border-[#DFD8C8] text-xs font-semibold text-[#143628] transition cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#2D6A4F]" />
                    <span>
                      {composeImage
                        ? "Changer la photo jointe"
                        : "Joindre une photo"}
                    </span>
                  </button>

                  {composeImage && (
                    <div className="relative inline-block ml-3 align-middle">
                      <img
                        src={composeImage}
                        alt="Aperçu"
                        className="h-20 rounded-xl border border-[#DFD8C8] object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setComposeImage(null)}
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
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
                  disabled={
                    sendingCompose || (!composeContent.trim() && !composeImage)
                  }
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

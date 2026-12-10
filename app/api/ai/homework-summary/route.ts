import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import {
  MODEL_CATALOG,
  DEFAULT_MODEL_ID,
  type ModelOption,
  type ModelProvider,
} from "@/lib/ai-models";
import type { CoursePoint } from "@/lib/courses";

function getProviderConfig(provider: ModelProvider): {
  apiKey?: string;
  endpoint: string;
  extraHeaders?: Record<string, string>;
} {
  switch (provider) {
    case "groq":
      return {
        apiKey: process.env.GROQ_API_KEY,
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
      };
    case "nvidia":
      return {
        apiKey: process.env.NVIDIA_API_KEY,
        endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
      };
    case "openrouter":
      return {
        apiKey: process.env.OPENROUTER_API_KEY,
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        extraHeaders: {
          "HTTP-Referer": "https://askit.app",
          "X-Title": "Askit",
        },
      };
  }
}

async function callModelText(
  option: ModelOption,
  systemPrompt: string,
  userPrompt: string
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const cfg = getProviderConfig(option.provider);
  if (!cfg.apiKey) {
    return { ok: false, error: `Clé manquante pour ${option.providerLabel}` };
  }

  try {
    const res = await fetch(cfg.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
        ...(cfg.extraHeaders || {}),
      },
      body: JSON.stringify({
        model: option.modelId,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error?.message || `Erreur ${res.status}`,
      };
    }

    const raw = data?.choices?.[0]?.message?.content || "";
    const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (!cleaned) {
      return { ok: false, error: "Réponse vide" };
    }
    return { ok: true, text: cleaned };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json(
        { error: "Accès réservé aux administrateurs." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const subjectFilter = String(body.subjectFilter || "ALL");
    const periodFilter = String(body.periodFilter || "ALL");
    const customNote = String(body.customNote || "").trim();

    let query = supabase
      .from("course_chapters")
      .select("*")
      .order("subject", { ascending: true })
      .order("chapter_number", { ascending: true });

    if (subjectFilter !== "ALL") {
      query = query.eq("subject", subjectFilter);
    }

    const { data: allChapters, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const isRecent = (iso?: string | null) => {
      if (!iso) return false;
      const t = Date.parse(iso);
      return !Number.isNaN(t) && t >= sevenDaysAgoMs;
    };

    const relevantItems: Array<{
      subject: string;
      chapter_number: number;
      title: string;
      description: string;
      chapterCompleted: boolean;
      donePoints: CoursePoint[];
      remainingPoints: CoursePoint[];
    }> = [];

    for (const ch of allChapters || []) {
      const pts: CoursePoint[] = Array.isArray(ch.points) ? ch.points : [];
      const donePts = pts.filter((p) => {
        if (!p.is_completed) return false;
        if (periodFilter === "WEEK") {
          return isRecent(p.completed_at) || isRecent(ch.completed_at);
        }
        return true;
      });
      const remainingPts = pts.filter((p) => !p.is_completed);

      const chapterDoneInPeriod =
        Boolean(ch.is_completed) &&
        (periodFilter !== "WEEK" || isRecent(ch.completed_at));

      if (chapterDoneInPeriod || donePts.length > 0) {
        relevantItems.push({
          subject: ch.subject,
          chapter_number: ch.chapter_number,
          title: ch.title,
          description: ch.description || "",
          chapterCompleted: Boolean(ch.is_completed),
          donePoints: donePts,
          remainingPoints: remainingPts,
        });
      }
    }

    if (relevantItems.length === 0) {
      return NextResponse.json(
        {
          error:
            periodFilter === "WEEK"
              ? "Aucun chapitre ni point de cours n'a été coché comme fait sur les 7 derniers jours."
              : "Aucun chapitre ni point de cours n'est encore coché comme « Fait ». Cochez d'abord ce qui a été fait en classe.",
        },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const selectedId =
      cookieStore.get("askit_gen_model")?.value || DEFAULT_MODEL_ID;

    const availableModels = MODEL_CATALOG.filter((m) =>
      Boolean(getProviderConfig(m.provider).apiKey)
    );

    if (availableModels.length === 0) {
      return NextResponse.json(
        { error: "Aucune clé API configurée dans .env." },
        { status: 500 }
      );
    }

    const primary =
      availableModels.find((m) => m.id === selectedId) || availableModels[0];
    const candidates = [
      primary,
      ...availableModels.filter((m) => m.id !== primary.id),
    ];

    const groupedBySubject: Record<string, typeof relevantItems> = {};
    for (const item of relevantItems) {
      if (!groupedBySubject[item.subject]) {
        groupedBySubject[item.subject] = [];
      }
      groupedBySubject[item.subject].push(item);
    }

    const structuredInput = Object.entries(groupedBySubject)
      .map(([subj, list]) => {
        const lines = list
          .map((c) => {
            const statusLabel = c.chapterCompleted
              ? "Chapitre entièrement terminé"
              : "Chapitre en cours (seuls les points cochés ci-dessous ont été faits)";
            const descLine = c.description
              ? `\n  Résumé du chapitre : ${c.description}`
              : "";
            const doneLines =
              c.donePoints.length > 0
                ? "\n  Points de cours FAITS :\n" +
                  c.donePoints
                    .map(
                      (p) =>
                        `    * [FAIT] ${p.title}${
                          p.details ? ` (${p.details})` : ""
                        }`
                    )
                    .join("\n")
                : "";
            const remLines =
              c.remainingPoints.length > 0
                ? "\n  Points de cours NON ENCORE FAITS (à ne pas inclure dans le devoir) :\n" +
                  c.remainingPoints.map((p) => `    * ${p.title}`).join("\n")
                : "";
            return `- Chapitre ${c.chapter_number} : ${c.title} [${statusLabel}]${descLine}${doneLines}${remLines}`;
          })
          .join("\n\n");
        return `MATIÈRE : ${subj}\n${lines}`;
      })
      .join("\n\n====================\n\n");

    const systemPrompt =
      "Tu es l'assistant pédagogique d'un professeur. Ton rôle est de rédiger un récapitulatif clair, fidèle et structuré UNIQUEMENT à partir des chapitres et points de cours réellement cochés comme FAITS ci-dessous, afin que le professeur puisse préparer ses devoirs de la semaine exactement sur ce qui a été vu en classe. N'inclus JAMAIS les points marqués comme non encore faits. Donne directement le texte du résumé, prêt à être utilisé.";

    const userPrompt = `Voici l'état exact d'avancement des cours en classe :

${structuredInput}

${customNote ? `Précision du professeur : ${customNote}\n` : ""}
Rédige maintenant un texte clair et précis listant exactement ce qui a été fait (par matière, chapitre et points de cours validés) pour que le professeur prépare ses devoirs uniquement sur ces notions acquises.`;

    const errors: string[] = [];
    for (const candidate of candidates) {
      const res = await callModelText(candidate, systemPrompt, userPrompt);
      if (res.ok) {
        return NextResponse.json({
          summary: res.text,
          chaptersCount: relevantItems.length,
        });
      }
      errors.push(`${candidate.label}: ${res.error}`);
    }

    return NextResponse.json(
      { error: `Échec de génération : ${errors.join(" • ")}` },
      { status: 500 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

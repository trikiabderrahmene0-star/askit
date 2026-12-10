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
    // STRICTEMENT RÉSERVÉ AUX ADMINS / PROFESSEURS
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
      .eq("is_completed", true)
      .order("subject", { ascending: true })
      .order("chapter_number", { ascending: true });

    if (subjectFilter !== "ALL") {
      query = query.eq("subject", subjectFilter);
    }

    if (periodFilter === "WEEK") {
      const sevenDaysAgo = new Date(
        Date.now() - 7 * 24 * 60 * 60 * 1000
      ).toISOString();
      query = query.gte("completed_at", sevenDaysAgo);
    }

    const { data: completedChapters, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!completedChapters || completedChapters.length === 0) {
      return NextResponse.json(
        {
          error:
            periodFilter === "WEEK"
              ? "Aucun chapitre n'a été coché comme fait sur les 7 derniers jours. Essayez « Tous les cours faits » ou cochez d'abord les chapitres terminés."
              : "Aucun chapitre n'est encore coché comme « Fait ». Cochez d'abord les cours réalisés dans votre cahier de texte.",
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
        { error: "Aucune clé API IA configurée dans .env." },
        { status: 500 }
      );
    }

    const primary =
      availableModels.find((m) => m.id === selectedId) || availableModels[0];
    const candidates = [
      primary,
      ...availableModels.filter((m) => m.id !== primary.id),
    ];

    const groupedBySubject: Record<string, typeof completedChapters> = {};
    for (const ch of completedChapters) {
      if (!groupedBySubject[ch.subject]) {
        groupedBySubject[ch.subject] = [];
      }
      groupedBySubject[ch.subject].push(ch);
    }

    const structuredInput = Object.entries(groupedBySubject)
      .map(([subj, list]) => {
        const items = list
          .map((c) => {
            const dateStr = c.completed_at
              ? ` (validé le ${new Date(c.completed_at).toLocaleDateString(
                  "fr-FR"
                )})`
              : "";
            const descStr = c.description
              ? `\n  Contenu / notions vues : ${c.description}`
              : "";
            return `- Chapitre ${c.chapter_number} : ${c.title}${dateStr}${descStr}`;
          })
          .join("\n");
        return `MATIÈRE : ${subj}\n${items}`;
      })
      .join("\n\n");

    const systemPrompt =
      "Tu es l'assistant pédagogique d'un professeur. Ton rôle est de rédiger un récapitulatif clair, fidèle et structuré UNIQUEMENT à partir des chapitres et cours réellement cochés comme faits ci-dessous, afin que le professeur puisse préparer ses devoirs de la semaine exactement sur ce qui a été vu en classe. N'invente aucun chapitre qui n'est pas dans la liste. Donne directement le texte du résumé, prêt à être utilisé.";

    const userPrompt = `Voici la liste exacte des chapitres et cours validés comme FAITS en classe :

${structuredInput}

${customNote ? `Précision du professeur : ${customNote}\n` : ""}
Rédige maintenant un texte de synthèse clair et précis présentant exactement ce qui a été fait (par matière et par chapitre/notion) pour aider le professeur à préparer les devoirs de la semaine uniquement sur ces acquis.`;

    const errors: string[] = [];
    for (const candidate of candidates) {
      const res = await callModelText(candidate, systemPrompt, userPrompt);
      if (res.ok) {
        return NextResponse.json({
          summary: res.text,
          chaptersCount: completedChapters.length,
          usedModel: candidate.label,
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

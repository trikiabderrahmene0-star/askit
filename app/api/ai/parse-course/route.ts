import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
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

async function callModel(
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
        temperature: 0.2,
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
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
    }

    const body = await request.json();
    const subject = String(body.subject || "").trim();
    const chapterNumber = Number(body.chapterNumber) || 1;
    const rawText = String(body.rawText || "").trim();

    if (!rawText || rawText.length < 15) {
      return NextResponse.json(
        { error: "Collez le texte complet du chapitre ou du cours avant de lancer l'analyse." },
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

    const systemPrompt = `Tu es un assistant pédagogique chargé de structurer un cours brut en un chapitre et une liste ordonnée de points de cours / séances.
Réponds EXCLUSIVEMENT avec un objet JSON valide (sans markdown autour) respectant exactement ce format :
{
  "chapter_number": 1,
  "title": "Titre global du chapitre",
  "description": "Résumé court du contenu global du chapitre en 1 ou 2 phrases",
  "points": [
    {
      "title": "Titre précis de la partie / notion / séance 1",
      "details": "Notions clés ou sous-points abordés dans cette partie (optionnel, court)"
    }
  ]
}
Règles :
- Extrais fidèlement tous les titres, parties (I, II, A, B...), notions et leçons présents dans le texte collé, dans l'ordre chronologique du cours.
- Si le texte indique un numéro de chapitre explicite (ex: "Chapitre 4"), utilise ce numéro dans "chapter_number", sinon garde ${chapterNumber}.
- Chaque élément de "points" correspond à une étape ou séance de cours que le professeur pourra cocher au fur et à mesure.`;

    const userPrompt = `Matière : ${subject || "Non précisée"}
Numéro de chapitre par défaut : ${chapterNumber}

Texte complet du cours collé par le professeur :
"""
${rawText.slice(0, 18000)}
"""`;

    const errors: string[] = [];
    for (const candidate of candidates) {
      const res = await callModel(candidate, systemPrompt, userPrompt);
      if (!res.ok) {
        errors.push(`${candidate.label}: ${res.error}`);
        continue;
      }

      const start = res.text.indexOf("{");
      const end = res.text.lastIndexOf("}");
      if (start === -1 || end === -1 || end <= start) {
        errors.push(`${candidate.label}: format JSON introuvable`);
        continue;
      }

      try {
        const parsedJson = JSON.parse(res.text.slice(start, end + 1));
        const extractedTitle = String(parsedJson.title || "").trim();
        const rawPoints = Array.isArray(parsedJson.points)
          ? parsedJson.points
          : [];

        if (!extractedTitle) {
          errors.push(`${candidate.label}: titre de chapitre manquant`);
          continue;
        }

        const sanitizedPoints = rawPoints
          .map((p: Record<string, unknown>, index: number) => ({
            id: `pt_${Date.now()}_${index}_${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            title: String(p?.title || "").trim(),
            details: String(p?.details || "").trim(),
            is_completed: false,
            completed_at: null,
          }))
          .filter((p: { title: string }) => p.title.length > 0);

        return NextResponse.json({
          parsed: {
            chapter_number:
              Number(parsedJson.chapter_number) > 0
                ? Number(parsedJson.chapter_number)
                : chapterNumber,
            title: extractedTitle,
            description: String(parsedJson.description || "").trim(),
            points: sanitizedPoints,
          },
        });
      } catch {
        errors.push(`${candidate.label}: JSON invalide`);
      }
    }

    return NextResponse.json(
      { error: `Impossible d'extraire le chapitre : ${errors.join(" • ")}` },
      { status: 500 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur serveur" },
      { status: 500 }
    );
  }
}

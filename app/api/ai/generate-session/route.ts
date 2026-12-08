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

function extractJsonObject(raw: string): string {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const withoutFences = withoutThink
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  const firstBrace = withoutFences.indexOf("{");
  const lastBrace = withoutFences.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return withoutFences.slice(firstBrace, lastBrace + 1);
  }
  return withoutFences;
}

async function callModel(
  option: ModelOption,
  prompt: string,
  extraSystemRules: string,
  isPing = false
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const cfg = getProviderConfig(option.provider);
  if (!cfg.apiKey) {
    return {
      ok: false,
      error: `Clé API manquante pour ${option.providerLabel}.`,
    };
  }

  const systemContent = isPing
    ? "Réponds simplement OK."
    : [
        "Tu es un assistant pédagogique expert. Tu génères UNIQUEMENT un objet JSON valide respectant strictement le schéma demandé, sans aucun texte ni commentaire avant ou après.",
        extraSystemRules
          ? `Consignes permanentes du professeur :\n${extraSystemRules}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");

  const payload: Record<string, unknown> = {
    model: option.modelId,
    messages: [
      { role: "system", content: systemContent },
      { role: "user", content: prompt },
    ],
    temperature: isPing ? 0 : 0.4,
    max_tokens: isPing ? 200 : 4096,
  };

  if (!isPing && option.supportsJsonFormat) {
    payload.response_format = { type: "json_object" };
  }

  try {
    const res = await fetch(cfg.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
        ...(cfg.extraHeaders || {}),
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      const reason = data?.error?.message || JSON.stringify(data);
      return {
        ok: false,
        error: `${option.label} (${res.status}) : ${reason}`,
      };
    }

    const message = data?.choices?.[0]?.message;
    const content = message?.content || (isPing ? message?.reasoning : "") || "";
    if (!content.trim()) {
      return {
        ok: false,
        error: `${option.label} a renvoyé une réponse vide.`,
      };
    }

    return { ok: true, text: content };
  } catch (err) {
    return {
      ok: false,
      error: `${option.label} : ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json(
        { error: "Non autorisé : connectez-vous en tant que professeur." },
        { status: 401 }
      );
    }

    const cookieStore = await cookies();
    const body = await request.json();

    // Mode test rapide depuis la barre latérale
    if (body.pingTest) {
      const target =
        MODEL_CATALOG.find((m) => m.id === body.modelId) || MODEL_CATALOG[0];
      const pingRes = await callModel(target, "Réponds OK", "", true);
      if (!pingRes.ok) {
        return NextResponse.json({ error: pingRes.error }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        model: target.label,
        provider: target.providerLabel,
      });
    }

    const {
      subject,
      language = "Français",
      difficulty = "Intermédiaire",
      exerciseType = "MIXTE",
      questionCount = 5,
      instructions = "",
      sourceContent = "",
      singleRegenerate = false,
      existingQuestions = [],
      modelId: bodyModelId,
      extraInstructions: bodyExtraInstructions,
      autoFallback: bodyAutoFallback,
    } = body;

    const selectedId =
      bodyModelId ||
      cookieStore.get("askit_gen_model")?.value ||
      DEFAULT_MODEL_ID;

    let cookieInstructions = "";
    try {
      cookieInstructions = decodeURIComponent(
        cookieStore.get("askit_gen_instructions")?.value || ""
      );
    } catch {
      cookieInstructions =
        cookieStore.get("askit_gen_instructions")?.value || "";
    }

    const extraInstructions = (
      bodyExtraInstructions ?? cookieInstructions
    ).trim();

    const autoFallback =
      typeof bodyAutoFallback === "boolean"
        ? bodyAutoFallback
        : cookieStore.get("askit_gen_fallback")?.value !== "0";

    const availableModels = MODEL_CATALOG.filter((m) =>
      Boolean(getProviderConfig(m.provider).apiKey)
    );

    if (availableModels.length === 0) {
      return NextResponse.json(
        {
          error:
            "Aucune clé API configurée dans .env (GROQ_API_KEY, NVIDIA_API_KEY ou OPENROUTER_API_KEY).",
        },
        { status: 500 }
      );
    }

    const primaryModel =
      availableModels.find((m) => m.id === selectedId) || availableModels[0];

    const candidates = autoFallback
      ? [
          primaryModel,
          ...availableModels.filter((m) => m.id !== primaryModel.id),
        ]
      : [primaryModel];

    const countToGenerate = singleRegenerate ? 1 : Number(questionCount) || 5;

    const anchoringRule = sourceContent.trim()
      ? `RÈGLE D'ANCRAGE STRICTE : Génère les questions EXCLUSIVEMENT à partir du contenu de cours fourni ci-dessous. N'utilise aucune connaissance extérieure qui ne figure pas dans ce texte.\n\n--- DÉBUT DU COURS ---\n${sourceContent.trim()}\n--- FIN DU COURS ---`
      : `Appuie-toi sur le programme officiel de la matière "${subject}" et les instructions du professeur.`;

    const avoidDuplicatesRule =
      singleRegenerate && existingQuestions.length > 0
        ? `Ne répète aucune des questions suivantes déjà présentes dans l'exercice :\n${existingQuestions
            .map((q: { prompt: string }) => `- ${q.prompt}`)
            .join("\n")}`
        : "";

    const combinedInstructions = [instructions.trim(), extraInstructions]
      .filter(Boolean)
      .join(" | ");

    const prompt = `Tu es un expert en ingénierie pédagogique pour la plateforme Askit.
Génère exactement ${countToGenerate} question(s) d'entraînement en ${language}.

Paramètres :
- Matière : ${subject}
- Niveau de difficulté : ${difficulty}
- Format demandé : ${exerciseType}
- Instructions du professeur : ${combinedInstructions || "Évaluer la compréhension des notions clés."}

${anchoringRule}
${avoidDuplicatesRule}

Types de questions autorisés dans le JSON (champ "type") :
1. "QCM_UNIQUE" : 4 options dans "options", une seule bonne réponse dans "correctAnswers" (tableau à 1 élément).
2. "QCM_MULTIPLE" : 4 options dans "options", 2 ou 3 bonnes réponses dans "correctAnswers".
3. "VRAI_FAUX" : "options" doit être ["Vrai", "Faux"], "correctAnswers" contient ["Vrai"] ou ["Faux"].
4. "REPONSE_COURTE" : "options" est [], "correctAnswers" contient la réponse principale suivie des formulations synonymes acceptables (ex: ["La photosynthèse", "photosynthèse"]).
5. "TEXTE_A_TROUS" : dans "prompt", remplace le mot manquant par "___". "options" est [], "correctAnswers" contient le mot manquant et ses variantes acceptables.

Respecte le format demandé (${exerciseType}). Si "MIXTE", varie les types ci-dessus.

Réponds UNIQUEMENT avec un objet JSON valide respectant exactement cette structure :
{
  "questions": [
    {
      "id": "q_1",
      "type": "QCM_UNIQUE",
      "prompt": "Énoncé clair de la question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswers": ["Option A"],
      "explanation": "Explication pédagogique détaillée de la bonne réponse.",
      "points": 2
    }
  ]
}`;

    const errors: string[] = [];

    for (const candidate of candidates) {
      const result = await callModel(candidate, prompt, extraInstructions);
      if (!result.ok) {
        console.warn(`⚠️ Échec sur ${candidate.label} :`, result.error);
        errors.push(result.error);
        continue;
      }

      const cleanedJson = extractJsonObject(result.text);
      try {
        const parsed = JSON.parse(cleanedJson) as {
          questions?: Record<string, unknown>[];
        };

        if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
          errors.push(`${candidate.label} : aucune question dans le JSON.`);
          continue;
        }

        const normalizedQuestions = parsed.questions.map(
          (q: Record<string, unknown>, idx: number) => ({
            id: `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            type: q.type || "QCM_UNIQUE",
            prompt: q.prompt || "",
            options: Array.isArray(q.options) ? q.options : [],
            correctAnswers: Array.isArray(q.correctAnswers)
              ? q.correctAnswers
              : [],
            explanation: q.explanation || "",
            points: Number(q.points) || 1,
          })
        );

        return NextResponse.json({
          questions: normalizedQuestions,
          usedModel: candidate.label,
        });
      } catch {
        errors.push(`${candidate.label} : format JSON invalide.`);
      }
    }

    return NextResponse.json(
      {
        error: `Tous les modèles tentés ont échoué : ${errors.join(" • ")}`,
      },
      { status: 500 }
    );
  } catch (error) {
    const detailedReason =
      error instanceof Error ? error.message : String(error);
    console.error("❌ Erreur serveur génération :", error);
    return NextResponse.json(
      { error: `Erreur serveur : ${detailedReason}` },
      { status: 500 }
    );
  }
}
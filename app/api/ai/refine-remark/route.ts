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

async function callRefineModel(
  option: ModelOption,
  systemPrompt: string,
  userPrompt: string
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const cfg = getProviderConfig(option.provider);
  if (!cfg.apiKey) {
    return {
      ok: false,
      error: `Clé API manquante pour ${option.providerLabel}.`,
    };
  }

  const payload: Record<string, unknown> = {
    model: option.modelId,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.25,
    max_tokens: 400,
  };

  if (option.supportsJsonFormat) {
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

    const content = data?.choices?.[0]?.message?.content || "";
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
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();
    const rawText = typeof body.text === "string" ? body.text.trim() : "";

    if (rawText.length < 3) {
      return NextResponse.json({
        improvedText: rawText,
        changed: false,
      });
    }

    const contextType = body.context === "BULLETIN" ? "BULLETIN" : "GRADE";
    const studentName =
      typeof body.studentName === "string" ? body.studentName.trim() : "";
    const subject =
      typeof body.subject === "string" ? body.subject.trim() : "";
    const scoreInfo =
      typeof body.scoreInfo === "string" ? body.scoreInfo.trim() : "";

    const cookieStore = await cookies();
    const selectedId =
      cookieStore.get("askit_gen_model")?.value || DEFAULT_MODEL_ID;
    const autoFallback =
      cookieStore.get("askit_gen_fallback")?.value !== "0";

    const availableModels = MODEL_CATALOG.filter((m) =>
      Boolean(getProviderConfig(m.provider).apiKey)
    );

    if (availableModels.length === 0) {
      return NextResponse.json(
        { error: "Aucune clé API IA configurée dans .env." },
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

    const systemPrompt = `Tu es un assistant pédagogique expert qui aide un professeur à rédiger ses appréciations et remarques scolaires en français.

Ta mission sur la remarque fournie par le professeur :
1. Corrige systématiquement toutes les fautes d'orthographe, de grammaire, de conjugaison, d'accords et de ponctuation.
2. Évalue la formulation : si la remarque est mal formulée, familière, trop brusque, confuse, maladroite ou peu professionnelle pour un relevé de notes / bulletin scolaire, reformule-la dans un français clair, soigné, constructif et bienveillant.
3. Respecte STRICTEMENT le sens et l'intention du professeur (si le professeur félicite, garde un ton valorisant ; s'il signale un manque de travail, des bavardages ou des difficultés, garde ce constat mais formule-le de façon pédagogique et professionnelle, jamais blessante).
4. Si la remarque est déjà bien formulée et professionnelle, conserve sa tournure en corrigeant uniquement les éventuelles fautes ou majuscules/ponctuation.
5. Reste concis (1 à 2 phrases maximum, style bulletin scolaire français).

Réponds UNIQUEMENT avec un objet JSON valide au format exact :
{
  "improvedText": "La remarque corrigée et reformulée",
  "changed": true
}`;

    const contextLines = [
      contextType === "BULLETIN"
        ? "Contexte : Appréciation officielle sur le bulletin scolaire de période."
        : "Contexte : Commentaire sur une évaluation / copie d'élève.",
      studentName ? `Élève : ${studentName}` : "",
      subject ? `Matière : ${subject}` : "",
      scoreInfo ? `Résultat : ${scoreInfo}` : "",
      `Remarque écrite par le professeur : "${rawText}"`,
    ]
      .filter(Boolean)
      .join("\n");

    for (const candidate of candidates) {
      const result = await callRefineModel(
        candidate,
        systemPrompt,
        contextLines
      );
      if (!result.ok) continue;

      const cleaned = extractJsonObject(result.text);
      try {
        const parsed = JSON.parse(cleaned) as {
          improvedText?: string;
          changed?: boolean;
        };
        if (
          typeof parsed.improvedText === "string" &&
          parsed.improvedText.trim()
        ) {
          const finalOutput = parsed.improvedText.trim();
          return NextResponse.json({
            improvedText: finalOutput,
            changed: finalOutput !== rawText,
          });
        }
      } catch {
        // Essayer le modèle suivant si le JSON est invalide
      }
    }

    return NextResponse.json({
      improvedText: rawText,
      changed: false,
    });
  } catch (err) {
    console.error("Erreur refine-remark :", err);
    return NextResponse.json(
      { error: "Erreur lors de la correction IA." },
      { status: 500 }
    );
  }
}

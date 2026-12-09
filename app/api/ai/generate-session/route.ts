import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import {
  MODEL_CATALOG,
  DEFAULT_MODEL_ID,
  type ModelOption,
  type ModelProvider,
} from "@/lib/ai-models";
import {
  sanitizeSvgToDataUrl,
  searchWikimediaPhoto,
  type VisualStylePreference,
} from "@/lib/question-visuals";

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
    max_tokens: isPing ? 200 : 8192,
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

async function resolveVisualField(
  visual: unknown
): Promise<{ imageUrl?: string; imageCaption?: string }> {
  if (!visual || typeof visual !== "object") return {};
  const v = visual as {
    mode?: string;
    svg?: string;
    searchQuery?: string;
    caption?: string;
  };

  const caption = String(v.caption || "").trim();

  if (v.mode === "PHOTO" && v.searchQuery) {
    const foundUrl = await searchWikimediaPhoto(v.searchQuery);
    if (foundUrl) {
      return { imageUrl: foundUrl, imageCaption: caption };
    }
  }

  if (v.svg) {
    const svgDataUrl = sanitizeSvgToDataUrl(v.svg);
    if (svgDataUrl) {
      return { imageUrl: svgDataUrl, imageCaption: caption };
    }
  }

  return {};
}

function shuffleDistinctFrom(items: string[]): string[] {
  if (items.length <= 1) return [...items];
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const sameOrder = copy.every((val, idx) => val === items[idx]);
  if (sameOrder) {
    return [...items.slice(1), items[0]];
  }
  return copy;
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
      includeImages = false,
      imageQuestionCount = 0,
      imageStyle = "AUTO",
      generateVisualOnly = false,
      generateTextOnly = false,
      textTopic = "",
      textLength = "MEDIUM",
      studyQuestionTypes = [
        "QCM_UNIQUE",
        "VRAI_FAUX",
        "SYNONYME_OPPOSE",
        "IN_WHICH_PARAGRAPH",
        "ORDRE_IDEES",
        "RESUME_TEXTE",
      ],
      targetPrompt = "",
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

    const styleChoice = (imageStyle as VisualStylePreference) || "AUTO";
    const isReadingStudy = exerciseType === "ETUDE_DE_TEXTE";
    const effectiveLang =
      isReadingStudy && subject.toLowerCase().includes("anglais")
        ? "Anglais"
        : language;

    const paragraphGoal =
      textLength === "SHORT"
        ? "3 paragraphes (environ 170-200 mots)"
        : textLength === "LONG"
        ? "5 paragraphes (environ 320-380 mots)"
        : "4 paragraphes (environ 240-280 mots)";

    // Mode dédié : régénérer uniquement le texte d'étude
    if (generateTextOnly) {
      const textOnlyPrompt = `Tu es un professeur expert en ${subject} (${effectiveLang}).
Rédige un texte d'étude (Reading Comprehension passage) riche, authentique et adapté au niveau "${difficulty}" en ${effectiveLang}.
Thème souhaité : ${textTopic.trim() || instructions.trim() || "Un sujet de société, culture ou science captivant pour les élèves"}.
Longueur : ${paragraphGoal}.

IMPORTANT : Numérote clairement chaque paragraphe au début de celui-ci exactement sous la forme :
Paragraph 1
[Contenu du paragraphe 1]

Paragraph 2
[Contenu du paragraphe 2]
(etc.)

Réponds UNIQUEMENT avec ce JSON :
{
  "readingText": "Paragraph 1\\n...\\n\\nParagraph 2\\n..."
}`;

      const errors: string[] = [];
      for (const candidate of candidates) {
        const res = await callModel(
          candidate,
          textOnlyPrompt,
          extraInstructions
        );
        if (!res.ok) {
          errors.push(res.error);
          continue;
        }
        try {
          const parsed = JSON.parse(extractJsonObject(res.text));
          if (parsed.readingText && String(parsed.readingText).trim()) {
            return NextResponse.json({
              readingText: String(parsed.readingText).trim(),
              usedModel: candidate.label,
            });
          }
          errors.push(`${candidate.label} : texte vide.`);
        } catch {
          errors.push(`${candidate.label} : JSON invalide.`);
        }
      }

      return NextResponse.json(
        { error: `Impossible de générer le texte : ${errors.join(" • ")}` },
        { status: 500 }
      );
    }

    const visualTechnicalSpec = `RÈGLES POUR LE CHAMP "visual" :
- Si le visuel est un schéma, une figure géométrique (triangle, cercle, repère, courbe, vecteur, fraction, graphique, circuit, frise), utilise "mode": "SVG" et fournis un code SVG complet, propre et lisible dans "svg" (<svg xmlns="[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)" viewBox="0 0 420 260"> avec fond rect #FAF9F5, traits #143628 ou #2D6A4F stroke-width="2", labels de sommets/mesures bien espacés font-size="14" sans chevauchement).
- ${
      styleChoice === "SCHEMA"
        ? 'Utilise OBLIGATOIREMENT "mode": "SVG" pour tous les visuels.'
        : styleChoice === "PHOTO"
        ? 'Privilégie "mode": "PHOTO" avec un mot-clé précis en anglais dans "searchQuery" pour trouver une vraie photo Wikimedia, et fournis aussi un "svg" de secours.'
        : 'Pour les maths, sciences et graphiques utilise "mode": "SVG" ; pour l\'histoire, la géographie, la SVT ou l\'art utilise "mode": "PHOTO" (avec "searchQuery" précis en anglais) et un "svg" de secours.'
    }`;

    if (generateVisualOnly) {
      const visualPrompt = `Tu es un illustrateur pédagogique expert en ${subject}.
Crée un visuel pédagogique clair qui accompagne la question suivante :
"${targetPrompt}"

${visualTechnicalSpec}

Réponds UNIQUEMENT avec ce JSON :
{
  "visual": {
    "mode": "SVG",
    "svg": "<svg xmlns='[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)' viewBox='0 0 420 260'>...</svg>",
    "searchQuery": "",
    "caption": "Légende courte de la figure ou photo"
  }
}`;

      const errors: string[] = [];
      for (const candidate of candidates) {
        const res = await callModel(candidate, visualPrompt, extraInstructions);
        if (!res.ok) {
          errors.push(res.error);
          continue;
        }
        try {
          const parsed = JSON.parse(extractJsonObject(res.text));
          const resolved = await resolveVisualField(parsed.visual);
          if (resolved.imageUrl) {
            return NextResponse.json(resolved);
          }
          errors.push(`${candidate.label} : visuel vide.`);
        } catch {
          errors.push(`${candidate.label} : JSON invalide.`);
        }
      }

      return NextResponse.json(
        { error: `Impossible de générer le visuel : ${errors.join(" • ")}` },
        { status: 500 }
      );
    }

    const countToGenerate = singleRegenerate ? 1 : Number(questionCount) || 5;
    const requestedVisuals = includeImages
      ? Math.min(Math.max(1, Number(imageQuestionCount) || 1), countToGenerate)
      : 0;

    const visualRule =
      requestedVisuals > 0
        ? `RÈGLE VISUELLE OBLIGATOIRE :
Sur les ${countToGenerate} question(s) générées, EXACTEMENT ${requestedVisuals} question(s) doivent s'appuyer directement sur une image ou une figure et inclure un objet "visual" rempli. Les ${
            countToGenerate - requestedVisuals
          } autre(s) question(s) doivent avoir "visual": null.
${visualTechnicalSpec}`
        : `N'inclus aucune image : mets "visual": null sur toutes les questions.`;

    const avoidDuplicatesRule =
      singleRegenerate && existingQuestions.length > 0
        ? `Ne répète aucune des questions suivantes déjà présentes dans l'exercice :\n${existingQuestions
            .map((q: { prompt: string }) => `- ${q.prompt}`)
            .join("\n")}`
        : "";

    const combinedInstructions = [instructions.trim(), extraInstructions]
      .filter(Boolean)
      .join(" | ");

    let prompt = "";

    if (isReadingStudy) {
      const enabledTypes =
        Array.isArray(studyQuestionTypes) && studyQuestionTypes.length > 0
          ? studyQuestionTypes
          : [
              "QCM_UNIQUE",
              "VRAI_FAUX",
              "SYNONYME_OPPOSE",
              "IN_WHICH_PARAGRAPH",
              "ORDRE_IDEES",
              "RESUME_TEXTE",
            ];

      const hasTeacherText = Boolean(sourceContent.trim());
      const textSectionInstruction = hasTeacherText
        ? `TEXTE FOURNI PAR LE PROFESSEUR (utilise-le tel quel, ou numérote ses paragraphes Paragraph 1, Paragraph 2... s'ils ne le sont pas, et recopie-le dans "readingText") :\n--- DÉBUT DU TEXTE ---\n${sourceContent.trim()}\n--- FIN DU TEXTE ---`
        : `ÉTAPE 1 — GÉNÉRATION DU TEXTE :
Rédige d'abord un texte d'étude complet et captivant en ${effectiveLang} (niveau "${difficulty}") sur le thème : "${
            textTopic.trim() ||
            combinedInstructions ||
            "Un thème culturel, scientifique ou de société actuel"
          }".
Longueur : ${paragraphGoal}.
Numérote chaque paragraphe exactement sous la forme :
Paragraph 1
[Texte du paragraphe 1]

Paragraph 2
[Texte du paragraphe 2]
Place ce texte complet dans le champ JSON "readingText".`;

      prompt = `Tu es un professeur expert en ${subject} (${effectiveLang}) spécialisé dans la création d'épreuves d'ÉTUDE DE TEXTE (Reading Comprehension).

${textSectionInstruction}

ÉTAPE 2 — GÉNÉRATION DES QUESTIONS (${countToGenerate} questions au total, rédigées en ${effectiveLang}) :
Base TOUTES les questions exclusivement sur le texte ci-dessus.
Types de questions à inclure parmi ceux activés par le professeur : [${enabledTypes.join(", ")}].

Règles strictes pour chaque type de question dans le JSON :
1. "QCM_UNIQUE" : Question de compréhension avec 4 choix dans "options" et 1 seule bonne réponse dans "correctAnswers".
2. "VRAI_FAUX" : Affirmation sur le texte (ex: "True or False: ..."). "options" DOIT être ["Vrai", "Faux"] et "correctAnswers" DOIT être ["Vrai"] ou ["Faux"].
3. "SYNONYME_OPPOSE" : Demande un synonyme ou un contraire (antonyme) présent dans un paragraphe précis du texte (ex: "Find in Paragraph 2 a synonym for « ... »" ou "Find in Paragraph 3 the opposite of « ... »"). "options" est [], "correctAnswers" contient le mot exact tiré du texte (et éventuellement sa forme de base).
4. "IN_WHICH_PARAGRAPH" : Demande dans quel paragraphe une idée précise est mentionnée (ex: "In which paragraph does the author explain that ...?"). "options" liste tous les paragraphes du texte (ex: ["Paragraph 1", "Paragraph 2", "Paragraph 3", "Paragraph 4"]) et "correctAnswers" contient le bon paragraphe (ex: ["Paragraph 2"]).
5. "ORDRE_IDEES" : Demande de remettre dans l'ordre chronologique/logique du texte 4 idées clés (ex: "Put the following ideas from the text in the correct order (from first to last):"). IMPORTANT : mets dans "correctAnswers" les 4 idées DANS LE BON ORDRE DU TEXTE (du début à la fin), et mets dans "options" ces mêmes 4 idées DANS UN ORDRE MÉLANGÉ.
6. "RESUME_TEXTE" : Demande un court résumé du texte en 2 à 3 phrases (ex: "Write a short summary (2-3 sentences) of the text in your own words."). "options" est [], "correctAnswers" contient un résumé modèle concis regroupant les mots-clés essentiels du texte.

${avoidDuplicatesRule}
${visualRule}

Réponds UNIQUEMENT avec un objet JSON valide respectant exactement cette structure :
{
  "readingText": "Paragraph 1\\n...\\n\\nParagraph 2\\n...",
  "questions": [
    {
      "id": "q_1",
      "type": "QCM_UNIQUE",
      "prompt": "Question...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswers": ["Option A"],
      "explanation": "Justification tirée du texte.",
      "points": 2,
      "visual": null
    }
  ]
}`;
    } else {
      const anchoringRule = sourceContent.trim()
        ? `RÈGLE D'ANCRAGE STRICTE : Génère les questions EXCLUSIVEMENT à partir du contenu de cours fourni ci-dessous. N'utilise aucune connaissance extérieure qui ne figure pas dans ce texte.\n\n--- DÉBUT DU COURS ---\n${sourceContent.trim()}\n--- FIN DU COURS ---`
        : `Appuie-toi sur le programme officiel de la matière "${subject}" et les instructions du professeur.`;

      prompt = `Tu es un expert en ingénierie pédagogique pour la plateforme Askit.
Génère exactement ${countToGenerate} question(s) d'entraînement en ${language}.

Paramètres :
- Matière : ${subject}
- Niveau de difficulté : ${difficulty}
- Format demandé : ${exerciseType}
- Instructions du professeur : ${
        combinedInstructions || "Évaluer la compréhension des notions clés."
      }

${anchoringRule}
${avoidDuplicatesRule}
${visualRule}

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
      "points": 2,
      "visual": null
    }
  ]
}`;
    }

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
          readingText?: string;
          questions?: Record<string, unknown>[];
        };

        if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
          errors.push(`${candidate.label} : aucune question dans le JSON.`);
          continue;
        }

        const normalizedQuestions = await Promise.all(
          parsed.questions.map(
            async (q: Record<string, unknown>, idx: number) => {
              const resolvedVisual = await resolveVisualField(q.visual);
              const qType = String(q.type || "QCM_UNIQUE");
              let options = Array.isArray(q.options)
                ? q.options.map((o) => String(o))
                : [];
              const correctAnswers = Array.isArray(q.correctAnswers)
                ? q.correctAnswers.map((c) => String(c))
                : [];

              if (qType === "ORDRE_IDEES" && correctAnswers.length > 1) {
                const sameAsCorrect =
                  options.length === correctAnswers.length &&
                  options.every((val, i) => val === correctAnswers[i]);
                if (options.length !== correctAnswers.length || sameAsCorrect) {
                  options = shuffleDistinctFrom(correctAnswers);
                }
              }

              return {
                id: `q_${Date.now()}_${idx}_${Math.random()
                  .toString(36)
                  .slice(2, 6)}`,
                type: qType,
                prompt: q.prompt || "",
                options,
                correctAnswers,
                explanation: q.explanation || "",
                points: Number(q.points) || 1,
                ...(resolvedVisual.imageUrl
                  ? {
                      imageUrl: resolvedVisual.imageUrl,
                      imageCaption: resolvedVisual.imageCaption || "",
                    }
                  : {}),
              };
            }
          )
        );

        return NextResponse.json({
          questions: normalizedQuestions,
          readingText:
            typeof parsed.readingText === "string" && parsed.readingText.trim()
              ? parsed.readingText.trim()
              : sourceContent.trim(),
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

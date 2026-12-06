import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role === "ELEVE") {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const { text = "", subject = "" } = await request.json();
    const cleanText = String(text || "").trim();
    const cleanSubject = String(subject || "").trim();

    if (!cleanText && !cleanSubject) {
      return NextResponse.json(
        { error: "Écrivez d'abord un message à corriger." },
        { status: 400 }
      );
    }

    const prompt = `Tu es un assistant pédagogique pour un professeur. Corrige les fautes d'orthographe, de grammaire et de ponctuation du message suivant, et améliore légèrement la formulation pour qu'elle soit claire, bienveillante et professionnelle en français, tout en gardant exactement le sens d'origine.
Réponds uniquement en JSON valide sous la forme : {"subject": "...", "text": "..."} sans markdown autour.

Objet : ${cleanSubject || "(aucun)"}
Message : ${cleanText}`;

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const raw =
          data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        const parsed = JSON.parse(raw);
        return NextResponse.json({
          correctedText: String(parsed.text || cleanText).trim(),
          correctedSubject: cleanSubject
            ? String(parsed.subject || cleanSubject).trim()
            : "",
        });
      }
    }

    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const raw = data?.choices?.[0]?.message?.content?.trim() || "";
        const parsed = JSON.parse(raw);
        return NextResponse.json({
          correctedText: String(parsed.text || cleanText).trim(),
          correctedSubject: cleanSubject
            ? String(parsed.subject || cleanSubject).trim()
            : "",
        });
      }
    }

    // Fallback vers /api/ai/refine-remark si configuré dans le projet
    const origin = new URL(request.url).origin;
    const fallbackRes = await fetch(`${origin}/api/ai/refine-remark`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: request.headers.get("cookie") || "",
      },
      body: JSON.stringify({
        text: cleanText,
        context: "MESSAGE",
      }),
    });

    if (fallbackRes.ok) {
      const fbData = await fallbackRes.json();
      return NextResponse.json({
        correctedText: String(fbData.improvedText || cleanText).trim(),
        correctedSubject: cleanSubject,
      });
    }

    return NextResponse.json(
      { error: "Service de correction IA indisponible." },
      { status: 500 }
    );
  } catch (err) {
    console.error("Erreur correction IA message :", err);
    return NextResponse.json(
      { error: "Erreur lors de la correction du message." },
      { status: 500 }
    );
  }
}

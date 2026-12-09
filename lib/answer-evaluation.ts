export type PrecisionLevel = "TRES_SOUPLE" | "SOUPLE" | "MODERE" | "STRICT";

export const PRECISION_OPTIONS: {
  id: PrecisionLevel;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "TRES_SOUPLE",
    label: "Très souple (mots-clés & sens)",
    shortLabel: "Très souple",
    description:
      "Valide dès que les mots-clés essentiels sont présents dans la phrase, même avec des fautes.",
  },
  {
    id: "SOUPLE",
    label: "Souple (orthographe & variantes)",
    shortLabel: "Souple",
    description:
      "Ignore majuscules, accents, articles et tolère les lettres oubliées ou fautes de frappe.",
  },
  {
    id: "MODERE",
    label: "Modéré (quasi-exact)",
    shortLabel: "Modéré",
    description:
      "Ignore majuscules, accents et articles ; tolère au maximum 1 lettre d'erreur sur les mots longs.",
  },
  {
    id: "STRICT",
    label: "Strict (orthographe exacte)",
    shortLabel: "Strict",
    description:
      "Exige l'orthographe exacte du mot ou de l'expression (ignore seulement majuscules/espaces).",
  },
];

const STOP_WORDS = new Set([
  "le",
  "la",
  "les",
  "l",
  "un",
  "une",
  "des",
  "du",
  "de",
  "d",
  "au",
  "aux",
  "ce",
  "cet",
  "cette",
  "ces",
  "mon",
  "ma",
  "mes",
  "ton",
  "ta",
  "tes",
  "son",
  "sa",
  "ses",
  "c",
  "est",
  "sont",
  "il",
  "elle",
  "on",
  "que",
  "qui",
  "dans",
  "pour",
  "avec",
  "sans",
  "sur",
  "par",
  "plus",
  "mais",
  "donc",
  "the",
  "a",
  "an",
  "it",
  "is",
  "are",
  "was",
  "were",
  "to",
  "of",
  "in",
  "on",
  "at",
  "for",
  "with",
  "and",
  "or",
  "but",
  "that",
  "this",
  "these",
  "those",
  "from",
  "about",
  "into",
  "their",
  "they",
  "them",
  "have",
  "has",
  "had",
  "can",
  "will",
  "would",
  "should",
  "text",
  "author",
  "passage",
  "explains",
  "shows",
  "talks",
]);

export function normalizeBase(str: string): string {
  return String(str || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'`]/g, " ")
    .replace(/[.,;:!?()[\]{}"«»\-_/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripStopWords(normalized: string): string {
  const tokens = normalized.split(" ").filter(Boolean);
  const filtered = tokens.filter((t) => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered.join(" ") : normalized;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

function isPureNumeric(str: string): boolean {
  return /^-?\d+([.,]\d+)?$/.test(str.trim());
}

function normalizeNumberString(str: string): string {
  return str.trim().replace(",", ".");
}

function allowedTyposForLength(len: number, level: PrecisionLevel): number {
  if (level === "STRICT") return 0;
  if (level === "MODERE") {
    return len >= 6 ? 1 : 0;
  }
  if (level === "SOUPLE") {
    if (len <= 3) return 0;
    if (len <= 6) return 1;
    if (len <= 11) return 2;
    return 3;
  }
  if (len <= 2) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  return 3;
}

function wordsMatch(
  givenWord: string,
  expectedWord: string,
  level: PrecisionLevel
): boolean {
  if (givenWord === expectedWord) return true;
  if (isPureNumeric(expectedWord) || isPureNumeric(givenWord)) {
    return (
      normalizeNumberString(givenWord) === normalizeNumberString(expectedWord)
    );
  }
  const maxDist = allowedTyposForLength(expectedWord.length, level);
  if (maxDist === 0) return false;
  return levenshtein(givenWord, expectedWord) <= maxDist;
}

function matchSingleVariant(
  givenRaw: string,
  expectedRaw: string,
  level: PrecisionLevel
): boolean {
  const gTrim = givenRaw.trim();
  const eTrim = expectedRaw.trim();
  if (!gTrim || !eTrim) return false;

  if (isPureNumeric(eTrim)) {
    return (
      isPureNumeric(gTrim) &&
      Number(normalizeNumberString(gTrim)) ===
        Number(normalizeNumberString(eTrim))
    );
  }

  const gBase = normalizeBase(gTrim);
  const eBase = normalizeBase(eTrim);
  if (!gBase || !eBase) return false;

  if (level === "STRICT") {
    return gBase === eBase;
  }

  const gClean = stripStopWords(gBase);
  const eClean = stripStopWords(eBase);

  if (gClean === eClean) return true;

  const gCompact = gClean.replace(/\s+/g, "");
  const eCompact = eClean.replace(/\s+/g, "");
  const totalMaxTypos = allowedTyposForLength(eCompact.length, level);
  if (totalMaxTypos > 0 && levenshtein(gCompact, eCompact) <= totalMaxTypos) {
    return true;
  }

  const gWords = gClean.split(" ").filter(Boolean);
  const eWords = eClean.split(" ").filter(Boolean);

  if (gWords.length === eWords.length) {
    const allWordsOk = eWords.every((ew, idx) =>
      wordsMatch(gWords[idx], ew, level)
    );
    if (allWordsOk) return true;
  }

  if (
    level === "SOUPLE" &&
    gWords.length > eWords.length &&
    gWords.length <= eWords.length + 5
  ) {
    const allExpectedPresent = eWords.every((ew) =>
      gWords.some((gw) => wordsMatch(gw, ew, "SOUPLE"))
    );
    if (allExpectedPresent) return true;
  }

  if (level === "TRES_SOUPLE") {
    const matchedKeywords = eWords.filter((ew) =>
      gWords.some((gw) => wordsMatch(gw, ew, "TRES_SOUPLE"))
    ).length;
    const ratio = eWords.length > 0 ? matchedKeywords / eWords.length : 0;
    if (ratio >= 0.7) return true;
  }

  return false;
}

export function evaluateWrittenAnswer(
  givenAnswers: string[],
  acceptedVariants: string[],
  precisionLevel: PrecisionLevel = "SOUPLE"
): boolean {
  const validGiven = (givenAnswers || [])
    .map((v) => String(v || "").trim())
    .filter(Boolean);
  const validExpected = (acceptedVariants || [])
    .flatMap((v) => String(v || "").split(/\s*\|\s*/))
    .map((v) => v.trim())
    .filter(Boolean);

  if (validGiven.length === 0 || validExpected.length === 0) return false;

  const userResponse = validGiven[0];
  return validExpected.some((variant) =>
    matchSingleVariant(userResponse, variant, precisionLevel)
  );
}

export function evaluateSummaryAnswer(
  givenSummary: string,
  expectedSummaries: string[]
): boolean {
  const gBase = normalizeBase(givenSummary);
  const gAllWords = gBase.split(" ").filter(Boolean);
  if (gAllWords.length < 6) return false;

  const gContentWords = gAllWords.filter(
    (w) => w.length >= 3 && !STOP_WORDS.has(w)
  );
  if (gContentWords.length < 4) return false;

  const variants = (expectedSummaries || [])
    .map((v) => String(v || "").trim())
    .filter(Boolean);
  if (variants.length === 0) return false;

  return variants.some((variant) => {
    const eWords = normalizeBase(variant)
      .split(" ")
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
    if (eWords.length === 0) return false;

    const matched = eWords.filter((ew) =>
      gContentWords.some((gw) => wordsMatch(gw, ew, "SOUPLE"))
    ).length;

    return matched / eWords.length >= 0.5;
  });
}

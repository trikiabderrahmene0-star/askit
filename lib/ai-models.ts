export type ModelProvider = "groq" | "nvidia" | "openrouter";

export interface ModelOption {
  id: string;
  modelId: string;
  label: string;
  shortLabel: string;
  provider: ModelProvider;
  providerLabel: string;
  badge: string;
  description: string;
  supportsJsonFormat: boolean;
}

export const MODEL_CATALOG: ModelOption[] = [
  // --- GROQ (4 modèles) ---
  {
    id: "groq-gpt-oss-120b",
    modelId: "openai/gpt-oss-120b",
    label: "GPT-OSS 120B",
    shortLabel: "GPT-OSS 120B",
    provider: "groq",
    providerLabel: "Groq",
    badge: "Principal",
    description: "Ultra-rapide et très fiable pour structurer des examens complets.",
    supportsJsonFormat: true,
  },
  {
    id: "groq-qwen3-8-27b",
    modelId: "qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B",
    shortLabel: "Qwen 3.8 27B",
    provider: "groq",
    providerLabel: "Groq",
    badge: "Maths / Sciences",
    description: "Très solide en mathématiques, logique et sciences.",
    supportsJsonFormat: false,
  },
  {
    id: "groq-gpt-oss-20b",
    modelId: "openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    shortLabel: "GPT-OSS 20B",
    provider: "groq",
    providerLabel: "Groq",
    badge: "Rapide",
    description: "Génération quasi instantanée avec quota élevé.",
    supportsJsonFormat: true,
  },
  {
    id: "groq-allam-2-7b",
    modelId: "allam-2-7b",
    label: "ALLaM 2 7B",
    shortLabel: "ALLaM 2 7B",
    provider: "groq",
    providerLabel: "Groq",
    badge: "Arabe / FR",
    description: "Spécialisé pour les cours de langue arabe et bilingues.",
    supportsJsonFormat: false,
  },

  // --- NVIDIA NIM (4 modèles) ---
  {
    id: "nvidia-mistral-large-4",
    modelId: "mistralai/mistral-large-4-1t-a52b",
    label: "Mistral Large 4",
    shortLabel: "Mistral Large 4",
    provider: "nvidia",
    providerLabel: "NVIDIA NIM",
    badge: "Champion FR",
    description: "Référence pour le français, l'histoire-géo et la rédaction.",
    supportsJsonFormat: false,
  },
  {
    id: "nvidia-nemotron-3-ultra",
    modelId: "nvidia/nemotron-3-ultra-550b-a55b",
    label: "Nemotron 3 Ultra 550B",
    shortLabel: "Nemotron 550B",
    provider: "nvidia",
    providerLabel: "NVIDIA NIM",
    badge: "Haute capacité",
    description: "Modèle massif (550B) pour l'analyse approfondie de cours.",
    supportsJsonFormat: false,
  },
  {
    id: "nvidia-nemotron-3-nano",
    modelId: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    label: "Nemotron 3 Reasoning 30B",
    shortLabel: "Nemotron 30B",
    provider: "nvidia",
    providerLabel: "NVIDIA NIM",
    badge: "Raisonnement",
    description: "Vérifie les étapes de calcul avant de produire le corrigé.",
    supportsJsonFormat: false,
  },
  {
    id: "nvidia-nemotron-3-5-bolt",
    modelId: "nvidia/nemotron-3.5-bolt-e4b",
    label: "Nemotron 3.5 Bolt",
    shortLabel: "Nemotron Bolt",
    provider: "nvidia",
    providerLabel: "NVIDIA NIM",
    badge: "Rapide NV",
    description: "Modèle léger et très rapide sur NVIDIA NIM.",
    supportsJsonFormat: false,
  },

  // --- OPENROUTER (2 modèles gratuits) ---
  {
    id: "openrouter-gemma-4-31b",
    modelId: "google/gemma-4-31b-it:free",
    label: "Gemma 4 31B (Gratuit)",
    shortLabel: "Gemma 4 31B",
    provider: "openrouter",
    providerLabel: "OpenRouter",
    badge: "Gratuit",
    description: "Modèle polyvalent gratuit via OpenRouter.",
    supportsJsonFormat: false,
  },
  {
    id: "openrouter-free-auto",
    modelId: "openrouter/free",
    label: "OpenRouter Auto (Gratuit)",
    shortLabel: "OR Auto Free",
    provider: "openrouter",
    providerLabel: "OpenRouter",
    badge: "Secours",
    description: "Sélectionne automatiquement un modèle gratuit disponible.",
    supportsJsonFormat: false,
  },
];

export const DEFAULT_MODEL_ID = "groq-gpt-oss-120b";
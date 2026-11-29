"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Sparkles, Loader2, RotateCcw, Check } from "lucide-react";

interface AiRemarkInputProps {
  value: string;
  onChange: (newValue: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  context?: "GRADE" | "BULLETIN";
  studentName?: string;
  subject?: string;
  scoreInfo?: string;
}

export default function AiRemarkInput({
  value,
  onChange,
  placeholder,
  disabled = false,
  className = "",
  context = "GRADE",
  studentName,
  subject,
  scoreInfo,
}: AiRemarkInputProps) {
  const [refining, setRefining] = useState(false);
  const [justCorrected, setJustCorrected] = useState(false);
  const [previousText, setPreviousText] = useState<string | null>(null);

  const latestValueRef = useRef(value);
  const lastProcessedRef = useRef(value);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  // Synchronise quand une autre évaluation est chargée de l'extérieur
  useEffect(() => {
    if (value === "") {
      lastProcessedRef.current = "";
      setPreviousText(null);
      setJustCorrected(false);
    }
  }, [value]);

  const runAiRefine = useCallback(
    async (textToProcess: string) => {
      const trimmed = textToProcess.trim();
      if (disabled || trimmed.length < 4) return;
      if (trimmed === lastProcessedRef.current.trim()) return;

      setRefining(true);
      setJustCorrected(false);

      try {
        const res = await fetch("/api/ai/refine-remark", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: trimmed,
            context,
            studentName,
            subject,
            scoreInfo,
          }),
        });

        const data = await res.json();
        // Si le professeur a continué d'écrire pendant la requête, on n'écrase pas sa saisie en cours
        if (latestValueRef.current.trim() !== trimmed) {
          return;
        }

        if (res.ok && typeof data.improvedText === "string") {
          const improved = data.improvedText.trim();
          lastProcessedRef.current = improved;

          if (improved && improved !== trimmed) {
            setPreviousText(textToProcess);
            latestValueRef.current = improved;
            onChange(improved);
            setJustCorrected(true);
          }
        }
      } catch {
        // En cas d'erreur réseau, on conserve simplement le texte saisi par le professeur
      } finally {
        setRefining(false);
      }
    },
    [disabled, context, studentName, subject, scoreInfo, onChange]
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  function handleChange(nextVal: string) {
    latestValueRef.current = nextVal;
    setJustCorrected(false);
    onChange(nextVal);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!disabled && nextVal.trim().length >= 4) {
      debounceTimerRef.current = setTimeout(() => {
        runAiRefine(nextVal);
      }, 1700);
    }
  }

  function handleBlur() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (!disabled && latestValueRef.current.trim().length >= 4) {
      runAiRefine(latestValueRef.current);
    }
  }

  function handleUndo() {
    if (previousText === null) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    const restored = previousText;
    lastProcessedRef.current = restored;
    latestValueRef.current = restored;
    setPreviousText(null);
    setJustCorrected(false);
    onChange(restored);
  }

  return (
    <div className="space-y-1">
      <div className="relative flex items-center">
        <input
          type="text"
          disabled={disabled}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
          placeholder={placeholder}
          className={`${className} pr-8`}
        />

        <button
          type="button"
          disabled={disabled || refining || value.trim().length < 3}
          onMouseDown={(e) => {
            // Empêche le onBlur avant le clic manuel
            e.preventDefault();
          }}
          onClick={() => {
            if (debounceTimerRef.current) {
              clearTimeout(debounceTimerRef.current);
            }
            lastProcessedRef.current = "";
            runAiRefine(value);
          }}
          title="Corriger l'orthographe et reformuler avec l'IA"
          className="absolute right-2 p-1 rounded-lg text-[#2D6A4F] hover:bg-[#E6F2EC] disabled:opacity-30 transition cursor-pointer"
        >
          {refining ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin"/>
          ) : (
            <Sparkles className="w-3.5 h-3.5"/>
          )}
        </button>
      </div>

      {refining && (
        <p className="text-[10px] font-semibold text-[#2D6A4F] flex items-center gap-1">
          <Loader2 className="w-2.5 h-2.5 animate-spin"/>
          <span>Correction & reformulation IA...</span>
        </p>
      )}

      {!refining && justCorrected && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-emerald-800 bg-emerald-50/90 border border-emerald-200 px-2 py-0.5 rounded-lg">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Check className="w-2.5 h-2.5 text-emerald-700"/>
            Corrigé & reformulé par l&apos;IA
          </span>
          {previousText !== null && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-0.5 font-bold underline hover:text-emerald-950 cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5"/>
              <span>Annuler</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

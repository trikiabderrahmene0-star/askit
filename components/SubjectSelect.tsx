"use client";

import { useState } from "react";
import { STANDARD_SUBJECTS } from "@/lib/subjects";

interface SubjectSelectProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  className?: string;
}

const OTHER_OPTION = "__OTHER__";

export default function SubjectSelect({
  value,
  onChange,
  required = false,
  className = "",
}: SubjectSelectProps) {
  const isStandard = (STANDARD_SUBJECTS as readonly string[]).includes(value);
  const [isOtherSelected, setIsOtherSelected] = useState(false);

  const showCustomInput = (value !== "" && !isStandard) || isOtherSelected;

  function handleSelectChange(selected: string) {
    if (selected === OTHER_OPTION) {
      setIsOtherSelected(true);
      onChange("");
    } else {
      setIsOtherSelected(false);
      onChange(selected);
    }
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <select
        value={showCustomInput ? OTHER_OPTION : value}
        onChange={(e) => handleSelectChange(e.target.value)}
        required={required && !showCustomInput}
        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#DFD8C8] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
      >
        <option value="" disabled>
          Sélectionner une matière...
        </option>

        {STANDARD_SUBJECTS.map((subj) => (
          <option key={subj} value={subj}>
            {subj}
          </option>
        ))}

        <option value={OTHER_OPTION}>
          Autre matière (saisir manuellement)...
        </option>
      </select>

      {showCustomInput && (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Saisissez le nom de la matière..."
          required={required}
          autoFocus
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#2D6A4F] text-sm text-[#143628] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]"
        />
      )}
    </div>
  );
}
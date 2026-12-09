"use client";

import type { SymptomDraft } from "@/components/checkin/checkinOptions";
import { Button, TextField } from "@/components/form/FormFields";

interface SymptomCardProps {
  symptom: SymptomDraft;
  idPrefix: string;
  className: string;
  removeLabel?: string;
  onChange: (patch: Partial<SymptomDraft>) => void;
  onRemove: () => void;
}

export function SymptomCard({
  symptom,
  idPrefix,
  className,
  removeLabel = "Remove",
  onChange,
  onRemove,
}: SymptomCardProps) {
  return (
    <div className={className}>
      <TextField
        id={`${idPrefix}sym-name-${symptom.id}`}
        label="Symptom name"
        placeholder="e.g. Light sensitivity"
        value={symptom.key}
        onChange={(key) => onChange({ key })}
      />
      <TextField
        id={`${idPrefix}sym-detail-${symptom.id}`}
        label="Symptom detail"
        placeholder="e.g. High"
        value={symptom.value}
        onChange={(value) => onChange({ value })}
      />
      <Button variant="danger" onClick={onRemove}>
        {removeLabel}
      </Button>
    </div>
  );
}

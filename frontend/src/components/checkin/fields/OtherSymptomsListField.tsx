"use client";

import type { SymptomDraft } from "@/components/checkin/checkinOptions";
import { SymptomCard } from "@/components/checkin/fields/SymptomCard";
import { Button } from "@/components/form/FormFields";
import { createEmptySymptom } from "@/lib/checkinDraft";
import styles from "../../CheckInForm.module.scss";

interface OtherSymptomsListFieldProps {
  symptoms: SymptomDraft[];
  onChange: (nextSymptoms: SymptomDraft[]) => void;
}

export function OtherSymptomsListField({
  symptoms,
  onChange,
}: OtherSymptomsListFieldProps) {
  function updateSymptom(symptomId: string, patch: Partial<SymptomDraft>) {
    onChange(
      symptoms.map((item) =>
        item.id === symptomId ? { ...item, ...patch } : item,
      ),
    );
  }

  return (
    <div className={styles.subList}>
      {symptoms.map((symptom) => (
        <SymptomCard
          key={symptom.id}
          symptom={symptom}
          idPrefix=""
          className={styles.subCard}
          removeLabel="Remove symptom"
          onChange={(patch) => updateSymptom(symptom.id, patch)}
          onRemove={() =>
            onChange(symptoms.filter((item) => item.id !== symptom.id))
          }
        />
      ))}

      <Button
        variant="secondary"
        onClick={() => onChange([...symptoms, createEmptySymptom()])}
      >
        + Add symptom
      </Button>
    </div>
  );
}

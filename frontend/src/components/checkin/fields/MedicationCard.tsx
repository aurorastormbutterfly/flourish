"use client";

import {
  MEDICATION_RESPONSE_OPTIONS,
  type MedicationDraft,
  type MedicationResponse,
} from "@/components/checkin/checkinOptions";
import {
  Button,
  SelectField,
  TextField,
  type SelectOption,
} from "@/components/form/FormFields";
import type { MedicationCategory } from "@/lib/checkins";

interface MedicationCardProps {
  medication: MedicationDraft;
  idPrefix: string;
  className: string;
  categoryOptions?: ReadonlyArray<SelectOption<MedicationCategory>>;
  datalistId?: string;
  removeLabel?: string;
  onChange: (patch: Partial<MedicationDraft>) => void;
  onRemove?: () => void;
}

export function MedicationCard({
  medication,
  idPrefix,
  className,
  categoryOptions,
  datalistId,
  removeLabel = "Remove",
  onChange,
  onRemove,
}: MedicationCardProps) {
  return (
    <div className={className}>
      {categoryOptions && (
        <SelectField<MedicationCategory>
          id={`${idPrefix}med-type-${medication.id}`}
          label="Medication type"
          value={medication.category}
          options={categoryOptions}
          onChange={(category) => onChange({ category })}
        />
      )}
      <TextField
        id={`${idPrefix}med-name-${medication.id}`}
        label="Medication name"
        list={datalistId}
        placeholder={
          medication.category === "triptan"
            ? "e.g. Sumatriptan"
            : "e.g. Ibuprofen"
        }
        value={medication.name}
        onChange={(name) => onChange({ name })}
      />
      <TextField
        id={`${idPrefix}med-dose-${medication.id}`}
        label="Dose"
        placeholder="e.g. 400mg"
        value={medication.dose}
        onChange={(dose) => onChange({ dose })}
      />
      <SelectField<MedicationResponse>
        id={`${idPrefix}med-responsive-${medication.id}`}
        label="Responsive"
        value={medication.responsive}
        options={MEDICATION_RESPONSE_OPTIONS}
        onChange={(responsive) => onChange({ responsive })}
      />
      {onRemove && (
        <Button variant="danger" onClick={onRemove}>
          {removeLabel}
        </Button>
      )}
    </div>
  );
}

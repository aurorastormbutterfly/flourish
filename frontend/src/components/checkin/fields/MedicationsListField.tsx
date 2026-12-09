"use client";

import type { MedicationDraft } from "@/components/checkin/checkinOptions";
import { DurationField } from "@/components/checkin/fields/DurationField";
import { MedicationCard } from "@/components/checkin/fields/MedicationCard";
import {
  Button,
  CheckboxField,
  type SelectOption,
} from "@/components/form/FormFields";
import { createEmptyMedication, type EpisodeDraft } from "@/lib/checkinDraft";
import type { MedicationCategory } from "@/lib/checkinTypes";
import styles from "../../CheckInForm.module.scss";

const COMMON_PAINKILLERS: readonly string[] = [
  "Paracetamol",
  "Ibuprofen",
  "Aspirin",
  "Codeine",
];

interface MedicationsListFieldProps {
  isMigraine: boolean;
  medicationTaken: boolean;
  medications: MedicationDraft[];
  durationHours: string;
  durationPreMedsHours: string;
  durationPostMedsHours: string;
  onChange: (patch: Partial<EpisodeDraft>) => void;
}

export function MedicationsListField({
  isMigraine,
  medicationTaken,
  medications,
  durationHours,
  durationPreMedsHours,
  durationPostMedsHours,
  onChange,
}: MedicationsListFieldProps) {
  const medicationTypeOptions: ReadonlyArray<SelectOption<MedicationCategory>> =
    isMigraine
      ? [
          { value: "painkiller", label: "Painkiller" },
          { value: "triptan", label: "Triptan" },
        ]
      : [{ value: "painkiller", label: "Painkiller" }];

  function updateMedication(
    medicationId: string,
    patch: Partial<MedicationDraft>,
  ) {
    onChange({
      medications: medications.map((item) =>
        item.id === medicationId ? { ...item, ...patch } : item,
      ),
    });
  }

  return (
    <>
      <CheckboxField
        label="Medication taken"
        checked={medicationTaken}
        onChange={(checked) => onChange({ medicationTaken: checked })}
      />

      {medicationTaken ? (
        <>
          <div className={styles.fieldGrid}>
            <DurationField
              id="duration-pre-meds-input"
              label="Duration before meds (hours)"
              value={durationPreMedsHours}
              onChange={(value) => onChange({ durationPreMedsHours: value })}
            />
            <DurationField
              id="duration-post-meds-input"
              label="Duration after meds (hours)"
              value={durationPostMedsHours}
              onChange={(value) => onChange({ durationPostMedsHours: value })}
            />
          </div>

          <datalist id="common-painkillers">
            {COMMON_PAINKILLERS.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          <div className={styles.subList}>
            {medications.map((medication, index) => (
              <MedicationCard
                key={medication.id}
                medication={medication}
                idPrefix=""
                className={styles.subCard}
                categoryOptions={medicationTypeOptions}
                datalistId="common-painkillers"
                removeLabel="Remove medication"
                onChange={(patch) => updateMedication(medication.id, patch)}
                onRemove={
                  index > 0
                    ? () =>
                        onChange({
                          medications: medications.filter(
                            (item) => item.id !== medication.id,
                          ),
                        })
                    : undefined
                }
              />
            ))}

            <Button
              variant="secondary"
              onClick={() =>
                onChange({
                  medications: [
                    ...medications,
                    createEmptyMedication("painkiller"),
                  ],
                })
              }
            >
              + Add another medication
            </Button>
          </div>
        </>
      ) : (
        <DurationField
          id="duration-single-input"
          label="Duration (hours)"
          value={durationHours}
          onChange={(value) => onChange({ durationHours: value })}
        />
      )}
    </>
  );
}

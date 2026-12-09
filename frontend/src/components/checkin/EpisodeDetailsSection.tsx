"use client";

import { DurationField } from "@/components/checkin/fields/DurationField";
import { MedicationCard } from "@/components/checkin/fields/MedicationCard";
import { SymptomCard } from "@/components/checkin/fields/SymptomCard";
import {
  Button,
  CheckboxField,
  type SelectOption,
} from "@/components/form/FormFields";
import {
  createEmptyMedication,
  createEmptySymptom,
  type EpisodeDraft,
} from "@/lib/checkinDraft";
import type { MedicationCategory } from "@/lib/checkins";
import styles from "../CheckInForm.module.scss";
import { MIGRAINE_SYMPTOM_FLAGS } from "./checkinConfig";
import {
  COMMON_PAINKILLERS,
  HEADACHE_INTENSITY_OPTIONS,
  type MedicationDraft,
  type SymptomDraft,
} from "./checkinOptions";

interface EpisodeDetailsSectionProps {
  draft: EpisodeDraft;
  onChange: (patch: Partial<EpisodeDraft>) => void;
}

export function EpisodeDetailsSection({
  draft,
  onChange,
}: EpisodeDetailsSectionProps) {
  if (draft.status !== "headache" && draft.status !== "migraine") {
    return null;
  }

  const isMigraine = draft.status === "migraine";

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
      medications: draft.medications.map((item) =>
        item.id === medicationId ? { ...item, ...patch } : item,
      ),
    });
  }

  function updateSymptom(symptomId: string, patch: Partial<SymptomDraft>) {
    onChange({
      otherSymptoms: draft.otherSymptoms.map((item) =>
        item.id === symptomId ? { ...item, ...patch } : item,
      ),
    });
  }

  return (
    <div className={styles.panel}>
      {!isMigraine && (
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Headache intensity</legend>
          <div className={styles.choiceGrid}>
            {HEADACHE_INTENSITY_OPTIONS.map((option) => (
              <label key={option.value} className={styles.choiceLabel}>
                <input
                  type="radio"
                  name="headacheIntensity"
                  value={option.value}
                  checked={draft.headacheIntensity === option.value}
                  onChange={() =>
                    onChange({ headacheIntensity: option.value })
                  }
                  className={styles.hiddenRadio}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {isMigraine && (
        <>
          <div className={styles.rangeField}>
            <label htmlFor="pain-severity-input" className={styles.legend}>
              Pain severity (1 to 10)
            </label>
            <div className={styles.rangeRow}>
              <input
                id="pain-severity-input"
                type="range"
                min={1}
                max={10}
                step={1}
                value={draft.painSeverity}
                onChange={(event) =>
                  onChange({ painSeverity: Number(event.target.value) })
                }
                className={styles.rangeInput}
              />
              <output
                htmlFor="pain-severity-input"
                className={styles.severityReadout}
              >
                {draft.painSeverity} / 10
              </output>
            </div>
          </div>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Migraine symptoms</legend>
            <div className={styles.checkboxGroup}>
              {MIGRAINE_SYMPTOM_FLAGS.map((flag) => (
                <CheckboxField
                  key={flag.key}
                  label={flag.label}
                  checked={draft[flag.key]}
                  onChange={(checked) => onChange({ [flag.key]: checked })}
                />
              ))}
            </div>
          </fieldset>
        </>
      )}

      <CheckboxField
        label="Medication taken"
        checked={draft.medicationTaken}
        onChange={(medicationTaken) => onChange({ medicationTaken })}
      />

      {draft.medicationTaken ? (
        <>
          <div className={styles.fieldGrid}>
            <DurationField
              id="duration-pre-meds-input"
              label="Duration before meds (hours)"
              value={draft.durationPreMedsHours}
              onChange={(durationPreMedsHours) =>
                onChange({ durationPreMedsHours })
              }
            />
            <DurationField
              id="duration-post-meds-input"
              label="Duration after meds (hours)"
              value={draft.durationPostMedsHours}
              onChange={(durationPostMedsHours) =>
                onChange({ durationPostMedsHours })
              }
            />
          </div>

          <datalist id="common-painkillers">
            {COMMON_PAINKILLERS.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          <div className={styles.subList}>
            {draft.medications.map((medication, index) => (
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
                          medications: draft.medications.filter(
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
                    ...draft.medications,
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
          value={draft.durationHours}
          onChange={(durationHours) => onChange({ durationHours })}
        />
      )}

      {isMigraine && (
        <div className={styles.subList}>
          {draft.otherSymptoms.map((symptom) => (
            <SymptomCard
              key={symptom.id}
              symptom={symptom}
              idPrefix=""
              className={styles.subCard}
              removeLabel="Remove symptom"
              onChange={(patch) => updateSymptom(symptom.id, patch)}
              onRemove={() =>
                onChange({
                  otherSymptoms: draft.otherSymptoms.filter(
                    (item) => item.id !== symptom.id,
                  ),
                })
              }
            />
          ))}

          <Button
            variant="secondary"
            onClick={() =>
              onChange({
                otherSymptoms: [...draft.otherSymptoms, createEmptySymptom()],
              })
            }
          >
            + Add symptom
          </Button>
        </div>
      )}
    </div>
  );
}

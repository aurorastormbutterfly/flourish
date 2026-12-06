"use client";

import {
  Button,
  CheckboxField,
  SelectField,
  TextField,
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
  MEDICATION_RESPONSE_OPTIONS,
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
            <TextField
              id="duration-pre-meds-input"
              label="Duration before meds (hours)"
              type="number"
              min={0}
              max={168}
              step={0.25}
              value={draft.durationPreMedsHours}
              onChange={(durationPreMedsHours) =>
                onChange({ durationPreMedsHours })
              }
            />
            <TextField
              id="duration-post-meds-input"
              label="Duration after meds (hours)"
              type="number"
              min={0}
              max={168}
              step={0.25}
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
              <div key={medication.id} className={styles.subCard}>
                <SelectField
                  id={`med-type-${medication.id}`}
                  label="Medication type"
                  value={medication.category}
                  options={medicationTypeOptions}
                  onChange={(category) =>
                    updateMedication(medication.id, { category })
                  }
                />
                <TextField
                  id={`med-name-${medication.id}`}
                  label="Medication name"
                  list="common-painkillers"
                  placeholder={
                    medication.category === "triptan"
                      ? "e.g. Sumatriptan"
                      : "e.g. Ibuprofen"
                  }
                  value={medication.name}
                  onChange={(name) => updateMedication(medication.id, { name })}
                />
                <TextField
                  id={`med-dose-${medication.id}`}
                  label="Dose"
                  placeholder="e.g. 400mg"
                  value={medication.dose}
                  onChange={(dose) => updateMedication(medication.id, { dose })}
                />
                <SelectField
                  id={`med-responsive-${medication.id}`}
                  label="Responsive"
                  value={medication.responsive}
                  options={MEDICATION_RESPONSE_OPTIONS}
                  onChange={(responsive) =>
                    updateMedication(medication.id, { responsive })
                  }
                />
                {index > 0 && (
                  <Button
                    variant="danger"
                    onClick={() =>
                      onChange({
                        medications: draft.medications.filter(
                          (item) => item.id !== medication.id,
                        ),
                      })
                    }
                  >
                    Remove medication
                  </Button>
                )}
              </div>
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
        <TextField
          id="duration-single-input"
          label="Duration (hours)"
          type="number"
          min={0}
          max={168}
          step={0.25}
          value={draft.durationHours}
          onChange={(durationHours) => onChange({ durationHours })}
        />
      )}

      {isMigraine && (
        <div className={styles.subList}>
          {draft.otherSymptoms.map((symptom) => (
            <div key={symptom.id} className={styles.subCard}>
              <TextField
                id={`symptom-key-${symptom.id}`}
                label="Symptom name"
                placeholder="e.g. Light sensitivity"
                value={symptom.key}
                onChange={(key) => updateSymptom(symptom.id, { key })}
              />
              <TextField
                id={`symptom-value-${symptom.id}`}
                label="Symptom detail"
                placeholder="e.g. High"
                value={symptom.value}
                onChange={(value) => updateSymptom(symptom.id, { value })}
              />
              <Button
                variant="danger"
                onClick={() =>
                  onChange({
                    otherSymptoms: draft.otherSymptoms.filter(
                      (item) => item.id !== symptom.id,
                    ),
                  })
                }
              >
                Remove symptom
              </Button>
            </div>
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

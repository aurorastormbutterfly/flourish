"use client";

import { MIGRAINE_SYMPTOM_FLAGS } from "@/components/checkin/checkinOptions";
import { CheckboxField } from "@/components/form/FormFields";
import type { EpisodeDraft } from "@/lib/checkinDraft";
import styles from "../../CheckInForm.module.scss";

interface MigraineSymptomsFieldProps {
  withAura: boolean;
  nausea: boolean;
  vomiting: boolean;
  onChange: (patch: Partial<EpisodeDraft>) => void;
}

export function MigraineSymptomsField({
  withAura,
  nausea,
  vomiting,
  onChange,
}: MigraineSymptomsFieldProps) {
  const flagValues = { withAura, nausea, vomiting };

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Migraine symptoms</legend>
      <div className={styles.checkboxGroup}>
        {MIGRAINE_SYMPTOM_FLAGS.map((flag) => (
          <CheckboxField
            key={flag.key}
            label={flag.label}
            checked={flagValues[flag.key]}
            onChange={(checked) => onChange({ [flag.key]: checked })}
          />
        ))}
      </div>
    </fieldset>
  );
}

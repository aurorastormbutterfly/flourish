"use client";

import type { MigraineFlagKey } from "@/components/checkin/checkinOptions";
import { CheckboxField } from "@/components/form/FormFields";
import type { EpisodeDraft } from "@/lib/checkinDraft";
import styles from "../../CheckInForm.module.scss";

const MIGRAINE_SYMPTOM_FLAGS: ReadonlyArray<{
  key: MigraineFlagKey;
  label: string;
}> = [
  { key: "withAura", label: "With aura" },
  { key: "nausea", label: "Nausea" },
  { key: "vomiting", label: "Vomiting" },
];

interface MigraineSymptomsFieldProps {
  withAura: boolean;
  nausea: boolean;
  vomiting: boolean;
  visibleFlags?: ReadonlySet<MigraineFlagKey>;
  inline?: boolean;
  onChange: (patch: Partial<EpisodeDraft>) => void;
}

export function MigraineSymptomsField({
  withAura,
  nausea,
  vomiting,
  visibleFlags,
  inline = false,
  onChange,
}: MigraineSymptomsFieldProps) {
  const flagValues = { withAura, nausea, vomiting };
  const flagsToRender = visibleFlags
    ? MIGRAINE_SYMPTOM_FLAGS.filter((flag) => visibleFlags.has(flag.key))
    : MIGRAINE_SYMPTOM_FLAGS;

  if (flagsToRender.length === 0) {
    return null;
  }

  const checkboxes = flagsToRender.map((flag) => (
    <CheckboxField
      key={flag.key}
      label={flag.label}
      checked={flagValues[flag.key]}
      onChange={(checked) => onChange({ [flag.key]: checked })}
    />
  ));

  if (inline) {
    return <div className={styles.checkboxGroup}>{checkboxes}</div>;
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Migraine symptoms</legend>
      <div className={styles.checkboxGroup}>{checkboxes}</div>
    </fieldset>
  );
}

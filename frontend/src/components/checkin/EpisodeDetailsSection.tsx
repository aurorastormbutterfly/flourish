"use client";

import {
  HeadacheIntensityField,
  MedicationsListField,
  MigraineSymptomsField,
  OtherSymptomsListField,
  PainSeverityField,
} from "@/components/checkin/fields";
import type { EpisodeDraft } from "@/lib/checkinDraft";
import styles from "../CheckInForm.module.scss";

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

  return (
    <div className={styles.panel}>
      {!isMigraine && (
        <HeadacheIntensityField
          value={draft.headacheIntensity}
          onChange={(headacheIntensity) => onChange({ headacheIntensity })}
        />
      )}

      {isMigraine && (
        <>
          <PainSeverityField
            value={draft.painSeverity}
            onChange={(painSeverity) => onChange({ painSeverity })}
          />
          <MigraineSymptomsField
            withAura={draft.withAura}
            nausea={draft.nausea}
            vomiting={draft.vomiting}
            onChange={onChange}
          />
        </>
      )}

      <MedicationsListField
        isMigraine={isMigraine}
        medicationTaken={draft.medicationTaken}
        medications={draft.medications}
        durationHours={draft.durationHours}
        durationPreMedsHours={draft.durationPreMedsHours}
        durationPostMedsHours={draft.durationPostMedsHours}
        onChange={onChange}
      />

      {isMigraine && (
        <OtherSymptomsListField
          symptoms={draft.otherSymptoms}
          onChange={(otherSymptoms) => onChange({ otherSymptoms })}
        />
      )}
    </div>
  );
}

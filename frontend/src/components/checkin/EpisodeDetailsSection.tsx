"use client";

import { HeadacheIntensityField } from "@/components/checkin/fields/HeadacheIntensityField";
import { MedicationsListField } from "@/components/checkin/fields/MedicationsListField";
import { MigraineSymptomsField } from "@/components/checkin/fields/MigraineSymptomsField";
import { OtherSymptomsListField } from "@/components/checkin/fields/OtherSymptomsListField";
import { PainSeverityField } from "@/components/checkin/fields/PainSeverityField";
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

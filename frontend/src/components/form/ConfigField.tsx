"use client";

import type { DailyFieldConfig } from "@/components/checkin/checkinConfig";
import {
  CheckboxField,
  SelectField,
  TextField,
} from "@/components/form/FormFields";
import type { DailyLogDraft } from "@/lib/checkinDraft";

interface ConfigFieldProps {
  config: DailyFieldConfig;
  draft: DailyLogDraft;
  onChange: (patch: Partial<DailyLogDraft>) => void;
  idPrefix?: string;
}

export function ConfigField({
  config,
  draft,
  onChange,
  idPrefix = "",
}: ConfigFieldProps) {
  if (config.showWhen && !config.showWhen(draft)) {
    return null;
  }

  switch (config.kind) {
    case "number":
      return (
        <TextField
          id={`${idPrefix}${config.id}`}
          label={config.label}
          type="number"
          min={config.min}
          max={config.max}
          step={config.step}
          value={draft[config.key]}
          onChange={(nextValue) => onChange({ [config.key]: nextValue })}
        />
      );
    case "time":
      return (
        <TextField
          id={`${idPrefix}${config.id}`}
          label={config.label}
          type="time"
          value={draft[config.key]}
          onChange={(nextValue) => onChange({ [config.key]: nextValue })}
        />
      );
    case "select":
      return (
        <SelectField
          id={`${idPrefix}${config.id}`}
          label={config.label}
          value={draft[config.key]}
          options={config.options}
          placeholderOption={config.placeholderOption}
          onChange={(nextValue) => onChange({ [config.key]: nextValue })}
        />
      );
    case "checkbox":
      return (
        <CheckboxField
          label={config.label}
          checked={draft[config.key]}
          alignEnd={config.alignEnd}
          onChange={(checked) => onChange({ [config.key]: checked })}
        />
      );
  }
}

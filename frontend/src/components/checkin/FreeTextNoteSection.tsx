"use client";

import { useCallback } from "react";

import { Button, TextareaField } from "@/components/form/FormFields";
import { useSpeechDictation } from "@/lib/useSpeechDictation";
import styles from "./FreeTextNoteSection.module.scss";

interface FreeTextNoteSectionProps {
  noteText: string;
  isExtracting: boolean;
  extractionError: string | null;
  onNoteChange: (nextValue: string) => void;
  onExtract: () => void;
}

export function FreeTextNoteSection({
  noteText,
  isExtracting,
  extractionError,
  onNoteChange,
  onExtract,
}: FreeTextNoteSectionProps) {
  const handleDictatedTranscript = useCallback(
    (spokenText: string) => {
      const trimmedExisting = noteText.trim();
      const combined = trimmedExisting
        ? `${trimmedExisting} ${spokenText}`
        : spokenText;
      onNoteChange(combined);
    },
    [noteText, onNoteChange],
  );

  const {
    isSupported: isDictationSupported,
    isListening,
    error: dictationError,
    toggleListening,
    stopListening,
  } = useSpeechDictation(handleDictatedTranscript);

  function handleExtractClick() {
    if (isListening) {
      stopListening();
    }
    onExtract();
  }

  const visibleError = extractionError ?? dictationError;

  return (
    <div className={styles.section}>
      <TextareaField
        id="free-text-note"
        label="Describe your day in your own words"
        hint="Type or dictate a quick note and review only the details Flourish picks up before saving."
        placeholder="e.g. Bad migraine today, 7 out of 10 pain with nausea, 5.5 hours sleep, took sumatriptan 50mg..."
        value={noteText}
        disabled={isExtracting}
        onChange={onNoteChange}
      />

      <div className={styles.actions}>
        <Button
          type="button"
          variant="secondary"
          onClick={handleExtractClick}
          disabled={isExtracting || !noteText.trim()}
          aria-busy={isExtracting}
        >
          {isExtracting ? "Extracting..." : "Extract details"}
        </Button>

        {isDictationSupported && (
          <Button
            type="button"
            variant="secondary"
            aria-pressed={isListening}
            className={isListening ? styles.dictateActive : undefined}
            disabled={isExtracting}
            onClick={toggleListening}
          >
            {isListening ? "Stop dictating" : "Dictate note"}
          </Button>
        )}

        {isListening && (
          <p className={styles.listeningHint} aria-live="polite">
            Listening... click Stop dictating or say &ldquo;stop dictating&rdquo;
            when finished.
          </p>
        )}
      </div>

      {visibleError !== null && (
        <div className={styles.errorAlert} role="alert">
          {visibleError}
        </div>
      )}
    </div>
  );
}

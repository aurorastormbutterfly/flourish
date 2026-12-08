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

function MicrophoneIcon() {
  return (
    <svg
      className={styles.micIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="17" x2="12" y2="22" />
      <line x1="8" y1="22" x2="16" y2="22" />
    </svg>
  );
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
        label="Quick update"
        hint="Type or dictate anything as it happens, like a meal, run, sleep, or symptoms."
        placeholder="e.g. Just had porridge for breakfast, or 40 min moderate run, or migraine 7/10 with nausea..."
        value={noteText}
        disabled={isExtracting}
        onChange={onNoteChange}
      />

      <div className={styles.actions}>
        <Button
          type="button"
          variant="primary"
          onClick={handleExtractClick}
          disabled={isExtracting || !noteText.trim()}
          aria-busy={isExtracting}
        >
          {isExtracting ? "Reviewing..." : "Review & log"}
        </Button>

        {isDictationSupported && (
          <Button
            type="button"
            variant="secondary"
            aria-pressed={isListening}
            aria-label={isListening ? "Stop dictating" : "Dictate note"}
            className={`${styles.dictateButton} ${isListening ? styles.dictateActive : ""}`}
            disabled={isExtracting}
            onClick={toggleListening}
          >
            <MicrophoneIcon />
            <span>{isListening ? "Stop" : "Dictate"}</span>
          </Button>
        )}

        {isListening && (
          <p className={styles.listeningHint} aria-live="polite">
            Listening... tap Stop or say &ldquo;stop dictating&rdquo; when
            finished.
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

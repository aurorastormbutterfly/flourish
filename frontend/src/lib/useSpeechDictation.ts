"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal?: boolean;
  readonly [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const speechWindow = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return (
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition ??
    null
  );
}

const STOP_PHRASE_PATTERN = /\b(?:stop dictating|end note)\b[.!?]*$/i;

function stripStopPhrase(text: string): { cleaned: string; shouldStop: boolean } {
  if (!STOP_PHRASE_PATTERN.test(text)) {
    return { cleaned: text, shouldStop: false };
  }
  return {
    cleaned: text.replace(STOP_PHRASE_PATTERN, "").trim(),
    shouldStop: true,
  };
}

function describeSpeechError(errorCode: string): string {
  if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
    return "Microphone access was blocked. Allow microphone permission or type your note instead.";
  }
  if (errorCode === "no-speech") {
    return "No speech was detected. Try dictating again or type your note.";
  }
  return "Voice dictation could not complete. Please try again or type your note.";
}

export interface SpeechDictationState {
  isSupported: boolean;
  isListening: boolean;
  error: string | null;
  toggleListening: () => void;
  stopListening: () => void;
}

export function useSpeechDictation(
  onTranscript: (spokenText: string) => void,
): SpeechDictationState {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  useEffect(() => {
    setIsSupported(getSpeechRecognitionConstructor() !== null);
    return () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }

    const Constructor = getSpeechRecognitionConstructor();
    if (Constructor === null) {
      return;
    }

    setError(null);
    const recognition = new Constructor();
    recognition.lang = "en-GB";
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (
        let resultOffset = event.resultIndex;
        resultOffset < event.results.length;
        resultOffset += 1
      ) {
        const result = event.results[resultOffset];
        if (result?.isFinal === false) {
          continue;
        }
        const transcript = result?.[0]?.transcript?.trim();
        if (transcript) {
          parts.push(transcript);
        }
      }
      if (parts.length > 0) {
        const { cleaned, shouldStop } = stripStopPhrase(parts.join(" "));
        if (cleaned) {
          onTranscriptRef.current(cleaned);
        }
        if (shouldStop) {
          stopListening();
        }
      }
    };

    recognition.onerror = (event) => {
      setError(describeSpeechError(event.error));
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setError("Could not start voice dictation. Please try again.");
      setIsListening(false);
      recognitionRef.current = null;
    }
  }, [isListening, stopListening]);

  return {
    isSupported,
    isListening,
    error,
    toggleListening,
    stopListening,
  };
}

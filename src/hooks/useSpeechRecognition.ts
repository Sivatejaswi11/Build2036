import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechErrorKey =
  | 'unsupported'
  | 'permission-denied'
  | 'no-speech'
  | 'no-microphone'
  | 'network'
  | 'unknown';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapSpeechError(errorCode: string): SpeechErrorKey {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission-denied';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'no-microphone';
    case 'network':
      return 'network';
    default:
      return 'unknown';
  }
}

export interface UseSpeechRecognitionOptions {
  lang: string;
  onTranscriptChange: (fullTranscript: string, interimTranscript: string) => void;
}

export interface UseSpeechRecognitionReturn {
  isSupported: boolean;
  isListening: boolean;
  interimTranscript: string;
  error: SpeechErrorKey | null;
  startListening: (existingText?: string) => void;
  stopListening: () => void;
  abortListening: () => void;
  clearError: () => void;
}

export function useSpeechRecognition({
  lang,
  onTranscriptChange,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionReturn {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionConstructor()));
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<SpeechErrorKey | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const prefixTextRef = useRef<string>('');
  const onTranscriptRef = useRef(onTranscriptChange);
  const manuallyAbortedRef = useRef(false);

  useEffect(() => {
    onTranscriptRef.current = onTranscriptChange;
  }, [onTranscriptChange]);

  const cleanupRecognition = useCallback((abort = true) => {
    const active = recognitionRef.current;
    if (!active) return;
    active.onstart = null;
    active.onresult = null;
    active.onerror = null;
    active.onend = null;
    if (abort) {
      manuallyAbortedRef.current = true;
      try {
        active.abort();
      } catch {
        // Ignore if already stopped
      }
    }
    recognitionRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecognition(true);
    };
  }, [cleanupRecognition]);

  const stopListening = useCallback(() => {
    const active = recognitionRef.current;
    if (!active) {
      setIsListening(false);
      setInterimTranscript('');
      return;
    }
    try {
      active.stop();
    } catch {
      cleanupRecognition(true);
      setIsListening(false);
      setInterimTranscript('');
    }
  }, [cleanupRecognition]);

  const abortListening = useCallback(() => {
    cleanupRecognition(true);
    setIsListening(false);
    setInterimTranscript('');
  }, [cleanupRecognition]);

  const startListening = useCallback(
    (existingText = '') => {
      setError(null);
      setInterimTranscript('');

      const SpeechRec = getSpeechRecognitionConstructor();
      if (!SpeechRec) {
        setError('unsupported');
        return;
      }

      if (recognitionRef.current) {
        cleanupRecognition(true);
      }

      prefixTextRef.current = existingText.trim();
      manuallyAbortedRef.current = false;

      try {
        const recognition = new SpeechRec();
        recognition.lang = lang;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event) => {
          const finalParts: string[] = [];
          const interimParts: string[] = [];

          for (let i = 0; i < event.results.length; i += 1) {
            const result = event.results[i];
            const transcript = result?.[0]?.transcript?.trim();
            if (!transcript) continue;
            if (result.isFinal) {
              finalParts.push(transcript);
            } else {
              interimParts.push(transcript);
            }
          }

          const finalText = finalParts.join(' ').trim();
          const interimText = interimParts.join(' ').trim();
          const combined = [prefixTextRef.current, finalText, interimText]
            .filter(Boolean)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();

          setInterimTranscript(interimText);
          onTranscriptRef.current(combined, interimText);
        };

        recognition.onerror = (event) => {
          if (event.error === 'aborted' && manuallyAbortedRef.current) {
            return;
          }
          setError(mapSpeechError(event.error));
          setIsListening(false);
          setInterimTranscript('');
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          setIsListening(false);
          setInterimTranscript('');
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
      } catch {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
        setError('unsupported');
      }
    },
    [cleanupRecognition, lang],
  );

  // If the user switches voice language while recording, cleanly stop so the new language takes effect on next tap
  useEffect(() => {
    if (recognitionRef.current && isListening) {
      stopListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    isSupported,
    isListening,
    interimTranscript,
    error,
    startListening,
    stopListening,
    abortListening,
    clearError,
  };
}

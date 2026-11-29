import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, SpeechLocale } from '../types/contract';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
}

export interface UseSpeechResult {
  sttSupported: boolean;
  ttsSupported: boolean;
  listening: boolean;
  speaking: boolean;
  transcript: string;
  sttError: string | null;
  startListening: () => void;
  stopListening: () => void;
  speak: (text: string) => void;
  stopSpeaking: () => void;
  resetTranscript: () => void;
}

const SPEECH_LOCALE_MAP: Record<LanguageCode, SpeechLocale> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function isTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function selectMatchingVoice(
  voices: SpeechSynthesisVoice[],
  targetLocale: SpeechLocale,
  language: LanguageCode
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const targetLower = targetLocale.toLowerCase();
  const langLower = language.toLowerCase();

  const exactMatches = voices.filter(
    (voice) => voice.lang.replace(/_/g, '-').toLowerCase() === targetLower
  );
  if (exactMatches.length > 0) {
    return exactMatches.find((voice) => voice.localService) ?? exactMatches[0];
  }

  const prefixMatches = voices.filter((voice) => {
    const norm = voice.lang.replace(/_/g, '-').toLowerCase();
    return norm === langLower || norm.startsWith(`${langLower}-`);
  });
  if (prefixMatches.length > 0) {
    return prefixMatches.find((voice) => voice.localService) ?? prefixMatches[0];
  }

  return null;
}

function mapRecognitionError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'mic_denied';
    case 'network':
      return 'network_error';
    case 'no-speech':
      return 'no_speech';
    case 'audio-capture':
      return 'audio_capture';
    default:
      return 'generic';
  }
}

export function useSpeech(language: LanguageCode): UseSpeechResult {
  const sttSupported = getSpeechRecognitionConstructor() !== null;
  const ttsSupported = isTtsSupported();

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [sttError, setSttError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const manualStopRef = useRef(false);
  const mountedRef = useRef(true);

  const targetLocale = SPEECH_LOCALE_MAP[language] ?? 'en-IN';

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore teardown errors
        }
        recognitionRef.current = null;
      }
      if (isTtsSupported()) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore teardown errors
        }
      }
      utteranceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ttsSupported) return;

    const loadVoices = (): void => {
      try {
        voicesRef.current = window.speechSynthesis.getVoices();
      } catch {
        voicesRef.current = [];
      }
    };

    loadVoices();

    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', loadVoices);
      return () => {
        synth.removeEventListener('voiceschanged', loadVoices);
      };
    }

    return undefined;
  }, [ttsSupported]);

  const stopSpeaking = useCallback(() => {
    if (isTtsSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser synthesis cancel failure
      }
    }
    utteranceRef.current = null;
    if (mountedRef.current) {
      setSpeaking(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if recognition already ended
      }
    }
    if (mountedRef.current) {
      setListening(false);
    }
  }, []);

  // Ensure active recognition aborts cleanly if the farmer switches language mid-session.
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        manualStopRef.current = true;
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors
        }
        recognitionRef.current = null;
        queueMicrotask(() => {
          if (mountedRef.current) {
            setListening(false);
          }
        });
      }
    };
  }, [language]);

  const startListening = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      if (mountedRef.current) {
        setSttError('unsupported');
        setListening(false);
      }
      return;
    }

    stopSpeaking();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore previous instance abort errors
      }
      recognitionRef.current = null;
    }

    manualStopRef.current = false;
    setSttError(null);
    setTranscript('');

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = targetLocale;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (!mountedRef.current) return;
        setListening(true);
        setSttError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (!mountedRef.current) return;
        const segments: string[] = [];
        const len = event.results?.length ?? 0;
        for (let i = 0; i < len; i += 1) {
          const piece = event.results[i]?.[0]?.transcript;
          if (piece) {
            segments.push(piece);
          }
        }
        const combined = segments.join(' ').replace(/\s+/g, ' ').trim();
        setTranscript(combined);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (!mountedRef.current) return;
        if (event.error === 'aborted' && manualStopRef.current) {
          setListening(false);
          return;
        }
        setSttError(mapRecognitionError(event.error));
        setListening(false);
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        if (mountedRef.current) {
          setListening(false);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      recognitionRef.current = null;
      if (mountedRef.current) {
        const isPermissionErr =
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'SecurityError');
        setSttError(isPermissionErr ? 'mic_denied' : 'generic');
        setListening(false);
      }
    }
  }, [stopSpeaking, targetLocale]);

  const speak = useCallback(
    (text: string) => {
      const cleanText = text.trim();
      if (!cleanText || !isTtsSupported()) {
        return;
      }

      if (recognitionRef.current) {
        stopListening();
      }

      try {
        const synth = window.speechSynthesis;
        synth.cancel();

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = targetLocale;
        utterance.rate = 0.95;
        utterance.pitch = 1;

        const currentVoices =
          voicesRef.current.length > 0 ? voicesRef.current : synth.getVoices();
        if (currentVoices.length > 0) {
          voicesRef.current = currentVoices;
          const matchedVoice = selectMatchingVoice(currentVoices, targetLocale, language);
          if (matchedVoice) {
            utterance.voice = matchedVoice;
          }
        }

        utterance.onstart = () => {
          if (mountedRef.current && utteranceRef.current === utterance) {
            setSpeaking(true);
          }
        };

        utterance.onend = () => {
          if (utteranceRef.current === utterance) {
            utteranceRef.current = null;
          }
          if (mountedRef.current) {
            setSpeaking(false);
          }
        };

        utterance.onerror = () => {
          if (utteranceRef.current === utterance) {
            utteranceRef.current = null;
          }
          if (mountedRef.current) {
            setSpeaking(false);
          }
        };

        utteranceRef.current = utterance;
        synth.speak(utterance);
        if (mountedRef.current) {
          setSpeaking(true);
        }
      } catch {
        utteranceRef.current = null;
        if (mountedRef.current) {
          setSpeaking(false);
        }
      }
    },
    [language, stopListening, targetLocale]
  );

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setSttError(null);
  }, []);

  return {
    sttSupported,
    ttsSupported,
    listening,
    speaking,
    transcript,
    sttError,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    resetTranscript,
  };
}

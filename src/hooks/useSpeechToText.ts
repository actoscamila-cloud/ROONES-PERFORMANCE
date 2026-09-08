import { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import { triggerHaptic } from '../utils/haptics';

interface UseSpeechToTextOptions {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  onFinalResult?: (text: string) => void;
}

interface UseSpeechToTextReturn {
  isSupported: boolean;
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
  error: string | null;
}

/**
 * Removes duplicate stutter words or immediate phrase repetitions that can happen
 * when mobile browsers emit duplicated recognition hypotheses or microphone echo.
 */
function cleanAndDeduplicate(text: string): string {
  if (!text) return '';
  let normalized = text.replace(/\s+/g, ' ').trim();
  
  // Remove immediate single-word repetitions (e.g. "Boa Boa Boa tarde" -> "Boa tarde")
  normalized = normalized.replace(/\b(\p{L}+)(\s+\1\b)+/giu, '$1');

  // Remove immediate multi-word phrase repetitions (e.g. "Boa tarde Boa tarde" -> "Boa tarde")
  normalized = normalized.replace(/(\b\p{L}+(?:\s+\p{L}+){1,4}\b)\s+\1\b/giu, '$1');

  return normalized;
}

export function useSpeechToText(options: UseSpeechToTextOptions = {}): UseSpeechToTextReturn {
  const {
    lang = 'pt-BR',
    continuous = true,
    interimResults = true,
    onFinalResult,
  } = options;

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const isManuallyStoppedRef = useRef(false);
  const isListeningRef = useRef(false);
  const accumulatedSessionsRef = useRef('');
  const currentSessionFinalRef = useRef('');
  const lastNotifiedFinalRef = useRef('');

  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const stopListening = useCallback(() => {
    isManuallyStoppedRef.current = true;
    isListeningRef.current = false;
    triggerHaptic('light');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        console.warn('SpeechRecognition stop error:', err);
      }
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const resetTranscript = useCallback(() => {
    accumulatedSessionsRef.current = '';
    currentSessionFinalRef.current = '';
    lastNotifiedFinalRef.current = '';
    setTranscript('');
    setInterimTranscript('');
    setError(null);
  }, []);

  const startListening = useCallback(() => {
    if (!isSupported) {
      toast.error('Seu navegador não suporta reconhecimento de fala por voz.');
      return;
    }

    triggerHaptic('medium');

    // Stop any existing instance cleanly
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    isManuallyStoppedRef.current = false;
    isListeningRef.current = true;
    accumulatedSessionsRef.current = '';
    currentSessionFinalRef.current = '';
    lastNotifiedFinalRef.current = '';
    setTranscript('');
    setInterimTranscript('');
    setError(null);

    try {
      const SpeechRecognitionConstructor =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognitionConstructor();

      recognition.lang = lang;
      recognition.continuous = continuous;
      recognition.interimResults = interimResults;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        isListeningRef.current = true;
      };

      recognition.onresult = (event: any) => {
        // In the Web Speech API, event.results contains the complete list of results
        // for the current active recognition session from 0 to results.length - 1.
        // Looping from 0 and taking all isFinal items gives the full finalized transcript so far,
        // preventing the classic Android bug of event.resultIndex being 0 and re-concatenating previous words!
        let sessionFinal = '';
        let sessionInterim = '';

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (!res || !res[0]) continue;
          const text = res[0].transcript || '';
          if (res.isFinal) {
            sessionFinal += text + ' ';
          } else {
            sessionInterim += text;
          }
        }

        currentSessionFinalRef.current = sessionFinal;

        const combinedFinal = (accumulatedSessionsRef.current + ' ' + sessionFinal).trim();
        const cleanedFinal = cleanAndDeduplicate(combinedFinal);
        const cleanedInterim = cleanAndDeduplicate(sessionInterim);

        setTranscript(cleanedFinal);
        setInterimTranscript(cleanedInterim);

        if (cleanedFinal && cleanedFinal !== lastNotifiedFinalRef.current) {
          lastNotifiedFinalRef.current = cleanedFinal;
          triggerHaptic('light');
          if (onFinalResult) {
            onFinalResult(cleanedFinal);
          }
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setError('Permissão de microfone negada. Permita o acesso nas configurações do navegador.');
          toast.error('Permissão de microfone necessária para falar por voz.');
        } else if (event.error === 'no-speech') {
          // Normal timeout if user paused talking
        } else if (event.error !== 'aborted') {
          setError(`Erro no reconhecimento: ${event.error}`);
        }
        setIsListening(false);
        isListeningRef.current = false;
      };

      recognition.onend = () => {
        // Commit session transcript
        if (currentSessionFinalRef.current) {
          accumulatedSessionsRef.current = (
            accumulatedSessionsRef.current + ' ' + currentSessionFinalRef.current
          ).trim();
          currentSessionFinalRef.current = '';
        }
        setInterimTranscript('');

        // If stopped by browser due to silence, but user hasn't pressed stop and continuous is desired:
        if (!isManuallyStoppedRef.current && continuous && isListeningRef.current) {
          try {
            recognition.start();
            return;
          } catch {
            // Fallback: stop listening if unable to restart
          }
        }

        setIsListening(false);
        isListeningRef.current = false;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error('Failed to start speech recognition:', err);
      setError(err?.message || 'Falha ao iniciar microfone.');
      setIsListening(false);
      isListeningRef.current = false;
    }
  }, [isSupported, lang, continuous, interimResults, onFinalResult]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    interimTranscript,
    startListening,
    stopListening,
    resetTranscript,
    error,
  };
}

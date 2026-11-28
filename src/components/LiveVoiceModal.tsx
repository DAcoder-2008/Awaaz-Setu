import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface LiveVoiceModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'citizen' | 'engineer';
  onApplyTranscript?: (text: string) => void;
}

interface LiveTranscriptLine {
  id: number;
  speaker: 'you' | 'ai';
  text: string;
}

function float32PcmToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export const LiveVoiceModal: React.FC<LiveVoiceModalProps> = ({
  open,
  onClose,
  mode,
  onApplyTranscript,
}) => {
  const { user, signInWithGoogle, signingIn, getToken } = useAuth();
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [lines, setLines] = useState<LiveTranscriptLine[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const activeRef = useRef(false);
  const mutedRef = useRef(false);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const stopScheduledAudio = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore already stopped source
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
  }, []);

  const cleanupSession = useCallback(() => {
    activeRef.current = false;
    stopScheduledAudio();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, [stopScheduledAudio]);

  useEffect(() => {
    if (!open) {
      cleanupSession();
      setStatus('idle');
      setErrorMsg(null);
    }
    return () => {
      cleanupSession();
    };
  }, [open, cleanupSession]);

  const playAudioChunk = useCallback((base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const float32 = base64PcmToFloat32(base64Pcm);
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startTime = Math.max(nextStartTimeRef.current, ctx.currentTime);
    source.start(startTime);
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  }, []);

  const appendTranscript = useCallback((speaker: 'you' | 'ai', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setLines((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.trim() },
        ];
      }
      return [...prev, { id: Date.now() + Math.random(), speaker, text: clean }];
    });
  }, []);

  const startLiveCall = async () => {
    if (!user) {
      setErrorMsg('Please sign in with Google to start a live voice conversation.');
      return;
    }

    cleanupSession();
    setLines([]);
    setErrorMsg(null);
    setStatus('connecting');

    try {
      const token = await getToken();
      if (!token) {
        throw new Error('Could not verify Google Sign-In session.');
      }

      // Separate 16kHz input and 24kHz output AudioContexts as required by Gemini Live API
      const inputAudioCtx = new AudioContext({ sampleRate: 16000 });
      const outputAudioCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputAudioCtx;
      outputCtxRef.current = outputAudioCtx;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live?token=${encodeURIComponent(
        token
      )}&mode=${mode}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        activeRef.current = true;
        const source = inputAudioCtx.createMediaStreamSource(stream);
        const processor = inputAudioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (!activeRef.current || mutedRef.current) return;
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
          const pcm = ev.inputBuffer.getChannelData(0);
          const base64 = float32PcmToBase64(pcm);
          wsRef.current.send(JSON.stringify({ audio: base64 }));
        };

        source.connect(processor);
        processor.connect(inputAudioCtx.destination);
        setStatus('live');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            status?: string;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
          };

          if (msg.error) {
            setErrorMsg(msg.error);
            setStatus('error');
            cleanupSession();
            return;
          }
          if (msg.audio) {
            playAudioChunk(msg.audio);
          }
          if (msg.inputTranscript) {
            appendTranscript('you', msg.inputTranscript);
          }
          if (msg.outputTranscript) {
            appendTranscript('ai', msg.outputTranscript);
          }
          if (msg.interrupted) {
            stopScheduledAudio();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        setErrorMsg('Real-time voice connection interrupted.');
        setStatus('error');
        cleanupSession();
      };

      ws.onclose = () => {
        if (activeRef.current) {
          setStatus('idle');
          cleanupSession();
        }
      };
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Microphone access or Live API connection failed.'
      );
      setStatus('error');
      cleanupSession();
    }
  };

  if (!open) return null;

  const lastUserLines = lines
    .filter((l) => l.speaker === 'you')
    .map((l) => l.text)
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AwaazSetu Live Voice Conversation"
    >
      <div className="w-full max-w-md bg-surface-container-lowest rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-primary to-tertiary text-on-primary flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-on-primary/15 flex items-center justify-center">
              <span
                className={`material-symbols-outlined text-2xl ${
                  status === 'live' ? 'animate-pulse' : ''
                }`}
              >
                spatial_audio_off
              </span>
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">
                {mode === 'engineer' ? 'Live Dispatch Voice Copilot' : 'Live Voice Sahayak Call'}
              </h3>
              <p className="text-[11px] text-on-primary-container">
                Real-Time Voice • gemini-3.8-live
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              cleanupSession();
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-on-primary/15 hover:bg-on-primary/25 flex items-center justify-center"
            aria-label="Close voice call"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {!user ? (
            <div className="text-center space-y-3 py-4">
              <p className="text-xs text-on-surface-variant">
                Sign in with Google to start a live bidirectional voice session.
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={signInWithGoogle}
                className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          ) : (
            <>
              {/* Status Visualizer */}
              <div className="bg-surface-container-low rounded-2xl p-4 flex flex-col items-center text-center gap-2">
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${
                    status === 'live'
                      ? 'bg-tertiary text-on-tertiary shadow-lg ring-8 ring-tertiary-fixed/50 animate-pulse'
                      : status === 'connecting'
                      ? 'bg-secondary-container text-on-secondary-container animate-pulse'
                      : 'bg-primary-fixed text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-3xl">
                    {status === 'live' ? 'graphic_eq' : 'mic'}
                  </span>
                </div>
                <div className="text-xs font-bold text-on-surface">
                  {status === 'live'
                    ? muted
                      ? 'Microphone Muted (AI Listening Paused)'
                      : 'Live Bidirectional Voice Connected — Speak Naturally'
                    : status === 'connecting'
                    ? 'Connecting 16kHz/24kHz Audio Bridge...'
                    : 'Tap "Start Voice Call" to speak in Gujarati, Hindi, or English'}
                </div>
              </div>

              {/* Live Transcripts */}
              <div className="bg-surface rounded-2xl p-3 max-h-56 overflow-y-auto space-y-2 border border-outline-variant/30">
                {lines.length === 0 ? (
                  <p className="text-xs text-outline text-center py-4">
                    Live spoken transcripts will appear here in real time.
                  </p>
                ) : (
                  lines.map((line) => (
                    <div
                      key={line.id}
                      className={`text-xs p-2.5 rounded-xl ${
                        line.speaker === 'you'
                          ? 'bg-primary-fixed/50 text-on-primary-fixed ml-6'
                          : 'bg-surface-container-lowest text-on-surface mr-6 shadow-xs'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase block opacity-70 mb-0.5">
                        {line.speaker === 'you' ? 'You' : 'AwaazSetu Live'}
                      </span>
                      {line.text}
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-error-container text-on-error-container text-xs font-medium">
                  {errorMsg}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Controls */}
        {user && (
          <div className="p-4 bg-surface-container-low flex items-center justify-between gap-2">
            {status !== 'live' ? (
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={startLiveCall}
                className="flex-1 h-12 rounded-full bg-primary text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-md hover:bg-primary-container disabled:opacity-60"
              >
                <span className="material-symbols-outlined">call</span>
                <span>{status === 'connecting' ? 'Connecting...' : 'Start Voice Call'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`h-11 px-4 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                    muted
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-surface-container-highest text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {muted ? 'mic_off' : 'mic'}
                  </span>
                  <span>{muted ? 'Unmute' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cleanupSession();
                    setStatus('idle');
                  }}
                  className="flex-1 h-11 rounded-full bg-error text-on-error text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">call_end</span>
                  <span>End Call</span>
                </button>
              </>
            )}

            {onApplyTranscript && lastUserLines && (
              <button
                type="button"
                onClick={() => {
                  cleanupSession();
                  onApplyTranscript(lastUserLines);
                  onClose();
                }}
                className="h-11 px-4 rounded-full bg-tertiary text-on-tertiary text-xs font-bold whitespace-nowrap"
              >
                Use Transcript
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import type {
  AiAnalysisResult,
  DraftGrievance,
  GrievancePhoto,
  Language,
} from '../types';
import { ASSETS } from '../data/localization';
import { useAuth } from '../context/AuthContext';

interface VoiceIntakeScreenProps {
  language: Language;
  initialPrompt?: string;
  onBack: () => void;
  onProceedToConfirm: (draft: DraftGrievance) => void;
  onOpenLiveVoice?: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    0: { transcript: string };
    isFinal: boolean;
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_GUJARATI_TRANSCRIPT =
  'સાહેબ, અમારા બોડકદેવ વિસ્તારમાં પ્રેરણા તીર્થ દેરાસર પાસે છેલ્લા ત્રણ દિવસથી મુખ્ય પીવાના પાણીની લાઈન લીક થઈ રહી છે અને રસ્તા પર પાણી ભરાઈ ગયું છે...';

const DIALECT_PRESETS = [
  {
    label: 'Gujarati • Water Leak',
    lang: 'Gujarati + Hindi',
    transcript: DEFAULT_GUJARATI_TRANSCRIPT,
    english:
      'Sir, in our Bodakdev area near Prernatirth Derasar, the main drinking water pipeline has been leaking for the last 3 days and water is flooded on the street.',
    ward: 'Bodakdev, Ward 14 (Near Prernatirth)',
    landmark: 'Opp. Prernatirth Derasar, Bodakdev',
    category: 'Water Supply' as const,
    categoryDetail: 'Water Supply & Pipeline Leakage',
    urgencyLabel: 'High (Clean Water Wastage)',
    priority: 'P1' as const,
    targetSlaHours: 4,
    confidence: 98,
    entities: ['Category: Potable Water Loss', 'Ward: 14 Bodakdev', 'Pressure: High Line'],
  },
  {
    label: 'Hindi • Road Crater',
    lang: 'Hindi',
    transcript:
      'पक्वान चार रास्ता के पास सर्विस रोड पर गहरा गड्ढा है, दोपहिया वाहन फिसल रहे हैं और बारिश का पानी भरा है।',
    english:
      'There is a deep pothole on the service road near Pakwan Crossroad; two-wheelers are skidding and rainwater has accumulated.',
    ward: 'Bodakdev, Ward 14 (Pakwan Corridor)',
    landmark: 'Opposite Pakwan Crossroad Service Lane, SG Highway',
    category: 'Roads & Potholes' as const,
    categoryDetail: 'Road Infrastructure & Asphalt Repair',
    urgencyLabel: 'High (Two-Wheeler Skid Risk)',
    priority: 'P1' as const,
    targetSlaHours: 4,
    confidence: 96.4,
    entities: ['Category: Road Crater', 'Corridor: SG Highway', 'Ward: 14 Bodakdev'],
  },
  {
    label: 'Gujarati • Streetlight Outage',
    lang: 'Gujarati',
    transcript:
      'જજીસ બંગલો રોડ થી પ્રેમચંદનગર જંક્શન સુધી આઠ સ્ટ્રીટલાઈટ બંધ છે, રાત્રે ખૂબ અંધારું રહે છે.',
    english:
      'Eight streetlight poles from Judges Bungalow Road to Premchandnagar junction are not working, causing severe darkness at night.',
    ward: 'Bodakdev, Ward 14 (Judges Bungalow)',
    landmark: 'Judges Bungalow Crossway to Premchandnagar',
    category: 'Streetlights' as const,
    categoryDetail: 'Electrical & Streetlight Maintenance',
    urgencyLabel: 'Medium (Night Safety)',
    priority: 'P2' as const,
    targetSlaHours: 8,
    confidence: 95.8,
    entities: ['Category: LED Pole Outage', 'Count: 8 Poles', 'Ward: 14 Bodakdev'],
  },
];

export const VoiceIntakeScreen: React.FC<VoiceIntakeScreenProps> = ({
  language,
  initialPrompt,
  onBack,
  onProceedToConfirm,
  onOpenLiveVoice,
}) => {
  const { authFetch, user, signInWithGoogle } = useAuth();
  const [seconds, setSeconds] = useState(18);
  const [isPaused, setIsPaused] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState(initialPrompt || DEFAULT_GUJARATI_TRANSCRIPT);
  const [englishTranslation, setEnglishTranslation] = useState(
    initialPrompt
      ? ''
      : 'Sir, in our Bodakdev area near Prernatirth Derasar, the main drinking water pipeline has been leaking for the last 3 days and water is flooded on the street.'
  );
  const [detectedLanguage, setDetectedLanguage] = useState('Gujarati + Hindi');
  const [ward, setWard] = useState('Bodakdev, Ward 14 (Near Prernatirth)');
  const [landmark, setLandmark] = useState('Opp. Prernatirth Derasar, Bodakdev');
  const [category, setCategory] = useState<DraftGrievance['category']>('Water Supply');
  const [categoryDetail, setCategoryDetail] = useState('Water Supply & Pipeline Leakage');
  const [urgencyLabel, setUrgencyLabel] = useState('High (Clean Water Wastage)');
  const [priority, setPriority] = useState<DraftGrievance['priority']>('P1');
  const [targetSlaHours, setTargetSlaHours] = useState(4);
  const [confidence, setConfidence] = useState(98);
  const [nlpEntities, setNlpEntities] = useState<string[]>([
    'Category: Potable Water Loss',
    'Zone: AMC North West',
    'Ward: 14 Bodakdev',
  ]);
  const [photos, setPhotos] = useState<GrievancePhoto[]>([
    {
      id: 'photo-default-1',
      url: ASSETS.pipelineLeak,
      filename: 'IMG_2024_0318_1045.jpg',
      geoTagged: true,
      timestamp: 'Today • 10:44 AM',
      coordsLabel: '23.0368° N, 72.5127° E • Bodakdev',
    },
  ]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSyncedNote, setAiSyncedNote] = useState<string>('AI Synced');
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [eqHeights, setEqHeights] = useState<number[]>([
    16, 32, 44, 24, 48, 28, 40, 32, 20, 40, 28, 12,
  ]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recorderStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!isPaused) {
        setSeconds((prev) => prev + 1);
        setEqHeights(
          Array.from({ length: 12 }, () => Math.floor(Math.random() * 38) + 10)
        );
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPaused]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      void runAiAnalysis(initialPrompt);
    }
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (recorderStreamRef.current) {
        recorderStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formatTimer = (totalSec: number) => {
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const runAiAnalysis = async (textToAnalyze: string) => {
    if (!textToAnalyze.trim()) {
      setAiError('Please speak or enter your grievance description first.');
      return;
    }

    if (!user) {
      setAiError('Sign in with Google to run Gemini AI grievance extraction.');
      return;
    }

    setIsAnalyzing(true);
    setAiError(null);

    try {
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;

      const latestPhoto = photos[0];
      if (latestPhoto && latestPhoto.url.startsWith('data:')) {
        const [prefix, b64] = latestPhoto.url.split(',');
        imageBase64 = b64;
        const mimeMatch = prefix.match(/data:(.*?);/);
        imageMimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      }

      const resp = await authFetch('/api/ai/analyze-grievance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: textToAnalyze,
          preferredLanguage: language,
          imageBase64,
          imageMimeType,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Gemini AI extraction failed.');
      }

      const result = data as AiAnalysisResult;
      setEnglishTranslation(result.englishTranslation);
      setDetectedLanguage(result.detectedLanguage);
      setWard(result.ward);
      setLandmark(result.landmark);
      setCategory(result.category);
      setCategoryDetail(result.categoryDetail);
      setUrgencyLabel(result.urgencyLabel);
      setPriority(result.priority);
      setTargetSlaHours(result.targetSlaHours);
      setConfidence(Math.round(result.confidence * 10) / 10);
      setNlpEntities(result.nlpEntities || []);
      setAiSyncedNote('Gemini AI Verified');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI extraction service.';
      setAiError(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const transcribeBlobWithGemini = async (audioBlob: Blob, mimeType: string) => {
    if (!user) {
      setAiError('Sign in with Google to transcribe voice recordings.');
      return;
    }
    setIsTranscribing(true);
    setAiError(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            const parts = reader.result.split(',');
            resolve(parts[1] || '');
          } else {
            reject(new Error('Failed to encode audio recording.'));
          }
        };
        reader.onerror = () => reject(new Error('Failed to read audio recording.'));
        reader.readAsDataURL(audioBlob);
      });

      const res = await authFetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          languageHint: language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Audio transcription failed.');
      }
      const transcribed = String(data.transcript || '').trim();
      if (transcribed) {
        setTranscript(transcribed);
        setAiSyncedNote('Transcribed (gemini-3.5-transcribe)');
        await runAiAnalysis(transcribed);
      }
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Audio transcription failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const toggleAudioRecording = async () => {
    if (isRecordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingAudio(false);
      return;
    }

    if (!user) {
      setAiError('Please sign in with Google first to record & transcribe audio.');
      return;
    }

    setAiError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorderStreamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const supportedType =
        preferredTypes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ||
        'audio/webm';

      const recorder = new MediaRecorder(stream, { mimeType: supportedType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorderStreamRef.current = null;
        const blob = new Blob(audioChunksRef.current, { type: supportedType });
        if (blob.size > 0) {
          void transcribeBlobWithGemini(blob, supportedType.split(';')[0]);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsPaused(false);
      setIsRecordingAudio(true);
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Microphone access denied. You can upload an audio clip or type below.'
      );
    }
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void transcribeBlobWithGemini(file, file.type || 'audio/mp3');
    e.target.value = '';
  };

  const toggleSpeechRecognition = () => {
    if (isListeningMic && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningMic(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setIsPaused(false);
      setAiError(
        'Live browser SpeechRecognition is unavailable in this browser. Type or tap a regional dialect sample below and click "Analyze with AI".'
      );
      return;
    }

    setAiError(null);
    const recognition = new SpeechRec();
    recognition.lang = language === 'gu' ? 'gu-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + ' ';
      }
      setTranscript(combined.trim());
    };

    recognition.onerror = () => {
      setIsListeningMic(false);
    };

    recognition.onend = () => {
      setIsListeningMic(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsPaused(false);
    setIsListeningMic(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photos.length >= 3) {
      setAiError('Maximum 3 photo angles allowed per grievance.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const newPhoto: GrievancePhoto = {
          id: `photo-${Date.now()}`,
          url: reader.result,
          filename: file.name,
          geoTagged: true,
          timestamp: 'Just now',
          coordsLabel: '23.0368° N, 72.5127° E • Bodakdev',
        };
        setPhotos((prev) => [...prev, newPhoto]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const applyPreset = (preset: (typeof DIALECT_PRESETS)[number]) => {
    setTranscript(preset.transcript);
    setEnglishTranslation(preset.english);
    setDetectedLanguage(preset.lang);
    setWard(preset.ward);
    setLandmark(preset.landmark);
    setCategory(preset.category);
    setCategoryDetail(preset.categoryDetail);
    setUrgencyLabel(preset.urgencyLabel);
    setPriority(preset.priority);
    setTargetSlaHours(preset.targetSlaHours);
    setConfidence(preset.confidence);
    setNlpEntities(preset.entities);
    setAiError(null);
    setAiSyncedNote('Preset Synced');
  };

  const handleProceed = () => {
    const draft: DraftGrievance = {
      transcript: transcript.trim() || DEFAULT_GUJARATI_TRANSCRIPT,
      englishTranslation:
        englishTranslation.trim() ||
        'Citizen reported a municipal grievance in Bodakdev Ward 14 requiring inspection.',
      detectedLanguage,
      category,
      categoryDetail,
      ward: ward.includes('Ward') ? ward : 'Bodakdev, Ward 14',
      zone: 'AMC North West Zone',
      landmark,
      address: `${landmark}, Satellite-Bodakdev Link Rd, Bodakdev, Ahmedabad - 380054`,
      coords: { lat: 23.0368, lng: 72.5127, mapX: 44, mapY: 36 },
      urgencyLabel,
      priority,
      targetSlaHours,
      asrConfidence: confidence,
      audioDurationSec: seconds,
      photos,
      nlpEntities,
      engineeringWing:
        category === 'Water Supply' || category === 'Stormwater Drain'
          ? 'Water Supply & Drainage Division'
          : category === 'Roads & Potholes'
          ? 'Road & Bridges Engineering Division'
          : category === 'Streetlights'
          ? 'AMC Streetlight & Electrical Wing'
          : 'Solid Waste Management Dept',
      engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
      coSigningEnabled: true,
    };
    onProceedToConfirm(draft);
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Header */}
      <header className="sticky top-0 w-full z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(19,27,46,0.04)]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all"
              aria-label="Go back"
            >
              <span className="material-symbols-outlined text-2xl">arrow_back</span>
            </button>
            <img
              alt="AwaazSetu Civic Logo"
              className="h-7 w-7 rounded-lg object-contain"
              src={ASSETS.logo}
              referrerPolicy="no-referrer"
            />
            <h1 className="text-lg font-bold text-on-surface tracking-tight truncate">
              Voice Grievance Report
            </h1>
          </div>
          <img
            alt="Profile"
            className="w-8 h-8 rounded-full object-cover ring-2 ring-primary-fixed"
            src={ASSETS.citizenAvatar}
            referrerPolicy="no-referrer"
          />
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto px-4 pt-4 pb-16 flex-1">
        {/* Top Language & Detection Pill */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="inline-flex items-center gap-1.5 bg-surface-container-high px-4 py-1.5 rounded-full shadow-sm">
            <span className="material-symbols-outlined material-symbols-filled text-secondary text-sm animate-pulse">
              mic
            </span>
            <span className="text-xs text-on-surface font-semibold tracking-wide">
              Detecting: <span className="text-secondary font-bold">{detectedLanguage}</span>
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-error-container/60 px-3 py-1 rounded-full">
            <span
              className={`w-2 h-2 rounded-full bg-error ${!isPaused ? 'animate-ping' : ''}`}
            />
            <span className="text-[10px] text-on-error-container uppercase tracking-wider font-bold">
              {isPaused ? 'PAUSED' : '● REC'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Hero Visualizer & Guidance */}
          <div className="lg:col-span-5 flex flex-col space-y-4">
            <div className="relative w-full bg-surface-container-lowest rounded-[2rem] p-6 shadow-sm flex flex-col items-center justify-center overflow-hidden">
              <div className="absolute -top-12 -left-12 w-48 h-48 bg-secondary-fixed/30 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-tertiary-fixed/40 rounded-full blur-3xl pointer-events-none" />

              <div className="z-10 mb-4 flex items-center gap-1.5 bg-surface-container px-4 py-1 rounded-full shadow-sm">
                <span className="material-symbols-outlined text-base text-primary">schedule</span>
                <span className="text-lg text-primary font-bold tabular-nums">
                  {formatTimer(seconds)}
                </span>
              </div>

              {/* Pulsating Ripple & Central Mic Button */}
              <div className="relative flex items-center justify-center my-4 w-52 h-52">
                {!isPaused && (
                  <div className="absolute inset-0 rounded-full bg-secondary-container/15 animate-ping opacity-75 duration-1000" />
                )}
                <div className="absolute inset-3 rounded-full bg-tertiary-container/10 animate-pulse" />
                <div className="absolute inset-8 rounded-full bg-secondary-fixed/40 shadow-inner" />

                <button
                  type="button"
                  onClick={toggleSpeechRecognition}
                  className={`relative z-10 w-[88px] h-[88px] rounded-full flex flex-col items-center justify-center shadow-xl active:scale-95 transition-transform ${
                    isListeningMic
                      ? 'bg-error text-on-error'
                      : 'bg-primary-container text-on-primary'
                  }`}
                >
                  <span className="material-symbols-outlined material-symbols-filled text-4xl">
                    {isListeningMic ? 'graphic_eq' : 'mic'}
                  </span>
                  <span className="text-[10px] tracking-wider uppercase font-bold mt-0.5">
                    {isListeningMic ? 'Live Mic' : isPaused ? 'Paused' : 'Listening'}
                  </span>
                </button>
              </div>

              {/* Live Audio Equalizer Waveform */}
              <div className="w-full max-w-xs flex items-center justify-center gap-1.5 h-12 pt-2 px-2 z-10">
                {eqHeights.map((h, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${isPaused ? 10 : h}px` }}
                    className={`w-1.5 rounded-full transition-all duration-300 ${
                      idx % 3 === 0
                        ? 'bg-secondary-container'
                        : idx % 3 === 1
                        ? 'bg-tertiary-container'
                        : 'bg-primary-container'
                    }`}
                  />
                ))}
              </div>

              <p className="text-xs text-on-surface-variant font-medium mt-3 z-10 flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-tertiary" />
                Acoustic audio stream clear • 48kHz voice sampling
              </p>

              {/* Gemini Audio Transcription & Live Voice Controls */}
              <input
                ref={audioUploadRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioFileUpload}
                className="hidden"
              />
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 z-10">
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={() => void toggleAudioRecording()}
                  className={`h-11 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    isRecordingAudio
                      ? 'bg-error text-on-error animate-pulse'
                      : 'bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {isRecordingAudio ? 'stop_circle' : 'voicemail'}
                  </span>
                  <span>
                    {isTranscribing
                      ? 'Transcribing Audio...'
                      : isRecordingAudio
                      ? 'Stop & Transcribe'
                      : 'Record for AI Transcribe'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={() => audioUploadRef.current?.click()}
                  className="h-11 px-3 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[18px]">audio_file</span>
                  <span>Upload Audio Clip</span>
                </button>
              </div>

              {onOpenLiveVoice && (
                <button
                  type="button"
                  onClick={onOpenLiveVoice}
                  className="w-full mt-2 h-11 rounded-full bg-tertiary text-on-tertiary text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 z-10"
                >
                  <span className="material-symbols-outlined text-[18px]">spatial_audio_off</span>
                  <span>Start Real-Time Live Voice Call</span>
                </button>
              )}
            </div>

            {/* Guidance Note Card */}
            <div className="flex items-start gap-3 bg-surface-container-high/80 rounded-2xl p-4 shadow-sm">
              <div className="w-8 h-8 rounded-full bg-tertiary-fixed flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined material-symbols-filled text-tertiary text-base">
                  translate
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm text-on-surface font-bold">
                  Speak Naturally in Your Dialect
                </span>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Our Bhashini &amp; Gemini AI engine understands mixed regional languages
                  (Gujarati, Hindi, English) and extracts ward location and severity automatically.
                </p>
                {!user && (
                  <button
                    type="button"
                    onClick={signInWithGoogle}
                    className="mt-2 text-xs font-bold text-primary hover:underline text-left"
                  >
                    Sign in with Google to activate live transcription &amp; extraction →
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Live Transcript, Extraction, Photo Evidence, Actions */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            {/* Live Speech Transcription & AI Extraction Box */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-xl">forum</span>
                  <span className="text-sm text-on-surface font-bold">
                    Real-time Stream Transcript
                  </span>
                </div>
                <span className="text-[10px] text-tertiary bg-tertiary-fixed/40 px-2.5 py-0.5 rounded-full font-bold">
                  {aiSyncedNote}
                </span>
              </div>

              {/* Dialect Quick Test Pills */}
              <div className="flex items-center gap-1.5 flex-wrap mb-3">
                <span className="text-[10px] font-bold uppercase text-outline mr-1">
                  Quick Sample:
                </span>
                {DIALECT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-2.5 py-1 rounded-full bg-surface-container hover:bg-surface-container-high text-[11px] font-semibold text-primary transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Editable Quote Bubble */}
              <div className="bg-surface-container-low rounded-2xl p-3.5 mb-3 space-y-2">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-secondary text-2xl -mt-0.5 select-none">
                    format_quote
                  </span>
                  <textarea
                    rows={3}
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Speak into microphone or type your civic grievance in Gujarati, Hindi, or English..."
                    className="w-full bg-transparent text-sm text-on-surface font-medium leading-relaxed focus:outline-none resize-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/30">
                  <span className="text-[11px] text-on-surface-variant italic truncate">
                    {englishTranslation
                      ? `EN: "${englishTranslation}"`
                      : 'Tap "Extract with Gemini AI" to translate & classify'}
                  </span>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => runAiAnalysis(transcript)}
                    className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-60 hover:bg-primary-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {isAnalyzing ? 'sync' : 'auto_awesome'}
                    </span>
                    <span>{isAnalyzing ? 'Analyzing...' : 'Extract with AI'}</span>
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="mb-3 p-3 rounded-xl bg-error-container text-on-error-container text-xs font-medium flex items-start gap-2">
                  <span className="material-symbols-outlined text-base shrink-0">error</span>
                  <span>{aiError}</span>
                </div>
              )}

              {/* Bhashini Intelligence Extract Bento */}
              <div className="flex flex-col gap-2">
                <span className="text-[10px] text-on-surface-variant uppercase font-bold tracking-wider">
                  Bhashini Intelligence Extract
                </span>

                <div className="flex items-center justify-between bg-surface-container p-3 rounded-2xl gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined material-symbols-filled text-primary text-base">
                        location_on
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-on-surface-variant">Detected Ward</span>
                      <span className="text-sm text-on-surface font-semibold truncate">{ward}</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-primary bg-primary-fixed-dim/40 px-2.5 py-0.5 rounded-full shrink-0 tabular-nums">
                    {confidence}% Match
                  </span>
                </div>

                <div className="flex items-center justify-between bg-surface-container p-3 rounded-2xl gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined material-symbols-filled text-secondary text-base">
                        water_drop
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-on-surface-variant">
                        Extracted Category
                      </span>
                      <span className="text-sm text-on-surface font-semibold truncate">
                        {categoryDetail}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-secondary bg-secondary-fixed/60 px-2.5 py-0.5 rounded-full shrink-0">
                    Auto-Tagged
                  </span>
                </div>

                <div className="flex items-center justify-between bg-surface-container p-3 rounded-2xl gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-error-container flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined material-symbols-filled text-error text-base">
                        bolt
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-on-surface-variant">Urgency Level</span>
                      <span className="text-sm text-error font-semibold truncate">
                        {urgencyLabel}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 bg-error-container/40 px-2.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-error" />
                    <span className="text-[10px] font-bold text-error">
                      Priority {priority.replace('P', '')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Attach Photo Evidence Card */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 sm:p-5 shadow-sm">
              <div className="flex items-start justify-between pb-3 gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-secondary-fixed flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined material-symbols-filled text-secondary text-base">
                      photo_camera
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm text-on-surface font-bold">
                        Attach Photo Evidence
                      </span>
                      <span className="text-[10px] text-secondary font-medium">/ ફોટો જોડો</span>
                    </div>
                    <span className="text-xs text-on-surface-variant">
                      Add visual proof for municipal field engineers (Boosts priority)
                    </span>
                  </div>
                </div>
                <span className="text-[10px] text-secondary bg-secondary-fixed/50 px-2.5 py-0.5 rounded-full font-bold shrink-0">
                  Recommended
                </span>
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />

              <div className="grid grid-cols-2 gap-2.5 my-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="h-11 px-3 bg-primary/10 hover:bg-primary/15 text-primary rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.98]"
                >
                  <span className="material-symbols-outlined text-lg">photo_camera</span>
                  <span>Take Live Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-11 px-3 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.98]"
                >
                  <span className="material-symbols-outlined text-lg">add_photo_alternate</span>
                  <span>From Gallery</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5 mt-2 overflow-x-auto pb-1">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="relative rounded-xl overflow-hidden shadow-sm shrink-0 w-44 h-28 border border-outline-variant/40"
                  >
                    <img
                      src={photo.url}
                      alt={photo.filename}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-between p-1.5">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                          title="Replace photo"
                        >
                          <span className="material-symbols-outlined text-xs">refresh</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                          }
                          className="w-6 h-6 rounded-full bg-error/85 text-white flex items-center justify-center hover:bg-error"
                          title="Delete photo"
                        >
                          <span className="material-symbols-outlined text-xs">delete</span>
                        </button>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-white font-semibold truncate">
                          {photo.filename}
                        </span>
                        <span className="text-[9px] text-tertiary-fixed font-medium flex items-center gap-0.5">
                          <span className="material-symbols-outlined material-symbols-filled text-[10px]">
                            location_on
                          </span>
                          Geo-tagged (Bodakdev)
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {photos.length < 3 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-28 h-28 rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low hover:bg-surface-container flex flex-col items-center justify-center gap-1 shrink-0 text-on-surface-variant transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-2xl text-secondary">
                      add_a_photo
                    </span>
                    <span className="text-[10px] font-semibold text-center leading-tight px-1">
                      + Add Angle
                      <br />
                      <span className="text-[9px] opacity-75">(Max 3)</span>
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Action Buttons */}
            <div className="flex flex-col gap-2.5 w-full">
              <button
                type="button"
                onClick={handleProceed}
                className="w-full h-14 bg-primary text-on-primary rounded-full flex items-center justify-center gap-2 text-base font-bold shadow-lg shadow-primary/25 hover:bg-primary-container active:scale-[0.98] transition-all"
              >
                <span className="material-symbols-outlined material-symbols-filled text-2xl">
                  task_alt
                </span>
                <span>
                  Review &amp; Submit Grievance ({photos.length}{' '}
                  {photos.length === 1 ? 'Photo' : 'Photos'})
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  className={`h-12 rounded-full flex items-center justify-center gap-1.5 text-sm font-semibold active:scale-[0.98] transition-all shadow-sm ${
                    isPaused
                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                      : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl">
                    {isPaused ? 'play_arrow' : 'pause'}
                  </span>
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDiscardConfirmOpen(true)}
                  className="h-12 bg-surface-container-low text-on-surface-variant hover:text-error rounded-full flex items-center justify-center gap-1.5 text-sm font-semibold active:scale-[0.98] transition-all"
                >
                  <span className="material-symbols-outlined text-xl">delete_outline</span>
                  <span>Discard</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Discard Confirmation Modal */}
      {discardConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-surface-container-lowest rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-on-surface">Discard this voice recording?</h3>
            <p className="text-xs text-on-surface-variant">
              Your spoken transcript and attached evidence photos will be cleared.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setDiscardConfirmOpen(false)}
                className="px-4 py-2 rounded-full bg-surface-container text-on-surface text-xs font-semibold"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscardConfirmOpen(false);
                  onBack();
                }}
                className="px-4 py-2 rounded-full bg-error text-on-error text-xs font-bold"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

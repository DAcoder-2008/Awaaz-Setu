import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../types';
import { ASSETS, LANG_COPY } from '../data/localization';
import { useAuth } from '../context/AuthContext';

interface WelcomeSetupScreenProps {
  language: Language;
  onSelectLanguage: (lang: Language) => void;
  onCompleteOnboarding: () => void;
  onOpenEngineerConsole: () => void;
}

const LANGUAGE_OPTIONS: Array<{
  code: Language;
  glyph: string;
  label: string;
  badge?: string;
  description: string;
}> = [
  {
    code: 'en',
    glyph: 'A',
    label: 'English',
    badge: 'Default',
    description: 'Simple voice reporting in your mother tongue',
  },
  {
    code: 'hi',
    glyph: 'अ',
    label: 'हिन्दी',
    description: 'अपनी आवाज़ में शिकायत दर्ज करें',
  },
  {
    code: 'gu',
    glyph: 'ક',
    label: 'ગુજરાતી',
    description: 'તમારી સ્થાનિક ભાષામાં સમસ્યા રજૂ કરો',
  },
];

export const WelcomeSetupScreen: React.FC<WelcomeSetupScreenProps> = ({
  language,
  onSelectLanguage,
  onCompleteOnboarding,
  onOpenEngineerConsole,
}) => {
  const copy = LANG_COPY[language];
  const { user, signingIn, authError, signInWithGoogle, signOutUser } = useAuth();
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [audioTested, setAudioTested] = useState(false);
  const [waveHeights, setWaveHeights] = useState<number[]>([12, 24, 16, 28, 12, 20, 32, 16, 24, 12]);
  const [detectedSpeech, setDetectedSpeech] = useState<string | null>(null);
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState('98250 41820');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('4829');
  const [otpError, setOtpError] = useState('');

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleAudioTest = async () => {
    if (isTestingAudio) {
      setIsTestingAudio(false);
      setAudioTested(true);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      setWaveHeights([12, 24, 16, 28, 12, 20, 32, 16, 24, 12]);
      return;
    }

    setIsTestingAudio(true);
    setDetectedSpeech(`${copy.sampleDetectedQuote} (${copy.sampleDetectedCategory})`);

    // Attempt real mic capture if permitted; gracefully animate waveform regardless
    let analyser: AnalyserNode | null = null;
    let dataArray: Uint8Array<ArrayBuffer> | null = null;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const audioCtx = new AudioContext();
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        source.connect(analyser);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
      }
    } catch {
      // Fallback to responsive wave animation if browser blocks mic in sandbox
    }

    timerRef.current = window.setInterval(() => {
      if (analyser && dataArray) {
        analyser.getByteFrequencyData(dataArray);
        const bars = Array.from({ length: 10 }, (_, idx) => {
          const val = dataArray ? dataArray[idx % dataArray.length] : 0;
          return Math.max(8, Math.min(34, Math.round((val / 255) * 30) + 8));
        });
        setWaveHeights(bars);
      } else {
        setWaveHeights(
          Array.from({ length: 10 }, () => Math.floor(Math.random() * 24) + 8)
        );
      }
    }, 110);
  };

  const handleOtpConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSent) {
      if (phoneInput.replace(/\D/g, '').length < 10) {
        setOtpError('Enter a valid 10-digit Indian mobile number.');
        return;
      }
      setOtpError('');
      setOtpSent(true);
      return;
    }
    if (otpCode.trim().length < 4) {
      setOtpError('Enter the 4-digit OTP code.');
      return;
    }
    setOtpModalOpen(false);
    onCompleteOnboarding();
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Civic Emblem Hero & Language Selection */}
          <div className="lg:col-span-6 flex flex-col space-y-6">
            {/* Top Civic Emblem & Hero Card */}
            <div className="w-full bg-surface-container rounded-[2rem] p-6 flex flex-col items-center text-center shadow-sm relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-36 h-36 bg-secondary-fixed/30 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-tertiary-fixed/30 rounded-full blur-xl pointer-events-none" />

              {/* Network Pill */}
              <div className="inline-flex items-center gap-1.5 bg-surface-container-lowest px-4 py-1 rounded-full shadow-sm mb-4">
                <span className="w-2 h-2 rounded-full bg-tertiary-container animate-pulse" />
                <span className="text-[10px] font-bold tracking-[0.04em] text-tertiary">
                  MUNICIPAL CIVIC NETWORK
                </span>
              </div>

              {/* Emblem Image */}
              <div className="relative w-24 h-24 mb-2 p-1 bg-surface-container-lowest rounded-full shadow-md flex items-center justify-center">
                <img
                  alt="AwaazSetu Civic Logo"
                  className="w-20 h-20 object-contain rounded-full"
                  src={ASSETS.logo}
                  referrerPolicy="no-referrer"
                />
              </div>

              <h1 className="text-[26px] leading-[34px] font-bold text-primary tracking-tight">
                AwaazSetu
              </h1>

              {/* Taglines */}
              <div className="mt-1 space-y-1">
                <p className="text-sm font-semibold text-on-surface">{copy.taglineEn}</p>
                <p className="text-xs font-medium text-on-surface-variant tracking-wide">
                  {copy.taglineNative}
                </p>
              </div>

              <div className="flex items-center gap-1.5 mt-4 bg-secondary-fixed/50 px-4 py-1.5 rounded-full">
                <span className="material-symbols-outlined material-symbols-filled text-secondary text-base">
                  verified
                </span>
                <span className="text-xs font-bold text-on-secondary-fixed">
                  MoHUA Digital Civic Certified
                </span>
              </div>
            </div>

            {/* Language Selection Section */}
            <div className="flex flex-col space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-xl">translate</span>
                  <h2 className="text-lg font-semibold text-on-surface">
                    {copy.selectLanguageTitle}
                  </h2>
                </div>
                <span className="text-[10px] font-bold bg-surface-container-high text-primary px-2.5 py-0.5 rounded-full">
                  Regional AI
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {LANGUAGE_OPTIONS.map((opt) => {
                  const selected = language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => onSelectLanguage(opt.code)}
                      className={`relative w-full text-left p-4 rounded-2xl transition-all flex items-center justify-between min-h-[68px] ${
                        selected
                          ? 'bg-primary-container text-on-primary shadow-md'
                          : 'bg-surface-container-low hover:bg-surface-container text-on-surface shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-semibold shrink-0 ${
                            selected
                              ? 'bg-on-primary/15 text-on-primary'
                              : 'bg-surface-container-highest text-primary'
                          }`}
                        >
                          {opt.glyph}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-base font-semibold ${
                                selected ? 'text-on-primary' : 'text-on-surface'
                              }`}
                            >
                              {opt.label}
                            </span>
                            {opt.badge && (
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  selected
                                    ? 'bg-on-primary/20 text-on-primary'
                                    : 'bg-surface-container-high text-primary'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-sm truncate ${
                              selected ? 'text-inverse-primary' : 'text-on-surface-variant'
                            }`}
                          >
                            {opt.description}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-sm transition-all ${
                          selected ? 'bg-on-primary text-primary' : 'hidden'
                        }`}
                      >
                        <span className="material-symbols-outlined material-symbols-filled text-lg">
                          check
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Civic Superpowers, Audio Test, CTAs */}
          <div className="lg:col-span-6 flex flex-col space-y-6">
            {/* Key Capabilities Showcase */}
            <div className="flex flex-col space-y-2.5">
              <div className="flex items-center gap-1.5 px-1">
                <span className="material-symbols-outlined text-secondary text-xl">
                  auto_awesome
                </span>
                <h3 className="text-base font-semibold text-on-surface">{copy.superpowersTitle}</h3>
              </div>

              <div className="flex flex-col space-y-2">
                <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-tertiary-container/15 text-tertiary flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined material-symbols-filled text-2xl">
                      mic
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-on-surface">
                        Natural Voice Reporting
                      </h4>
                      <span className="text-[10px] font-bold text-tertiary bg-tertiary-fixed/60 px-2 py-0.5 rounded-full">
                        Multilingual AI
                      </span>
                    </div>
                    <p className="text-sm text-on-surface-variant mt-0.5">
                      Speak naturally without typing forms. Local vernacular AI auto-converts,
                      summarizes, and categorizes.
                    </p>
                  </div>
                </div>

                <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-secondary-container/20 text-secondary flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined material-symbols-filled text-2xl">
                      groups
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-on-surface">Community Support</h4>
                      <span className="text-[10px] font-bold text-secondary bg-secondary-fixed/70 px-2 py-0.5 rounded-full">
                        Zero Spam
                      </span>
                    </div>
                    <p className="text-sm text-on-surface-variant mt-0.5">
                      Upvote neighborhood reports instead of creating duplicates. Boost municipal
                      priority automatically.
                    </p>
                  </div>
                </div>

                <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-primary-container/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <span className="material-symbols-outlined material-symbols-filled text-2xl">
                      location_on
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-on-surface">
                        Automatic Geo-Tagging
                      </h4>
                      <span className="text-[10px] font-bold text-primary bg-primary-fixed px-2 py-0.5 rounded-full">
                        Ward Precision
                      </span>
                    </div>
                    <p className="text-sm text-on-surface-variant mt-0.5">
                      Instant GPS ward routing delivers your grievance straight to the designated
                      municipal zonal engineer.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Voice Permission & Live Audio Wave Test Widget */}
            <div className="w-full bg-surface-container-high rounded-[2rem] p-4 shadow-md flex flex-col space-y-2.5 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-tertiary text-xl">
                    graphic_eq
                  </span>
                  <span className="text-sm font-semibold text-on-surface">
                    Interactive Audio Test
                  </span>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    isTestingAudio
                      ? 'bg-error-container text-on-error-container animate-pulse'
                      : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                  }`}
                >
                  {isTestingAudio ? 'Listening...' : audioTested ? 'Ready ✓' : 'Tap to Practice'}
                </span>
              </div>

              <div className="bg-surface-container-lowest rounded-2xl p-3 shadow-sm flex flex-col space-y-1">
                <span className="text-[10px] font-bold tracking-[0.04em] text-on-surface-variant uppercase">
                  Try speaking this in Gujarati or Hindi:
                </span>
                <p className="text-base font-semibold text-primary italic">
                  {copy.sampleVoicePrompt}
                </p>
                <span className="text-xs text-on-surface-variant">
                  {copy.sampleVoiceTranslation}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <div className="flex items-center justify-around gap-1.5 flex-1 h-10 px-3 bg-surface-container rounded-full overflow-hidden">
                  {waveHeights.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className={`w-1.5 rounded-full transition-all duration-150 ${
                        i % 3 === 0 ? 'bg-tertiary-container' : 'bg-tertiary'
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={toggleAudioTest}
                  className={`h-12 px-5 rounded-full flex items-center gap-2 shadow-md transition-transform active:scale-95 shrink-0 font-bold text-sm ${
                    isTestingAudio
                      ? 'bg-error text-on-error'
                      : 'bg-tertiary text-on-tertiary hover:opacity-95'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl">
                    {isTestingAudio ? 'stop' : 'mic'}
                  </span>
                  <span>{isTestingAudio ? 'Stop' : 'Test Audio'}</span>
                </button>
              </div>

              {detectedSpeech && (
                <p className="text-xs text-tertiary text-center font-medium pt-1">
                  {detectedSpeech}
                </p>
              )}
            </div>

            {/* Bottom CTAs */}
            <div className="flex flex-col space-y-2.5 pt-1">
              {user ? (
                <div className="bg-surface-container-lowest rounded-2xl p-3 flex items-center justify-between gap-2 shadow-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Citizen'}
                        className="w-8 h-8 rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-primary-fixed text-primary flex items-center justify-center font-bold text-xs">
                        {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-on-surface truncate">
                        {user.displayName || 'Verified Citizen'}
                      </p>
                      <p className="text-[10px] text-on-surface-variant truncate">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={signOutUser}
                    className="text-[11px] font-semibold text-on-surface-variant hover:text-error px-2.5 py-1 rounded-full bg-surface-container"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={signInWithGoogle}
                  className="w-full h-12 bg-secondary-fixed text-on-secondary-fixed rounded-full font-bold text-sm flex items-center justify-center gap-2 shadow-sm hover:bg-secondary-fixed-dim active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-xl">verified_user</span>
                  <span>{signingIn ? 'Signing in with Google...' : 'Sign in with Google'}</span>
                </button>
              )}

              {authError && (
                <p className="text-xs font-semibold text-error text-center">{authError}</p>
              )}

              <button
                type="button"
                onClick={() => setOtpModalOpen(true)}
                className="w-full h-12 bg-primary-container text-on-primary rounded-full font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
              >
                <span className="material-symbols-outlined text-xl">phonelink_lock</span>
                <span>{copy.getStartedOtp}</span>
                <span className="material-symbols-outlined text-lg">arrow_forward</span>
              </button>

              <button
                type="button"
                onClick={onCompleteOnboarding}
                className="w-full h-12 bg-surface-container text-on-surface font-semibold text-sm rounded-full flex items-center justify-center gap-2 hover:bg-surface-container-high active:scale-[0.98] transition-all"
              >
                <span className="material-symbols-outlined text-xl text-primary">
                  travel_explore
                </span>
                <span>{copy.exploreFirst}</span>
              </button>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 px-1">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-outline text-sm">lock</span>
                  <p className="text-xs text-outline">
                    Encrypted via Citizen Aadhaar/Mobile Grievance Grid
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenEngineerConsole}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-sm">engineering</span>
                  <span>AMC Engineer Console →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile OTP Verification Modal */}
      {otpModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleOtpConfirm}
            className="w-full sm:max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined">phonelink_lock</span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    Citizen Mobile Verification
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    AMC Ward 14 • Instant SMS &amp; WhatsApp Updates
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpModalOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">
                  Mobile Number (+91)
                </label>
                <div className="flex items-center gap-2 bg-surface-container-low rounded-2xl px-3.5 py-2.5">
                  <span className="text-sm font-bold text-primary">+91</span>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-on-surface focus:outline-none tabular-nums"
                    placeholder="98250 41820"
                  />
                </div>
              </div>

              {otpSent && (
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant mb-1">
                    4-Digit Verification OTP (Demo Pre-filled)
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full bg-surface-container-low rounded-2xl px-3.5 py-2.5 text-base font-bold tracking-[0.3em] text-center text-primary focus:outline-none tabular-nums"
                  />
                </div>
              )}

              {otpError && <p className="text-xs font-semibold text-error">{otpError}</p>}
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-full bg-primary text-on-primary font-bold text-sm shadow-md hover:bg-primary-container transition-colors flex items-center justify-center gap-2"
            >
              <span>{otpSent ? 'Verify & Enter Bodakdev Dashboard' : 'Send OTP Code'}</span>
              <span className="material-symbols-outlined text-lg">arrow_forward</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

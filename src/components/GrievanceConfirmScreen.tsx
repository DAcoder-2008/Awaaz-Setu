import React, { useEffect, useState } from 'react';
import type { DraftGrievance, Grievance } from '../types';
import { ASSETS } from '../data/localization';

interface GrievanceConfirmScreenProps {
  draft: DraftGrievance;
  onBack: () => void;
  onSubmitOfficial: (draft: DraftGrievance) => Promise<Grievance>;
  onSaveDraft: (draft: DraftGrievance) => void;
  onSuccessNavigate: (ticket: Grievance, destination: 'track' | 'engineer') => void;
}

export const GrievanceConfirmScreen: React.FC<GrievanceConfirmScreenProps> = ({
  draft,
  onBack,
  onSubmitOfficial,
  onSaveDraft,
  onSuccessNavigate,
}) => {
  const [localDraft, setLocalDraft] = useState<DraftGrievance>(draft);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioProgress, setAudioProgress] = useState(33);
  const [editingLocation, setEditingLocation] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<Grievance | null>(null);

  useEffect(() => {
    if (!isPlayingAudio) return;
    const id = window.setInterval(() => {
      setAudioProgress((prev) => {
        if (prev >= 100) {
          setIsPlayingAudio(false);
          return 0;
        }
        return prev + 5;
      });
    }, 300);
    return () => window.clearInterval(id);
  }, [isPlayingAudio]);

  const togglePlayAudio = () => {
    if (isPlayingAudio) {
      setIsPlayingAudio(false);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    setIsPlayingAudio(true);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        localDraft.englishTranslation || localDraft.transcript
      );
      utter.rate = 0.95;
      utter.onend = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utter);
    }
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editingLocation) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(10, Math.min(90, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(15, Math.min(85, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    const newLat = Number((23.035 + ((100 - yPct) / 100) * 0.005).toFixed(4));
    const newLng = Number((72.505 + (xPct / 100) * 0.015).toFixed(4));
    setLocalDraft((prev) => ({
      ...prev,
      coords: { lat: newLat, lng: newLng, mapX: xPct, mapY: yPct },
    }));
  };

  const triggerShare = async (channel: string) => {
    const shareText = `AwaazSetu Ward 14 Grievance: ${localDraft.englishTranslation} (${localDraft.landmark})`;
    if (channel === 'Copy Link' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
      } catch {
        // ignore clipboard block
      }
    }
    setShareToast(`Draft ready for ${channel} broadcast (Ward 14 Bodakdev)`);
    window.setTimeout(() => setShareToast(null), 3000);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const created = await onSubmitOfficial(localDraft);
      setSubmittedTicket(created);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit grievance.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const primaryPhoto = localDraft.photos[0];
  const durationLabel = `0:${String(localDraft.audioDurationSec).padStart(2, '0')}`;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Header */}
      <header className="sticky top-0 w-full z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(19,27,46,0.04)]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all shrink-0"
              aria-label="Back to voice intake"
            >
              <span className="material-symbols-outlined text-2xl">arrow_back</span>
            </button>
            <img
              alt="AwaazSetu Civic Logo"
              className="h-7 w-7 rounded-lg object-contain shrink-0"
              src={ASSETS.logo}
              referrerPolicy="no-referrer"
            />
            <div className="flex flex-col min-w-0">
              <h1 className="text-lg text-on-surface font-bold tracking-tight truncate">
                Review &amp; Confirm
              </h1>
              <span className="text-[10px] text-on-surface-variant font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                AMC {localDraft.ward}
              </span>
            </div>
          </div>

          <img
            alt="Profile"
            className="w-8 h-8 rounded-full object-cover ring-2 ring-primary-fixed shrink-0"
            src={ASSETS.citizenAvatar}
            referrerPolicy="no-referrer"
          />
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto px-4 pt-4 pb-16 flex-1">
        {/* Stage Status Progress Banner */}
        <div className="flex items-center justify-between gap-2 mb-4 bg-surface-container-high/60 px-4 py-2.5 rounded-xl">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined material-symbols-filled text-primary text-xl">
              verified
            </span>
            <div className="flex flex-col">
              <span className="text-xs text-on-surface font-bold leading-tight">
                AI Synthesis Complete
              </span>
              <span className="text-[10px] text-on-surface-variant">
                Ready for Citizen Confirmation
              </span>
            </div>
          </div>
          <span className="text-[10px] text-primary font-bold bg-primary-fixed-dim/40 px-2.5 py-1 rounded-full">
            Step 3 of 3
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Photo Evidence + Voice Transcript */}
          <div className="lg:col-span-6 flex flex-col space-y-4">
            {/* 1. Photo Evidence Section */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 shadow-sm">
              <div className="flex items-center justify-between pb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined material-symbols-filled text-secondary text-xl">
                    photo_camera
                  </span>
                  <span className="text-sm text-on-surface font-bold">
                    Photo Evidence Captured
                  </span>
                </div>
                <span className="text-[10px] text-tertiary bg-tertiary-fixed/40 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined material-symbols-filled text-xs">
                    check_circle
                  </span>
                  Verified
                </span>
              </div>

              <div className="relative w-full h-56 rounded-2xl overflow-hidden shadow-inner mb-2 bg-surface-container">
                <img
                  alt="Civic grievance photo evidence"
                  className="w-full h-full object-cover"
                  src={primaryPhoto ? primaryPhoto.url : ASSETS.pipelineLeak}
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-2 right-2 flex items-center gap-1 bg-surface-container-lowest/90 backdrop-blur-md px-2.5 py-1 rounded-full shadow-sm">
                  <span className="material-symbols-outlined material-symbols-filled text-error text-xs">
                    pin_drop
                  </span>
                  <span className="text-[10px] font-bold text-on-surface">GPS Geotagged</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 pt-6 flex items-end justify-between">
                  <div className="flex flex-col text-white">
                    <span className="text-[10px] font-semibold tracking-wide flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">schedule</span>
                      {primaryPhoto ? primaryPhoto.timestamp : 'Today • 10:44 AM'}
                    </span>
                    <span className="text-xs text-white/90 truncate max-w-xs font-mono">
                      {localDraft.coords.lat}° N, {localDraft.coords.lng}° E • Bodakdev
                    </span>
                  </div>
                  <span className="text-[10px] font-bold bg-primary px-2.5 py-0.5 rounded-full text-white">
                    {localDraft.photos.length || 1} Photo
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1 text-primary text-xs font-semibold hover:underline py-1"
                >
                  <span className="material-symbols-outlined text-base">add_a_photo</span>
                  <span>Add More Photos</span>
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1 text-on-surface-variant text-xs font-medium hover:text-error py-1"
                >
                  <span className="material-symbols-outlined text-base">refresh</span>
                  <span>Retake</span>
                </button>
              </div>
            </div>

            {/* 2. Voice Transcript & Audio Playback Card */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 shadow-sm">
              <div className="flex items-center justify-between pb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined material-symbols-filled text-primary text-xl">
                    graphic_eq
                  </span>
                  <span className="text-sm text-on-surface font-bold">
                    Voice Grievance Recording
                  </span>
                </div>
                <span className="text-[10px] text-on-surface-variant bg-surface-container px-2.5 py-0.5 rounded-full font-semibold tabular-nums">
                  {durationLabel} Duration
                </span>
              </div>

              <div className="flex items-center gap-2.5 bg-surface-container-low p-2.5 rounded-2xl mb-2.5">
                <button
                  type="button"
                  onClick={togglePlayAudio}
                  className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 active:scale-95 shadow-sm"
                  aria-label={isPlayingAudio ? 'Pause playback' : 'Play voice recording'}
                >
                  <span className="material-symbols-outlined material-symbols-filled text-xl">
                    {isPlayingAudio ? 'pause' : 'play_arrow'}
                  </span>
                </button>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between text-on-surface-variant text-[11px] mb-1">
                    <span className="font-semibold text-primary">
                      Original Audio ({localDraft.detectedLanguage})
                    </span>
                    <span className="tabular-nums">
                      0:{String(Math.round((audioProgress / 100) * localDraft.audioDurationSec)).padStart(2, '0')} / {durationLabel}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${audioProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-surface-container-low/70 rounded-2xl p-3 border border-outline-variant/40">
                <p className="text-sm text-on-surface leading-relaxed">
                  &ldquo;{localDraft.transcript}&rdquo;
                </p>
                <p className="text-xs text-on-surface-variant mt-1.5 italic">
                  Translation: &ldquo;{localDraft.englishTranslation}&rdquo;
                </p>
              </div>
            </div>

            {/* 4. AI Category & Priority Confirmation */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 shadow-sm">
              <div className="flex items-center justify-between pb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined material-symbols-filled text-secondary text-xl">
                    auto_awesome
                  </span>
                  <span className="text-sm text-on-surface font-bold">
                    AI Categorization &amp; SLA
                  </span>
                </div>
                <span className="text-[10px] font-bold text-secondary bg-secondary-fixed/50 px-2.5 py-0.5 rounded-full">
                  Bhashini AI
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col p-3 bg-surface-container rounded-2xl">
                  <span className="text-[10px] text-on-surface-variant">Category</span>
                  <span className="text-sm text-on-surface font-bold mt-0.5">
                    {localDraft.categoryDetail}
                  </span>
                  <span className="text-[10px] text-primary font-semibold mt-1 flex items-center gap-0.5">
                    <span className="material-symbols-outlined text-xs">check</span> Auto-Classified
                  </span>
                </div>
                <div className="flex flex-col p-3 bg-error-container/40 rounded-2xl">
                  <span className="text-[10px] text-on-error-container font-semibold">
                    Urgency &amp; Target SLA
                  </span>
                  <span className="text-sm text-error font-bold mt-0.5">
                    Priority {localDraft.priority.replace('P', '')} ({localDraft.urgencyLabel})
                  </span>
                  <span className="text-[10px] text-error font-bold mt-1 flex items-center gap-0.5">
                    <span className="material-symbols-outlined text-xs">timer</span> Target Response
                    &lt; {localDraft.targetSlaHours} Hours
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Geo-Tag Map + Community Backing + Submit CTA */}
          <div className="lg:col-span-6 flex flex-col space-y-4">
            {/* 3. Precise Location & Ward Verification */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 shadow-sm">
              <div className="flex items-center justify-between pb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined material-symbols-filled text-primary text-xl">
                    near_me
                  </span>
                  <span className="text-sm text-on-surface font-bold">
                    Municipal Geo-Tag &amp; Ward Location
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-tertiary-fixed/40 text-tertiary px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                  <span className="material-symbols-outlined text-xs">satellite_alt</span>
                  High Precision
                </div>
              </div>

              {/* Interactive SVG Street Map */}
              <div
                onClick={handleMapClick}
                className={`relative w-full h-48 bg-surface-container-high rounded-2xl overflow-hidden mb-3 shadow-inner border ${
                  editingLocation
                    ? 'border-primary ring-2 ring-primary/30 cursor-crosshair'
                    : 'border-outline-variant/30'
                }`}
              >
                <svg
                  className="w-full h-full object-cover"
                  fill="none"
                  preserveAspectRatio="xMidYMid slice"
                  viewBox="0 0 400 200"
                >
                  <rect fill="#e8ecf8" height="200" width="400" />
                  <rect fill="#dce3f6" height="50" rx="6" width="80" x="15" y="15" />
                  <rect fill="#dce3f6" height="50" rx="6" width="130" x="110" y="15" />
                  <rect fill="#dce3f6" height="50" rx="6" width="130" x="255" y="15" />
                  <rect fill="#dce3f6" height="105" rx="6" width="95" x="15" y="80" />
                  <rect fill="#dce3f6" height="105" rx="6" width="150" x="235" y="80" />
                  <rect fill="#cdebe6" height="85" rx="4" width="65" x="245" y="90" />
                  <text fill="#005951" fontSize="9" fontWeight="600" x="252" y="135">
                    Prernatirth Park
                  </text>
                  <path d="M0 72 H400" stroke="#ffffff" strokeLinecap="round" strokeWidth="16" />
                  <path
                    d="M0 72 H400"
                    opacity="0.5"
                    stroke="#f5a623"
                    strokeDasharray="6 6"
                    strokeWidth="2"
                  />
                  <path d="M125 0 V200" stroke="#ffffff" strokeLinecap="round" strokeWidth="16" />
                  <path d="M225 65 V200" stroke="#ffffff" strokeLinecap="round" strokeWidth="12" />
                  <text fill="#757683" fontSize="9" fontWeight="600" x="135" y="35">
                    Prernatirth Derasar Marg
                  </text>
                  <text fill="#757683" fontSize="8.5" fontWeight="600" x="20" y="68">
                    Satellite - Bodakdev Link Rd
                  </text>
                  <text fill="#757683" fontSize="8.5" fontWeight="600" x="250" y="68">
                    Judges Bungalow Way
                  </text>
                </svg>

                {/* Dynamic Pin */}
                <div
                  style={{ left: `${localDraft.coords.mapX}%`, top: `${localDraft.coords.mapY}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
                >
                  <div className="absolute w-14 h-14 rounded-full bg-primary/20 animate-ping" />
                  <div className="w-7 h-7 rounded-full bg-error text-white flex items-center justify-center shadow-lg border-2 border-white">
                    <span className="material-symbols-outlined text-sm">pin_drop</span>
                  </div>
                </div>

                <div className="absolute top-2 left-2 bg-surface-container-lowest/90 backdrop-blur-md px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                  <span className="text-[10px] font-bold text-on-surface">
                    {editingLocation
                      ? 'Tap anywhere on map to move pin'
                      : 'GPS Accuracy: ±3m (RTK High Precision)'}
                  </span>
                </div>

                <div className="absolute bottom-2 left-2 bg-surface-container-lowest/90 backdrop-blur-md px-2.5 py-1 rounded-full shadow-sm">
                  <span className="text-[10px] font-semibold text-primary flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">pin_drop</span>
                    {localDraft.landmark}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 mb-3">
                <div className="flex items-start gap-2 bg-surface-container p-3 rounded-2xl">
                  <span className="material-symbols-outlined material-symbols-filled text-primary text-lg mt-0.5">
                    location_on
                  </span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[10px] text-on-surface-variant font-medium">
                      Detected Street Address
                    </span>
                    {editingLocation ? (
                      <input
                        type="text"
                        value={localDraft.address}
                        onChange={(e) =>
                          setLocalDraft((prev) => ({
                            ...prev,
                            address: e.target.value,
                            landmark: e.target.value.split(',')[0] || prev.landmark,
                          }))
                        }
                        className="mt-0.5 w-full bg-surface-container-lowest px-2.5 py-1.5 rounded-lg text-xs font-semibold text-on-surface focus:outline-none border border-outline-variant"
                      />
                    ) : (
                      <span className="text-xs text-on-surface font-semibold leading-snug">
                        {localDraft.address}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2 bg-surface-container p-3 rounded-2xl">
                  <span className="material-symbols-outlined material-symbols-filled text-secondary text-lg mt-0.5">
                    domain
                  </span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[10px] text-on-surface-variant font-medium">
                      Municipal Administrative Unit
                    </span>
                    <span className="text-xs text-on-surface font-semibold">
                      Ward 14 • North West Zone • Ahmedabad Municipal Corporation (AMC)
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2 bg-surface-container p-3 rounded-2xl">
                  <span className="material-symbols-outlined material-symbols-filled text-tertiary text-lg mt-0.5">
                    engineering
                  </span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[10px] text-on-surface-variant font-medium">
                      Assigned AMC Engineering Wing
                    </span>
                    <span className="text-xs text-on-surface font-semibold">
                      {localDraft.engineeringWing} ({localDraft.engineerName})
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingLocation((v) => !v)}
                className="w-full h-11 bg-surface-container-high text-primary hover:bg-surface-variant rounded-full flex items-center justify-center gap-1.5 text-xs font-semibold transition-all active:scale-[0.98]"
              >
                <span className="material-symbols-outlined text-lg">edit_location_alt</span>
                <span>
                  {editingLocation
                    ? 'Done Adjusting Location'
                    : 'Adjust Pin on Map or Edit Landmark'}
                </span>
              </button>
            </div>

            {/* 5. Community Backing & Co-Signing */}
            <div className="flex flex-col bg-surface-container-lowest rounded-[2rem] p-4 shadow-sm border border-outline-variant/30 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined material-symbols-filled text-secondary text-xl">
                    groups
                  </span>
                  <span className="text-sm text-on-surface font-bold">
                    Ward 14 Community Backing (સહયોગ મેળવો)
                  </span>
                </div>
                <span className="text-[10px] text-secondary font-bold bg-secondary-fixed/50 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">bolt</span> Fast-Track
                  Escalation
                </span>
              </div>

              <div className="bg-surface-container-low p-3 rounded-2xl border border-outline-variant/30">
                <p className="text-xs text-on-surface leading-snug">
                  Broadcast this issue to{' '}
                  <span className="font-bold text-primary">1,240 nearby residents</span> in
                  Bodakdev before final submission. Getting 5+ community co-signers elevates this
                  ticket to <span className="font-semibold text-error">Urgent Priority</span> on
                  the municipal ward console.
                </p>
              </div>

              <div className="flex items-center justify-between bg-surface-container/60 p-2.5 rounded-2xl">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    <span className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center text-[10px] font-bold ring-2 ring-surface-container-lowest">
                      PK
                    </span>
                    <span className="w-7 h-7 rounded-full bg-tertiary-container text-tertiary-fixed flex items-center justify-center text-[10px] font-bold ring-2 ring-surface-container-lowest">
                      RJ
                    </span>
                    <span className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-[10px] font-bold ring-2 ring-surface-container-lowest">
                      AS
                    </span>
                  </div>
                  <span className="text-[11px] text-on-surface font-medium">
                    <strong className="text-primary">3 residents nearby</strong> verified &amp;
                    ready to back
                  </span>
                </div>
                <span className="text-[10px] text-tertiary font-bold flex items-center gap-0.5">
                  <span className="material-symbols-outlined text-xs">trending_up</span> +60% speed
                </span>
              </div>

              {/* Co-signing Switch */}
              <button
                type="button"
                onClick={() =>
                  setLocalDraft((prev) => ({
                    ...prev,
                    coSigningEnabled: !prev.coSigningEnabled,
                  }))
                }
                className="flex items-center justify-between p-3 bg-surface-container rounded-2xl text-left w-full"
              >
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-primary text-2xl">campaign</span>
                  <div className="flex flex-col">
                    <span className="text-xs text-on-surface font-semibold">
                      Enable Ward Co-signing (સહયોગી બનાવો)
                    </span>
                    <span className="text-[11px] text-on-surface-variant">
                      Notify nearby neighbors via AwaazSetu hyperlocal alert
                    </span>
                  </div>
                </div>
                <div
                  className={`w-11 h-6 rounded-full relative flex items-center p-0.5 shrink-0 transition-colors ${
                    localDraft.coSigningEnabled ? 'bg-primary' : 'bg-outline-variant'
                  }`}
                >
                  <div
                    className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                      localDraft.coSigningEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>

              {/* Share Bar */}
              <div className="pt-2 border-t border-outline-variant/30 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                  <span className="font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-primary">share</span>
                    Share Grievance Draft (શેર કરો)
                  </span>
                  <span>Ward 14 Feed • WhatsApp</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'WhatsApp', icon: 'forum', color: 'text-tertiary' },
                    { label: 'Locality Feed', icon: 'public', color: 'text-primary' },
                    { label: 'Copy Link', icon: 'link', color: 'text-secondary' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void triggerShare(item.label)}
                      className="h-9 px-2 bg-surface-container hover:bg-surface-container-high rounded-full flex items-center justify-center gap-1 text-on-surface text-[11px] font-semibold active:scale-95 transition-all"
                    >
                      <span className={`material-symbols-outlined text-base ${item.color}`}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
                {shareToast && (
                  <p className="text-[11px] font-semibold text-tertiary text-center">
                    {shareToast}
                  </p>
                )}
              </div>
            </div>

            {submitError && (
              <div className="p-3 rounded-xl bg-error-container text-on-error-container text-xs font-semibold">
                {submitError}
              </div>
            )}

            {/* Submit Buttons */}
            <div className="flex flex-col gap-2.5 w-full">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmit}
                className="w-full h-14 bg-primary text-on-primary rounded-full flex items-center justify-center gap-2 text-base font-bold shadow-lg shadow-primary/25 active:scale-[0.98] transition-all hover:bg-primary-container disabled:opacity-60"
              >
                <span className="material-symbols-outlined material-symbols-filled text-2xl">
                  send
                </span>
                <span>
                  {isSubmitting
                    ? 'Dispatching to AMC Ward 14...'
                    : 'Submit Official Grievance (દાખલ કરો) →'}
                </span>
              </button>
              <p className="text-[11px] text-on-surface-variant text-center">
                Instant AMC Complaint Number &amp; WhatsApp Tracking SMS will be issued upon
                dispatch.
              </p>
              <button
                type="button"
                onClick={() => onSaveDraft(localDraft)}
                className="h-12 bg-surface-container text-on-surface rounded-full flex items-center justify-center gap-1.5 text-sm font-semibold active:scale-[0.98] transition-all hover:bg-surface-container-high shadow-sm"
              >
                <span className="material-symbols-outlined text-xl">bookmark_border</span>
                <span>Save as Draft</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Official Submission Success Modal */}
      {submittedTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-16 h-16 rounded-full bg-tertiary-fixed text-tertiary flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined material-symbols-filled text-4xl">
                task_alt
              </span>
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-tertiary">
                AMC Ward 14 Dispatch Confirmed
              </span>
              <h3 className="text-2xl font-bold text-primary font-mono mt-1">
                {submittedTicket.ticketNumber}
              </h3>
              <p className="text-xs text-on-surface-variant mt-1">
                Assigned to {submittedTicket.engineeringWing}. WhatsApp &amp; SMS alerts broadcast to{' '}
                {submittedTicket.whatsappBroadcastCount} nearby residents.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => onSuccessNavigate(submittedTicket, 'track')}
                className="w-full h-12 rounded-full bg-primary text-on-primary text-sm font-bold shadow-md hover:bg-primary-container"
              >
                Track My Grievance Status
              </button>
              <button
                type="button"
                onClick={() => onSuccessNavigate(submittedTicket, 'engineer')}
                className="w-full h-12 rounded-full bg-surface-container text-primary text-sm font-bold hover:bg-surface-container-high"
              >
                Inspect Live in Engineer Console →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

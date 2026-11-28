import React, { useMemo, useRef, useState } from 'react';
import type { EngineerNav, FieldSquad, Grievance, VoiceCadResult } from '../types';
import { useAuth } from '../context/AuthContext';

interface EngineerConsoleScreenProps {
  grievances: Grievance[];
  squads: FieldSquad[];
  onDispatch: (
    grievanceId: string,
    payload: { squadId: string; engineerNotes: string; notifyCitizens: boolean }
  ) => Promise<{ workOrderNumber: string; squadName: string }>;
  onToggleScada: (grievanceId: string) => Promise<void>;
  onResolve: (grievanceId: string) => Promise<void>;
  onMerge: (grievanceId: string) => Promise<void>;
  onSwitchToCitizen: () => void;
  onOpenChatbot: (prompt?: string) => void;
  onOpenLiveVoice: () => void;
}

type QueueFilter = 'all' | 'p1' | 'water' | 'roads' | 'sanitation';

export const EngineerConsoleScreen: React.FC<EngineerConsoleScreenProps> = ({
  grievances,
  squads,
  onDispatch,
  onToggleScada,
  onResolve,
  onMerge,
  onSwitchToCitizen,
  onOpenChatbot,
  onOpenLiveVoice,
}) => {
  const { authFetch, user, signOutUser } = useAuth();
  const [activeNav, setActiveNav] = useState<EngineerNav>('live-dispatch-queue');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(grievances[0]?.id || 'g-8921');
  const [selectedSquadId, setSelectedSquadId] = useState<string>('squad-4');
  const [engineerNotes, setEngineerNotes] = useState<string>('');
  const [notifyCitizens, setNotifyCitizens] = useState(true);
  const [isDispatching, setIsDispatching] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ title: string; sub: string } | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<'1.0x' | '1.5x'>('1.0x');
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  // Voice CAD state
  const [voiceCadOpen, setVoiceCadOpen] = useState(false);
  const [voiceCadInput, setVoiceCadInput] = useState(
    'Dispatch Squad 4 to Bodakdev Prernatirth Derasar and isolate valve SV-14B'
  );
  const [voiceCadLoading, setVoiceCadLoading] = useState(false);
  const [voiceCadRecording, setVoiceCadRecording] = useState(false);
  const [voiceCadTranscribing, setVoiceCadTranscribing] = useState(false);
  const [voiceCadError, setVoiceCadError] = useState<string | null>(null);
  const [voiceCadResult, setVoiceCadResult] = useState<VoiceCadResult | null>(null);
  const cadRecorderRef = useRef<MediaRecorder | null>(null);
  const cadChunksRef = useRef<Blob[]>([]);

  // Settings state
  const [autoSmsEnabled, setAutoSmsEnabled] = useState(true);
  const [bhashiniAutoCluster, setBhashiniAutoCluster] = useState(true);
  const [slaThresholdMins, setSlaThresholdMins] = useState(45);

  const activeGrievances = useMemo(
    () => grievances.filter((g) => g.status !== 'Resolved' && g.status !== 'Merged'),
    [grievances]
  );

  const resolvedGrievances = useMemo(
    () => grievances.filter((g) => g.status === 'Resolved' || g.status === 'Merged'),
    [grievances]
  );

  const filteredQueue = useMemo(() => {
    return activeGrievances.filter((g) => {
      if (queueFilter === 'p1' && g.priority !== 'P1') return false;
      if (queueFilter === 'water' && g.category !== 'Water Supply' && g.category !== 'Stormwater Drain')
        return false;
      if (queueFilter === 'roads' && g.category !== 'Roads & Potholes') return false;
      if (queueFilter === 'sanitation' && g.category !== 'Sanitation') return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        g.ticketNumber.toLowerCase().includes(q) ||
        g.title.toLowerCase().includes(q) ||
        g.landmark.toLowerCase().includes(q) ||
        g.citizenName.toLowerCase().includes(q) ||
        g.englishTranslation.toLowerCase().includes(q)
      );
    });
  }, [activeGrievances, queueFilter, searchQuery]);

  const selectedTicket = useMemo(
    () =>
      grievances.find((g) => g.id === selectedId) ||
      filteredQueue[0] ||
      activeGrievances[0] ||
      grievances[0],
    [grievances, selectedId, filteredQueue, activeGrievances]
  );

  const currentNotes =
    engineerNotes !== ''
      ? engineerNotes
      : selectedTicket?.engineerNotes ||
        'Field inspection cleared under emergency municipal protocol. Report status upon site arrival.';

  const showToast = (title: string, sub: string) => {
    setToastMsg({ title, sub });
    window.setTimeout(() => setToastMsg(null), 4500);
  };

  const handleSelectTicket = (g: Grievance) => {
    setSelectedId(g.id);
    setEngineerNotes(g.engineerNotes || '');
    if (g.assignedSquadId) {
      setSelectedSquadId(g.assignedSquadId);
    }
    setIsPlayingAudio(false);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const handleDispatchClick = async () => {
    if (!selectedTicket) return;
    setIsDispatching(true);
    try {
      const res = await onDispatch(selectedTicket.id, {
        squadId: selectedSquadId,
        engineerNotes: currentNotes,
        notifyCitizens,
      });
      showToast(
        `Work Order #${res.workOrderNumber} Dispatched!`,
        `${res.squadName} notified • SMS broadcast to ${selectedTicket.coSigners + 1} citizens sent`
      );
    } finally {
      setIsDispatching(false);
    }
  };

  const handleToggleAudio = () => {
    if (!selectedTicket) return;
    if (isPlayingAudio) {
      setIsPlayingAudio(false);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      return;
    }
    setIsPlayingAudio(true);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(selectedTicket.englishTranslation);
      utter.rate = playbackSpeed === '1.5x' ? 1.45 : 1.0;
      utter.onend = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utter);
    } else {
      globalThis.setTimeout(() => setIsPlayingAudio(false), 3500);
    }
  };

  const toggleVoiceCadMic = async () => {
    if (voiceCadRecording && cadRecorderRef.current) {
      cadRecorderRef.current.stop();
      setVoiceCadRecording(false);
      return;
    }
    setVoiceCadError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType =
        preferredTypes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ||
        'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      cadChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) cadChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(cadChunksRef.current, { type: mimeType });
        if (blob.size === 0) return;
        setVoiceCadTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              if (typeof reader.result === 'string') resolve(reader.result.split(',')[1] || '');
              else reject(new Error('Audio encoding failed.'));
            };
            reader.onerror = () => reject(new Error('Audio read failed.'));
            reader.readAsDataURL(blob);
          });
          const res = await authFetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: mimeType.split(';')[0],
              languageHint: 'en',
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Voice CAD transcription failed.');
          if (data.transcript) setVoiceCadInput(String(data.transcript));
        } catch (err: unknown) {
          setVoiceCadError(err instanceof Error ? err.message : 'Transcription error.');
        } finally {
          setVoiceCadTranscribing(false);
        }
      };
      cadRecorderRef.current = recorder;
      recorder.start();
      setVoiceCadRecording(true);
    } catch (err: unknown) {
      setVoiceCadError(err instanceof Error ? err.message : 'Microphone unavailable.');
    }
  };

  const handleVoiceCadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voiceCadInput.trim()) return;
    setVoiceCadLoading(true);
    setVoiceCadError(null);
    setVoiceCadResult(null);

    try {
      const resp = await authFetch('/api/ai/voice-cad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: voiceCadInput,
          activeTicketNumber: selectedTicket?.ticketNumber,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Voice CAD parsing failed.');
      }
      const parsed = data as VoiceCadResult;
      setVoiceCadResult(parsed);

      if (parsed.action === 'dispatch' && selectedTicket) {
        const targetSquad = parsed.squadId || selectedSquadId;
        setSelectedSquadId(targetSquad);
        const res = await onDispatch(selectedTicket.id, {
          squadId: targetSquad,
          engineerNotes: parsed.note || currentNotes,
          notifyCitizens: true,
        });
        showToast(
          `Voice CAD Executed: #${res.workOrderNumber}`,
          parsed.summary
        );
      } else if (parsed.action === 'scada_shutoff' && selectedTicket) {
        await onToggleScada(selectedTicket.id);
        showToast('SCADA Valve Command Executed', parsed.summary);
      } else if (parsed.action === 'resolve' && selectedTicket) {
        await onResolve(selectedTicket.id);
        showToast('Ticket Marked Resolved', parsed.summary);
      }
    } catch (err: unknown) {
      setVoiceCadError(err instanceof Error ? err.message : 'Voice CAD failed.');
    } finally {
      setVoiceCadLoading(false);
    }
  };

  const deployedSquadCount = squads.filter((s) => s.status !== 'Available').length;
  const p1Count = activeGrievances.filter((g) => g.priority === 'P1').length;

  const navItems: Array<{ id: EngineerNav; label: string; icon: string; section: 'field' | 'intel' }> = [
    { id: 'live-dispatch-queue', label: 'Live Dispatch Queue', icon: 'inbox', section: 'field' },
    { id: 'gis-ward-heatmap', label: 'GIS Ward Heatmap', icon: 'map', section: 'field' },
    { id: 'field-crew-squads', label: 'Field Crew Squads', icon: 'engineering', section: 'field' },
    { id: 'sla-analytics', label: 'SLA Analytics', icon: 'speed', section: 'intel' },
    { id: 'verified-resolutions', label: 'Verified Resolutions', icon: 'task_alt', section: 'intel' },
    { id: 'settings', label: 'Settings', icon: 'tune', section: 'intel' },
  ];

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col lg:flex-row">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed Left Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-72 bg-surface-container-lowest z-50 flex flex-col shadow-[0_1px_8px_rgba(0,0,0,0.06)] transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-6 flex items-center gap-3 bg-surface-container-low">
          <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-on-primary text-[24px]">
              account_balance
            </span>
          </div>
          <div className="overflow-hidden">
            <h1 className="text-lg font-bold text-primary truncate leading-tight">AMC Ward 14</h1>
            <p className="text-[10px] font-bold text-on-surface-variant truncate uppercase tracking-wider">
              North West Zone • Bodakdev
            </p>
          </div>
        </div>

        <div className="px-4 py-2 bg-surface-container-high/60 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-secondary-container animate-pulse" />
            <span className="text-[10px] text-on-surface font-semibold tracking-wider">
              DISPATCH CAD LIVE
            </span>
          </div>
          <span className="text-[10px] font-mono text-on-surface-variant">RT-1402</span>
        </div>

        <nav className="flex-1 px-4 py-4 flex flex-col gap-1 overflow-y-auto">
          <div className="px-2 py-1">
            <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
              Field Operations
            </span>
          </div>
          {navItems
            .filter((n) => n.section === 'field')
            .map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-all text-left ${
                    active
                      ? 'bg-primary-container text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}

          <div className="pt-4 px-2 py-1">
            <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
              Assurance &amp; Intel
            </span>
          </div>
          {navItems
            .filter((n) => n.section === 'intel')
            .map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNav(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-all text-left ${
                    active
                      ? 'bg-primary-container text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 bg-surface-container-low flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onOpenChatbot()}
            className="w-full py-2.5 px-3 rounded-xl bg-secondary-fixed text-on-secondary-fixed text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-secondary-fixed-dim transition-colors"
          >
            <span className="material-symbols-outlined text-base">forum</span>
            <span>AI Ops Strategist Chat</span>
          </button>
          <button
            type="button"
            onClick={onOpenLiveVoice}
            className="w-full py-2.5 px-3 rounded-xl bg-tertiary text-on-tertiary text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity"
          >
            <span className="material-symbols-outlined text-base">spatial_audio_off</span>
            <span>Live Voice Copilot</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToCitizen}
            className="w-full py-2.5 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-base">phone_android</span>
            <span>Switch to Citizen Portal</span>
          </button>
          <div className="flex items-center justify-between text-on-surface-variant text-[10px] font-semibold pt-1">
            <span>{user?.email ? user.email.split('@')[0] : 'MoHUA Core'}</span>
            {user && (
              <button
                type="button"
                onClick={signOutUser}
                className="text-error hover:underline font-bold"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-72 flex-1 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 h-20 bg-surface/90 backdrop-blur-xl z-30 shadow-[0_1px_8px_rgba(19,27,46,0.04)]">
          <div className="h-20 w-full px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-primary"
                aria-label="Open navigation"
              >
                <span className="material-symbols-outlined">menu</span>
              </button>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-primary truncate">Ahmedabad Municipal Corporation</span>
                  <span className="text-outline">•</span>
                  <span className="text-on-surface-variant hidden sm:inline">
                    Urban Development Dept
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-bold text-on-surface truncate">
                    Bodakdev Ward 14 Operations Center
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary-container/20 text-secondary text-[10px] font-semibold whitespace-nowrap">
                    {activeGrievances.length} Active Queue
                  </span>
                </div>
              </div>
            </div>

            <div className="hidden xl:flex items-center gap-6 bg-surface-container-low px-4 py-1.5 rounded-2xl">
              <div className="flex flex-col">
                <span className="text-[10px] text-outline font-bold">Open Grievances</span>
                <span className="text-sm text-on-surface font-bold tabular-nums">
                  {activeGrievances.length + 42} Pending
                </span>
              </div>
              <div className="h-6 w-[1px] bg-outline-variant" />
              <div className="flex flex-col">
                <span className="text-[10px] text-outline font-bold">Crews Deployed</span>
                <span className="text-sm text-tertiary font-bold tabular-nums">
                  {deployedSquadCount + 9}/14 Active
                </span>
              </div>
              <div className="h-6 w-[1px] bg-outline-variant" />
              <div className="flex flex-col">
                <span className="text-[10px] text-outline font-bold">Avg Response</span>
                <span className="text-sm text-secondary font-bold tabular-nums">38 Min</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenChatbot(
                    selectedTicket
                      ? `Analyze root cause & dispatch priority for ${selectedTicket.ticketNumber} (${selectedTicket.landmark})`
                      : undefined
                  )
                }
                className="h-9 px-3 rounded-full bg-secondary-fixed text-on-secondary-fixed text-xs font-bold flex items-center gap-1.5 hover:bg-secondary-fixed-dim"
              >
                <span className="material-symbols-outlined text-[16px]">psychology</span>
                <span className="hidden md:inline">AI Diagnose</span>
              </button>
              <div className="hidden sm:flex items-center gap-2 bg-surface-container-low px-3.5 py-1.5 rounded-full">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary-container" />
                <span className="text-xs font-semibold text-on-surface">On Duty</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-bold text-on-surface leading-tight">
                    Er. Hitesh Patel
                  </div>
                  <div className="text-[10px] text-on-surface-variant">
                    Asst. City Engineer (Ward 14)
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-on-primary text-[18px]">
                    person
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Priority Dispatch Alert Strip */}
        <div className="bg-secondary-container/10 px-4 sm:px-6 py-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
              warning
            </span>
            <span className="text-[10px] text-on-secondary-container font-bold uppercase shrink-0">
              Priority Dispatch Alert:
            </span>
            <p className="text-xs text-on-surface truncate">
              Main pipeline rupture reported near Prernatirth Derasar &amp; Sindhu Bhavan junction.
              {slaThresholdMins}-minute SLA breach monitor active.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-on-surface-variant">
            <span>Broadcast: 10:42 AM IST</span>
            <span className="material-symbols-outlined text-[15px]">sync</span>
          </div>
        </div>

        <main className="flex-1 px-4 sm:px-6 py-4 space-y-6 pb-24">
          {/* TOP KPI METRICS BAR */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-error-container/40 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" />
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
                  Active Ward Incidents
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-error animate-ping" />
                  {p1Count} Urgent SLA
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-on-surface tabular-nums">
                  {activeGrievances.length + 19}
                </span>
                <span className="text-xs text-on-surface-variant font-medium">
                  / {grievances.length + 25} logged today
                </span>
              </div>
              <div className="mt-2 pt-1 flex items-center justify-between text-on-surface-variant">
                <span className="text-[10px] text-error font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">warning</span> &lt;45m
                  breach risk
                </span>
                <span className="text-[10px] text-outline">Bodakdev W-14</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-tertiary-fixed/30 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" />
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
                  Today&apos;s Dispatches
                </span>
                <span className="px-2 py-0.5 rounded-full bg-tertiary-container/15 text-tertiary-container text-[10px] font-semibold">
                  {deployedSquadCount + 9} Active Units
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-tertiary tabular-nums">
                  {15 + deployedSquadCount}
                </span>
                <span className="text-xs text-on-surface-variant font-medium">Squads Fielded</span>
              </div>
              <div className="mt-2 pt-1 flex items-center justify-between">
                <div className="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden mr-3">
                  <div className="bg-tertiary-container h-full rounded-full w-[86%]" />
                </div>
                <span className="text-[10px] font-semibold shrink-0 tabular-nums">
                  86% Deployed
                </span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-secondary-fixed/40 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" />
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
                  Avg Resolution Time
                </span>
                <span className="px-2 py-0.5 rounded-full bg-secondary-container/20 text-on-secondary-container text-[10px] font-semibold">
                  Target &lt;4.0h (P1)
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-secondary tabular-nums">
                  3.4<span className="text-lg font-bold text-on-surface">h</span>
                </span>
                <span className="text-xs text-tertiary font-medium flex items-center">
                  <span className="material-symbols-outlined text-[16px]">trending_down</span> -22m
                  vs last wk
                </span>
              </div>
              <div className="mt-2 pt-1 flex items-center justify-between text-on-surface-variant">
                <span className="text-[10px] text-outline">Standard SLA: 94.2% met</span>
                <span className="material-symbols-outlined text-outline text-[16px]">schedule</span>
              </div>
            </div>

            <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-primary-fixed/40 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none" />
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
                  Bhashini Deduplication
                </span>
                <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary text-[10px] font-semibold">
                  AI Auto-Cluster
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-primary tabular-nums">42%</span>
                <span className="text-xs text-on-surface-variant font-medium">Tickets Merged</span>
              </div>
              <div className="mt-2 pt-1 flex items-center justify-between">
                <span className="text-[10px] text-primary font-medium">
                  +{selectedTicket?.coSigners || 14} Co-signers on{' '}
                  {selectedTicket?.ticketNumber.replace('#AMC-W14-', '#') || '#8921'}
                </span>
                <span className="material-symbols-outlined text-primary text-[16px]">hub</span>
              </div>
            </div>
          </section>

          {/* LIVE DISPATCH QUEUE SPLIT DESK */}
          {activeNav === 'live-dispatch-queue' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT PANE: TRIAGE QUEUE */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-[22px]">
                        inbox
                      </span>
                      <h2 className="text-lg font-bold text-on-surface">Triage Queue</h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[10px] font-bold">
                        {filteredQueue.length} Active
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-on-surface-variant text-[10px] font-semibold">
                      <span className="w-2 h-2 rounded-full bg-tertiary-container animate-pulse" />
                      Auto-Sync Live
                    </div>
                  </div>

                  {/* Search Bar */}
                  <div className="relative w-full">
                    <span className="material-symbols-outlined absolute left-3 top-2.5 text-outline text-[20px]">
                      search
                    </span>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Ticket ID, citizen, landmark, or transcript..."
                      className="w-full bg-surface-container-low pl-10 pr-10 py-2.5 rounded-full text-xs text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-highest transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setVoiceCadOpen(true)}
                      className="absolute right-2 top-1.5 p-1.5 rounded-full text-primary hover:bg-surface-container-high transition-colors"
                      title="Voice CAD Dictation"
                    >
                      <span className="material-symbols-outlined text-[18px]">mic</span>
                    </button>
                  </div>

                  {/* Filter Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {(
                      [
                        { id: 'all', label: `All (${activeGrievances.length})` },
                        { id: 'p1', label: `Priority 1 - Critical (${p1Count})` },
                        { id: 'water', label: 'Water Supply' },
                        { id: 'roads', label: 'Roads' },
                        { id: 'sanitation', label: 'Sanitation' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setQueueFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                          queueFilter === tab.id
                            ? tab.id === 'p1'
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-primary text-on-primary'
                            : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ticket Cards List */}
                <div className="flex flex-col gap-3">
                  {filteredQueue.length === 0 ? (
                    <div className="bg-surface-container-lowest rounded-2xl p-8 text-center space-y-2">
                      <p className="text-sm font-semibold text-on-surface">
                        No matching tickets in queue
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setQueueFilter('all');
                        }}
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        Reset search &amp; filters
                      </button>
                    </div>
                  ) : (
                    filteredQueue.map((g) => {
                      const isSelected = selectedTicket?.id === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleSelectTicket(g)}
                          className={`w-full text-left bg-surface-container-lowest rounded-2xl p-4 relative overflow-hidden transition-all cursor-pointer ${
                            isSelected
                              ? 'shadow-md ring-2 ring-primary'
                              : 'shadow-sm hover:shadow-md'
                          }`}
                        >
                          <div
                            className={`absolute left-0 top-0 bottom-0 w-1.5 ${
                              g.priority === 'P1'
                                ? 'bg-error'
                                : g.status === 'Squad Dispatched' || g.status === 'In Progress'
                                ? 'bg-secondary-container'
                                : 'bg-outline-variant'
                            }`}
                          />

                          <div className="flex items-start justify-between gap-2 mb-1.5 pl-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-xs font-mono font-extrabold ${
                                  isSelected ? 'text-primary' : 'text-on-surface-variant'
                                }`}
                              >
                                {g.ticketNumber}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                  g.priority === 'P1'
                                    ? 'bg-error text-on-error'
                                    : 'bg-secondary-container/20 text-on-secondary-container'
                                }`}
                              >
                                {g.priority === 'P1' ? 'Emergency P1' : `${g.priority} Priority`}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[10px] font-bold flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px]">
                                  groups
                                </span>
                                {g.coSigners} Co-signers
                              </span>
                            </div>

                            {g.status === 'Squad Dispatched' || g.status === 'In Progress' ? (
                              <span className="text-[10px] text-tertiary font-bold flex items-center gap-1 shrink-0">
                                <span className="material-symbols-outlined text-[14px]">
                                  local_shipping
                                </span>
                                {g.assignedSquadLabel || g.statusNote}
                              </span>
                            ) : (
                              <div className="flex items-center gap-1 shrink-0 bg-error-container/30 px-2 py-0.5 rounded-full text-error text-[10px] font-bold tabular-nums">
                                <span className="material-symbols-outlined text-[13px]">timer</span>
                                {Math.floor(g.slaRemainingMinutes / 60)}h{' '}
                                {g.slaRemainingMinutes % 60}m left
                              </div>
                            )}
                          </div>

                          <div className="pl-2 mb-2">
                            <h3 className="text-base font-bold text-on-surface leading-snug">
                              {g.title}
                            </h3>
                            <p className="text-xs text-on-surface-variant line-clamp-2 mt-1">
                              &ldquo;{g.originalTranscript}&rdquo;
                            </p>
                          </div>

                          <div className="pl-2 bg-surface-container-low/70 p-2.5 rounded-xl flex flex-col gap-1">
                            <div className="flex items-center justify-between text-xs text-on-surface-variant">
                              <div className="flex items-center gap-1 truncate">
                                <span className="material-symbols-outlined text-secondary text-[15px] shrink-0">
                                  pin_drop
                                </span>
                                <span className="truncate font-semibold text-on-surface">
                                  {g.landmark}
                                </span>
                              </div>
                              <span className="text-[10px] text-outline shrink-0 font-mono">
                                RTK: {g.rtkPrecision}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-on-surface-variant">
                              <span className="flex items-center gap-1">
                                <span className="material-symbols-outlined text-[13px] text-primary">
                                  record_voice_over
                                </span>
                                {g.citizenName} ({g.citizenPhone}) • {g.detectedLanguage}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface font-semibold">
                                BHASHINI VERIFIED
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* RIGHT PANE: FULL INVESTIGATION & DISPATCH DOSSIER */}
              {selectedTicket && (
                <div className="lg:col-span-7 flex flex-col gap-4">
                  {/* Dossier Master Header */}
                  <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-sm flex flex-col gap-3 relative overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-on-primary shadow-sm shrink-0">
                          <span className="material-symbols-outlined text-[28px]">
                            {selectedTicket.category === 'Water Supply'
                              ? 'water_damage'
                              : selectedTicket.category === 'Roads & Potholes'
                              ? 'add_road'
                              : 'engineering'}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-lg text-primary font-black font-mono tracking-tight">
                              TICKET {selectedTicket.ticketNumber}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                selectedTicket.status === 'Squad Dispatched'
                                  ? 'bg-tertiary-container text-on-tertiary'
                                  : 'bg-error text-on-error'
                              }`}
                            >
                              {selectedTicket.statusNote}
                            </span>
                          </div>
                          <p className="text-xs text-on-surface-variant mt-0.5">
                            {selectedTicket.engineeringWing} • {selectedTicket.landmark}
                          </p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-end justify-between gap-1">
                        <div className="flex items-center gap-1 text-tertiary-container text-[11px] font-bold bg-tertiary-container/10 px-2.5 py-1 rounded-xl">
                          <span className="material-symbols-outlined text-[15px]">chat</span>
                          WhatsApp Auto-Alert Sent ({selectedTicket.whatsappBroadcastCount} Citizens)
                        </div>
                        <div className="text-right text-[10px] text-outline">
                          AMC Ward 14 Engineering Unit • ID: ENG-HDP-09
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <div className="bg-surface-container-low p-2.5 rounded-xl">
                        <div className="text-[10px] text-outline font-bold">Jurisdiction</div>
                        <div className="text-xs text-on-surface font-bold">
                          {selectedTicket.ward}
                        </div>
                      </div>
                      <div className="bg-surface-container-low p-2.5 rounded-xl">
                        <div className="text-[10px] text-outline font-bold">Intake Channel</div>
                        <div className="text-xs text-on-surface font-bold flex items-center gap-1">
                          <span className="material-symbols-outlined text-primary text-[15px]">
                            mic
                          </span>
                          AwaazSetu Voice
                        </div>
                      </div>
                      <div className="bg-surface-container-low p-2.5 rounded-xl">
                        <div className="text-[10px] text-outline font-bold">SLA Countdown</div>
                        <div className="text-xs text-error font-black tabular-nums">
                          {String(Math.floor(selectedTicket.slaRemainingMinutes / 60)).padStart(
                            2,
                            '0'
                          )}
                          h : {String(selectedTicket.slaRemainingMinutes % 60).padStart(2, '0')}m
                          left
                        </div>
                      </div>
                      <div className="bg-surface-container-low p-2.5 rounded-xl">
                        <div className="text-[10px] text-outline font-bold">Social Validation</div>
                        <div className="text-xs text-secondary font-bold tabular-nums">
                          {selectedTicket.coSigners} Co-signers
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 1: BHASHINI MULTIMODAL AUDIO TELEMETRY */}
                  <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-sm flex flex-col gap-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-primary text-[20px]">
                          graphic_eq
                        </span>
                        <h3 className="text-base text-on-surface font-bold">
                          Bhashini Multimodal Audio Telemetry
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-container/10 text-tertiary-container text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container" />
                        AI ASR Confidence: {selectedTicket.asrConfidence}%
                      </div>
                    </div>

                    {/* Embedded Voice Player */}
                    <div className="bg-surface-container-low p-3.5 rounded-2xl flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={handleToggleAudio}
                            className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-sm"
                          >
                            <span className="material-symbols-outlined text-[22px]">
                              {isPlayingAudio ? 'pause' : 'play_arrow'}
                            </span>
                          </button>
                          <div>
                            <span className="text-xs text-on-surface font-bold">
                              0:{String(selectedTicket.audioDurationSec).padStart(2, '0')}s
                              Vernacular Note
                            </span>
                            <span className="block text-[10px] text-on-surface-variant">
                              {selectedTicket.detectedLanguage} • Citizen Audio Stream
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setPlaybackSpeed((s) => (s === '1.0x' ? '1.5x' : '1.0x'))
                          }
                          className="text-xs px-2.5 py-1 rounded-lg bg-surface-container-high font-semibold text-on-surface"
                        >
                          {playbackSpeed}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1 h-9 px-2 bg-surface-container-lowest/80 rounded-xl overflow-hidden">
                        {[
                          8, 14, 24, 32, 20, 28, 34, 16, 30, 24, 34, 20, 28, 32, 12, 24, 30, 20, 12,
                          26, 32, 16, 30, 10, 14, 22, 10, 18, 10,
                        ].map((h, i) => (
                          <div
                            key={i}
                            style={{ height: `${h}px` }}
                            className={`w-1 rounded-full transition-all ${
                              i < 22 ? 'bg-primary' : 'bg-outline-variant'
                            } ${isPlayingAudio ? 'animate-pulse' : ''}`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Dual Synchronized Transcript */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="bg-surface-container-low p-3.5 rounded-2xl flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold text-outline">
                            Original Audio Transcript
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface font-semibold">
                            ASR Raw
                          </span>
                        </div>
                        <p className="text-xs text-on-surface font-semibold leading-relaxed pt-1">
                          &ldquo;{selectedTicket.originalTranscript}&rdquo;
                        </p>
                      </div>

                      <div className="bg-primary/5 p-3.5 rounded-2xl flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold text-primary">
                            Live Bhashini Neural Translation (EN)
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-semibold">
                            NMT Model v3
                          </span>
                        </div>
                        <p className="text-xs text-on-surface font-semibold leading-relaxed pt-1">
                          &ldquo;{selectedTicket.englishTranslation}&rdquo;
                        </p>
                      </div>
                    </div>

                    {/* NLP Extracted Entity Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] uppercase tracking-wider text-outline font-bold mr-1">
                        NLP Extracted:
                      </span>
                      {selectedTicket.nlpEntities.map((entity) => (
                        <span
                          key={entity}
                          className="px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface text-[10px] font-semibold"
                        >
                          {entity}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* SECTION 2: VISUAL PROOF & GIS POSITIONING */}
                  <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-sm flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-primary text-[20px]">
                          photo_camera
                        </span>
                        <h3 className="text-base text-on-surface font-bold">
                          Citizen Visual Proof &amp; GIS Positioning
                        </h3>
                      </div>
                      <span className="text-[10px] text-outline font-semibold">
                        Multi-Sensor Validation
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                      {/* Photo Box */}
                      <div className="relative rounded-2xl overflow-hidden bg-surface-container group h-64 shadow-inner">
                        {selectedTicket.photos[0] ? (
                          <img
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            alt={selectedTicket.title}
                            src={selectedTicket.photos[0].url}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-on-surface-variant p-4 text-center">
                            <span className="material-symbols-outlined text-3xl mb-1">
                              no_photography
                            </span>
                            <span className="text-xs font-semibold">
                              Audio-only grievance logged
                            </span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-inverse-surface/90 via-inverse-surface/60 to-transparent p-3 text-inverse-on-surface">
                          <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                            <span className="flex items-center gap-1 text-tertiary-fixed">
                              <span className="material-symbols-outlined text-[14px]">
                                verified
                              </span>
                              AI Tamper-Check: PASSED
                            </span>
                            <span>{selectedTicket.loggedAgoLabel}</span>
                          </div>
                          <div className="text-[10px] font-mono text-outline-variant mt-0.5 truncate">
                            GPS: {selectedTicket.coords.lat}° N, {selectedTicket.coords.lng}° E •
                            AMC RTK ({selectedTicket.rtkPrecision})
                          </div>
                        </div>

                        {selectedTicket.photos[0] && (
                          <button
                            type="button"
                            onClick={() => setZoomPhotoUrl(selectedTicket.photos[0].url)}
                            className="absolute top-2 right-2 bg-inverse-surface/75 text-inverse-on-surface px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-sm flex items-center gap-1 hover:bg-inverse-surface"
                          >
                            <span className="material-symbols-outlined text-[14px]">zoom_in</span>
                            Full Res
                          </button>
                        )}
                      </div>

                      {/* Hyperlocal GIS Map Widget */}
                      <div className="relative rounded-2xl overflow-hidden bg-surface-container-high h-64 flex flex-col justify-between p-3">
                        <div className="relative z-10 flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded bg-surface-container-lowest/90 text-on-surface text-[10px] font-bold shadow-xs">
                            GIS Layer: W-14 Hydraulics
                          </span>
                          <span className="px-2 py-0.5 rounded bg-surface-container-lowest/90 text-primary text-[10px] font-bold shadow-xs">
                            Ward 14 Bodakdev
                          </span>
                        </div>

                        <div className="relative z-10 self-center my-auto flex flex-col items-center">
                          <div className="relative flex items-center justify-center">
                            <div className="absolute w-28 h-28 rounded-full bg-primary/10 border-2 border-primary/40 animate-pulse" />
                            <div className="absolute w-16 h-16 rounded-full bg-error/15 border border-error/50" />
                            <div className="w-8 h-8 rounded-full bg-error text-on-error flex items-center justify-center shadow-lg z-10">
                              <span className="material-symbols-outlined text-[18px]">
                                water_drop
                              </span>
                            </div>
                          </div>
                          <span className="mt-1 px-2.5 py-0.5 bg-inverse-surface text-inverse-on-surface text-[10px] font-bold rounded shadow">
                            {selectedTicket.landmark}
                          </span>
                        </div>

                        <div className="relative z-10 bg-surface-container-lowest/90 backdrop-blur-sm p-2 rounded-xl flex items-center justify-between text-[10px] font-bold shadow-xs">
                          <div className="flex items-center gap-1 text-secondary">
                            <span className="material-symbols-outlined text-[15px]">valve</span>
                            {selectedTicket.valveId
                              ? `Valve #${selectedTicket.valveId}: ${
                                  selectedTicket.valveClosed ? 'ISOLATED' : '180m East'
                                }`
                              : 'Grid Node #W14'}
                          </div>
                          <div className="flex items-center gap-1 text-tertiary-container">
                            <span className="material-symbols-outlined text-[15px]">
                              directions_car
                            </span>
                            Squad 4: 1.2km (ETA 8m)
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SECTION 3: RAPID SQUAD DISPATCH & WORK ORDER COCKPIT */}
                  <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-md flex flex-col gap-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-primary text-[20px]">
                          assignment_turned_in
                        </span>
                        <h3 className="text-base text-on-surface font-bold">
                          Rapid Squad Dispatch &amp; Work Order Cockpit
                        </h3>
                      </div>
                      <span className="text-[10px] text-outline font-semibold">
                        Er. Hitesh Patel (Authorized Signatory)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] uppercase font-bold text-outline">
                          Target Department &amp; Division
                        </label>
                        <div className="bg-surface-container-low px-3.5 py-2.5 rounded-xl text-xs text-on-surface font-semibold flex items-center justify-between">
                          <span>{selectedTicket.engineeringWing}</span>
                          <span className="material-symbols-outlined text-primary text-[18px]">
                            verified_user
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] uppercase font-bold text-outline">
                          SCADA Valve Action
                        </label>
                        <button
                          type="button"
                          onClick={() => onToggleScada(selectedTicket.id)}
                          className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                            selectedTicket.valveClosed
                              ? 'bg-tertiary-container text-on-tertiary'
                              : 'bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[18px]">
                              {selectedTicket.valveClosed ? 'check_circle' : 'lock_reset'}
                            </span>
                            {selectedTicket.valveClosed
                              ? 'Valve #SV-14B Shutoff Active'
                              : 'Request Sluice Valve #SV-14B Shutoff'}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-surface-container-lowest text-on-surface font-bold uppercase">
                            SCADA Link
                          </span>
                        </button>
                      </div>

                      <div className="md:col-span-2 flex flex-col gap-1">
                        <label className="text-[10px] uppercase font-bold text-outline">
                          Assign Immediate Maintenance Squad
                        </label>
                        <div className="relative">
                          <select
                            value={selectedSquadId}
                            onChange={(e) => setSelectedSquadId(e.target.value)}
                            className="w-full bg-surface-container-low px-3.5 py-3 rounded-xl text-xs text-on-surface font-semibold appearance-none focus:outline-none focus:bg-surface-container-high pr-10 cursor-pointer"
                          >
                            {squads.map((sq) => (
                              <option key={sq.id} value={sq.id}>
                                {sq.name} - Lead: {sq.lead} | Van {sq.vehicle} | {sq.distanceKm} km
                                away | ETA {sq.etaMinutes} mins ({sq.status})
                              </option>
                            ))}
                          </select>
                          <span className="material-symbols-outlined absolute right-3 top-2.5 text-outline pointer-events-none text-[20px]">
                            expand_more
                          </span>
                        </div>
                      </div>

                      <div className="md:col-span-2 flex flex-col gap-1">
                        <label className="text-[10px] uppercase font-bold text-outline">
                          Official Engineer Instruction Notes &amp; Permits
                        </label>
                        <textarea
                          rows={2}
                          value={currentNotes}
                          onChange={(e) => setEngineerNotes(e.target.value)}
                          className="w-full bg-surface-container-low p-3 rounded-xl text-xs text-on-surface font-medium focus:outline-none focus:bg-surface-container-high"
                        />
                      </div>

                      <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={notifyCitizens}
                            onChange={(e) => setNotifyCitizens(e.target.checked)}
                            className="w-4 h-4 rounded accent-primary cursor-pointer"
                          />
                          <span className="text-xs text-on-surface font-semibold">
                            Send real-time WhatsApp &amp; SMS status dispatch to{' '}
                            {selectedTicket.citizenName} + {selectedTicket.coSigners} Co-signers
                          </span>
                        </label>
                        <span className="text-xs font-semibold text-tertiary-container flex items-center gap-0.5">
                          <span className="material-symbols-outlined text-[16px]">
                            chevron_forward
                          </span>
                          Citizen Live Tracking URL Active
                        </span>
                      </div>
                    </div>

                    {/* Action Dock */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={async () => {
                            await onMerge(selectedTicket.id);
                            showToast(
                              `Ticket ${selectedTicket.ticketNumber} Merged`,
                              'Linked to primary Ward 14 cluster via Bhashini Deduplication.'
                            );
                          }}
                          className="px-4 py-2.5 rounded-full bg-surface-container text-on-surface-variant text-xs font-semibold hover:bg-surface-container-high flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
                        >
                          <span className="material-symbols-outlined text-[17px]">call_merge</span>
                          Merge Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onResolve(selectedTicket.id);
                            showToast(
                              `Resolved ${selectedTicket.ticketNumber}`,
                              'Moved to Verified Resolutions archive.'
                            );
                          }}
                          className="px-4 py-2.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-xs font-bold hover:opacity-90 flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
                        >
                          <span className="material-symbols-outlined text-[17px]">task_alt</span>
                          Mark Resolved
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isDispatching}
                        onClick={handleDispatchClick}
                        className={`w-full sm:w-auto px-6 py-3 rounded-full text-sm font-extrabold flex items-center justify-center gap-2 shadow-md transition-all ${
                          selectedTicket.status === 'Squad Dispatched'
                            ? 'bg-tertiary-container text-on-tertiary'
                            : 'bg-primary text-on-primary hover:bg-primary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px] text-secondary-container">
                          {selectedTicket.status === 'Squad Dispatched' ? 'check_circle' : 'bolt'}
                        </span>
                        <span>
                          {isDispatching
                            ? 'Dispatching...'
                            : selectedTicket.status === 'Squad Dispatched'
                            ? `Re-Dispatch / Update #${selectedTicket.workOrderNumber || 'WO'}`
                            : `Dispatch Squad & Issue Work Order #${
                                selectedTicket.workOrderNumber ||
                                'WO-' + selectedTicket.ticketNumber.replace(/\D/g, '').slice(-4)
                              }`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* GIS WARD HEATMAP VIEW */}
          {activeNav === 'gis-ward-heatmap' && (
            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-lg font-bold text-on-surface">
                    GIS Ward 14 Live Incident Heatmap
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Click any incident pin to open its full engineering dossier in the Dispatch
                    Queue.
                  </p>
                </div>
                <span className="text-xs font-bold text-primary bg-primary-fixed px-3 py-1 rounded-full">
                  North West Zone • Hydraulics + Roads Overlay
                </span>
              </div>

              <div className="relative w-full h-[420px] rounded-2xl overflow-hidden bg-surface-container-high border border-outline-variant/40">
                <svg
                  className="w-full h-full object-cover"
                  viewBox="0 0 800 420"
                  preserveAspectRatio="xMidYMid slice"
                  fill="none"
                >
                  <rect width="800" height="420" fill="#e8ecf8" />
                  <circle cx="350" cy="150" r="95" fill="#ba1a1a" fillOpacity="0.14" />
                  <circle cx="200" cy="245" r="85" fill="#fea619" fillOpacity="0.18" />
                  <circle cx="550" cy="180" r="75" fill="#005951" fillOpacity="0.12" />
                  <path d="M0 155 H800" stroke="#ffffff" strokeWidth="20" />
                  <path d="M250 0 V420" stroke="#ffffff" strokeWidth="18" />
                  <path d="M530 0 V420" stroke="#ffffff" strokeWidth="16" />
                </svg>

                {activeGrievances.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      handleSelectTicket(g);
                      setActiveNav('live-dispatch-queue');
                    }}
                    style={{ left: `${g.coords.mapX}%`, top: `${g.coords.mapY}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group"
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shadow-lg border-2 border-white ${
                        g.priority === 'P1' ? 'bg-error text-white' : 'bg-primary text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-lg">pin_drop</span>
                    </div>
                    <span className="mt-1 px-2 py-0.5 rounded bg-inverse-surface text-inverse-on-surface text-[10px] font-bold whitespace-nowrap">
                      {g.ticketNumber} • {g.landmark.split(',')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* FIELD CREW SQUADS VIEW */}
          {activeNav === 'field-crew-squads' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {squads.map((sq) => (
                <div
                  key={sq.id}
                  className="bg-surface-container-lowest p-5 rounded-2xl shadow-sm flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-outline">
                        {sq.unitType}
                      </span>
                      <h3 className="text-base font-bold text-on-surface mt-0.5">{sq.name}</h3>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        sq.status === 'Available'
                          ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                          : 'bg-secondary-fixed text-on-secondary-fixed'
                      }`}
                    >
                      {sq.status}
                    </span>
                  </div>

                  <div className="bg-surface-container-low p-3 rounded-xl text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-outline">Squad Lead:</span>
                      <span className="font-semibold text-on-surface">{sq.lead}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-outline">Vehicle ID:</span>
                      <span className="font-mono font-semibold text-on-surface">{sq.vehicle}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-outline">Distance / ETA:</span>
                      <span className="font-semibold text-primary tabular-nums">
                        {sq.distanceKm} km ({sq.etaMinutes} min)
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSquadId(sq.id);
                      setActiveNav('live-dispatch-queue');
                    }}
                    className="w-full py-2.5 rounded-full bg-surface-container text-primary text-xs font-bold hover:bg-surface-container-high"
                  >
                    Assign in Dispatch Cockpit →
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* SLA ANALYTICS VIEW */}
          {activeNav === 'sla-analytics' && (
            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm space-y-5">
              <div>
                <h2 className="text-lg font-bold text-on-surface">
                  Ward 14 SLA Compliance &amp; Response Analytics
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Department-level resolution times and Bhashini voice-to-dispatch performance.
                </p>
              </div>
              <div className="space-y-4">
                {[
                  { dept: 'Water Supply & Pipeline Hydraulics', sla: 96, avg: '2.9 hrs', count: 14 },
                  { dept: 'Sanitation & Solid Waste', sla: 94, avg: '3.2 hrs', count: 22 },
                  { dept: 'Roads & Asphalt Patching', sla: 89, avg: '4.1 hrs', count: 18 },
                  { dept: 'Streetlights & Electrical', sla: 92, avg: '3.6 hrs', count: 11 },
                ].map((row) => (
                  <div key={row.dept} className="bg-surface-container-low p-4 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-on-surface">{row.dept}</span>
                      <span className="text-primary tabular-nums">
                        {row.sla}% SLA Met • Avg {row.avg} ({row.count} tickets)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${row.sla}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VERIFIED RESOLUTIONS VIEW */}
          {activeNav === 'verified-resolutions' && (
            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-on-surface">
                Verified Resolutions &amp; Merged Duplicates ({resolvedGrievances.length})
              </h2>
              <div className="space-y-3">
                {resolvedGrievances.map((g) => (
                  <div
                    key={g.id}
                    className="p-4 rounded-2xl bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-primary">
                          {g.ticketNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-[10px] font-bold">
                          {g.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-on-surface mt-0.5">{g.title}</h3>
                      <p className="text-xs text-on-surface-variant">{g.landmark}</p>
                    </div>
                    <span className="text-xs font-semibold text-tertiary">{g.statusNote}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS VIEW */}
          {activeNav === 'settings' && (
            <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm space-y-4 max-w-2xl">
              <h2 className="text-lg font-bold text-on-surface">
                Ward 14 CAD &amp; Bhashini Configuration
              </h2>

              <label className="flex items-center justify-between p-4 rounded-2xl bg-surface-container-low cursor-pointer">
                <div>
                  <span className="text-sm font-bold text-on-surface block">
                    Automated WhatsApp &amp; SMS Citizen Broadcasts
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    Notify original reporter and all co-signers upon squad dispatch
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={autoSmsEnabled}
                  onChange={(e) => setAutoSmsEnabled(e.target.checked)}
                  className="w-5 h-5 accent-primary"
                />
              </label>

              <label className="flex items-center justify-between p-4 rounded-2xl bg-surface-container-low cursor-pointer">
                <div>
                  <span className="text-sm font-bold text-on-surface block">
                    Bhashini 150m Geo-Deduplication Clustering
                  </span>
                  <span className="text-xs text-on-surface-variant">
                    Automatically merge duplicate nearby voice reports into co-signer counts
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={bhashiniAutoCluster}
                  onChange={(e) => setBhashiniAutoCluster(e.target.checked)}
                  className="w-5 h-5 accent-primary"
                />
              </label>

              <div className="p-4 rounded-2xl bg-surface-container-low space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>P1 SLA Breach Alert Threshold</span>
                  <span className="text-primary tabular-nums">{slaThresholdMins} mins</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={90}
                  step={5}
                  value={slaThresholdMins}
                  onChange={(e) => setSlaThresholdMins(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* FLOATING VOICE CAD BAR */}
      <div className="fixed bottom-6 right-6 z-30 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setVoiceCadOpen(true)}
          className="hidden md:flex items-center gap-2 bg-inverse-surface/90 text-inverse-on-surface px-4 py-2.5 rounded-full shadow-lg backdrop-blur-md hover:bg-inverse-surface transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-tertiary-fixed animate-ping" />
          <span className="text-xs font-bold">
            Voice CAD Ready: &quot;Dispatch Squad 4 to Bodakdev&quot;
          </span>
        </button>
        <button
          type="button"
          onClick={() => setVoiceCadOpen(true)}
          className="w-14 h-14 rounded-full bg-primary text-on-primary shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform relative"
          title="AwaazSetu Quick Voice CAD Dictation"
        >
          <span className="material-symbols-outlined text-[28px]">mic</span>
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-secondary-container rounded-full border-2 border-surface" />
        </button>
      </div>

      {/* VOICE CAD DICTATION MODAL */}
      {voiceCadOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleVoiceCadSubmit}
            className="w-full max-w-md bg-surface-container-lowest rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center">
                  <span className="material-symbols-outlined">mic</span>
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    AwaazSetu Voice CAD Command
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Powered by Gemini AI • Selected: {selectedTicket?.ticketNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVoiceCadOpen(false)}
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-2">
              <textarea
                rows={3}
                value={voiceCadInput}
                onChange={(e) => setVoiceCadInput(e.target.value)}
                className="w-full bg-surface-container-low p-3.5 rounded-2xl text-xs font-medium text-on-surface focus:outline-none"
                placeholder='e.g. "Dispatch Squad 4 to Prernatirth Derasar and notify citizens"'
              />
              <button
                type="button"
                disabled={voiceCadTranscribing}
                onClick={() => void toggleVoiceCadMic()}
                className={`w-full h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 ${
                  voiceCadRecording
                    ? 'bg-error text-on-error animate-pulse'
                    : 'bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim'
                }`}
              >
                <span className="material-symbols-outlined text-base">
                  {voiceCadRecording ? 'stop_circle' : 'mic'}
                </span>
                <span>
                  {voiceCadTranscribing
                    ? 'Transcribing Command...'
                    : voiceCadRecording
                    ? 'Stop Dictation & Transcribe'
                    : 'Dictate Command via Mic'}
                </span>
              </button>
            </div>

            {voiceCadError && (
              <p className="text-xs font-semibold text-error bg-error-container p-2.5 rounded-xl">
                {voiceCadError}
              </p>
            )}
            {voiceCadResult && (
              <div className="p-3 rounded-xl bg-tertiary-fixed/40 text-on-tertiary-fixed-variant text-xs font-semibold">
                AI Action ({voiceCadResult.action}): {voiceCadResult.summary}
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setVoiceCadOpen(false)}
                className="px-4 py-2.5 rounded-full bg-surface-container text-on-surface text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={voiceCadLoading}
                className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold disabled:opacity-60"
              >
                {voiceCadLoading ? 'Executing...' : 'Execute Voice CAD'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PHOTO ZOOM LIGHTBOX */}
      {zoomPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomPhotoUrl(null)}
        >
          <div className="relative max-w-3xl w-full">
            <img
              src={zoomPhotoUrl}
              alt="Full resolution grievance evidence"
              className="w-full max-h-[85vh] object-contain rounded-2xl"
              referrerPolicy="no-referrer"
            />
            <button
              type="button"
              onClick={() => setZoomPhotoUrl(null)}
              className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>
      )}

      {/* DISPATCH TOAST */}
      {toastMsg && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-6 py-3.5 rounded-full shadow-2xl flex items-center gap-3">
          <span className="material-symbols-outlined text-tertiary-fixed text-[24px]">
            task_alt
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-bold">{toastMsg.title}</span>
            <span className="text-[11px] text-outline-variant">{toastMsg.sub}</span>
          </div>
        </div>
      )}
    </div>
  );
};

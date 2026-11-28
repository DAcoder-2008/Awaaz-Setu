import { useCallback, useEffect, useState } from 'react';
import type {
  AppPortal,
  CitizenTab,
  DraftGrievance,
  FieldSquad,
  Grievance,
  Language,
} from './types';
import { useAuth } from './context/AuthContext';
import { ASSETS } from './data/localization';
import { WelcomeSetupScreen } from './components/WelcomeSetupScreen';
import { CitizenHomeScreen } from './components/CitizenHomeScreen';
import { VoiceIntakeScreen } from './components/VoiceIntakeScreen';
import { GrievanceConfirmScreen } from './components/GrievanceConfirmScreen';
import { EngineerConsoleScreen } from './components/EngineerConsoleScreen';
import { CivicChatbotPanel } from './components/CivicChatbotPanel';
import { LiveVoiceModal } from './components/LiveVoiceModal';

export default function App() {
  const { user, authReady, signingIn, authError, signInWithGoogle, authFetch } = useAuth();

  const [portal, setPortal] = useState<AppPortal>('welcome');
  const [citizenTab, setCitizenTab] = useState<CitizenTab>('home');
  const [language, setLanguage] = useState<Language>('en');

  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [squads, setSquads] = useState<FieldSquad[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [intakePrefill, setIntakePrefill] = useState<string | undefined>(undefined);
  const [activeDraft, setActiveDraft] = useState<DraftGrievance | null>(null);
  const [draftSavedBanner, setDraftSavedBanner] = useState(false);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInitialPrompt, setChatInitialPrompt] = useState<string | undefined>(undefined);
  const [liveVoiceOpen, setLiveVoiceOpen] = useState(false);

  const fetchBoardData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/grievances');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load municipal grievance data.');
      }
      setGrievances(data.grievances || []);
      setSquads(data.squads || []);
      setLoadError(null);
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  }, [user, authFetch]);

  useEffect(() => {
    if (authReady && user) {
      void fetchBoardData();
    } else if (authReady && !user) {
      setGrievances([]);
      setSquads([]);
      setLoading(false);
      setLoadError(null);
    }
  }, [authReady, user, fetchBoardData]);

  const handleToggleSupport = async (id: string) => {
    const res = await authFetch(`/api/grievances/${id}/support`, { method: 'POST' });
    if (res.ok) {
      const updated: Grievance = await res.json();
      setGrievances((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    }
  };

  const handleSubmitOfficial = async (draft: DraftGrievance): Promise<Grievance> => {
    const res = await authFetch('/api/grievances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: draft.englishTranslation.slice(0, 72),
        summary: draft.englishTranslation,
        originalTranscript: draft.transcript,
        englishTranslation: draft.englishTranslation,
        detectedLanguage: draft.detectedLanguage,
        category: draft.category,
        categoryDetail: draft.categoryDetail,
        ward: draft.ward,
        zone: draft.zone,
        landmark: draft.landmark,
        address: draft.address,
        coords: draft.coords,
        urgencyLabel: draft.urgencyLabel,
        priority: draft.priority,
        targetSlaHours: draft.targetSlaHours,
        asrConfidence: draft.asrConfidence,
        audioDurationSec: draft.audioDurationSec,
        photos: draft.photos,
        nlpEntities: draft.nlpEntities,
        engineeringWing: draft.engineeringWing,
        engineerName: draft.engineerName,
        coSigningEnabled: draft.coSigningEnabled,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not submit official grievance.');
    }
    const created = data as Grievance;
    setGrievances((prev) => [created, ...prev]);
    return created;
  };

  const handleDispatch = async (
    grievanceId: string,
    payload: { squadId: string; engineerNotes: string; notifyCitizens: boolean }
  ) => {
    const res = await authFetch(`/api/grievances/${grievanceId}/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Dispatch failed.');
    }
    const updatedGrievance = data.grievance as Grievance;
    const updatedSquad = data.squad as FieldSquad;
    setGrievances((prev) => prev.map((g) => (g.id === updatedGrievance.id ? updatedGrievance : g)));
    setSquads((prev) => prev.map((s) => (s.id === updatedSquad.id ? updatedSquad : s)));
    return {
      workOrderNumber: data.workOrderNumber as string,
      squadName: updatedSquad.name,
    };
  };

  const handleToggleScada = async (grievanceId: string) => {
    const res = await authFetch(`/api/grievances/${grievanceId}/scada`, { method: 'POST' });
    if (res.ok) {
      const updated: Grievance = await res.json();
      setGrievances((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    }
  };

  const handleResolve = async (grievanceId: string) => {
    const res = await authFetch(`/api/grievances/${grievanceId}/resolve`, { method: 'POST' });
    if (res.ok) {
      const updated: Grievance = await res.json();
      setGrievances((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      void fetchBoardData();
    }
  };

  const handleMerge = async (grievanceId: string) => {
    const res = await authFetch(`/api/grievances/${grievanceId}/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetTicket: '#AMC-W14-8921' }),
    });
    if (res.ok) {
      const updated: Grievance = await res.json();
      setGrievances((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    }
  };

  const openChatbotWithPrompt = (prompt?: string) => {
    setChatInitialPrompt(prompt);
    setChatOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-fixed border-t-primary animate-spin" />
          <p className="text-sm font-semibold text-on-surface-variant">
            Initializing AwaazSetu Civic Portal...
          </p>
        </div>
      </div>
    );
  }

  // Sign-In gate when entering Citizen Portal or Engineer Console unauthenticated
  if (portal !== 'welcome' && !user) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface-container-lowest rounded-[2rem] p-8 shadow-md text-center space-y-5">
          <div className="w-20 h-20 rounded-full bg-surface-container p-1.5 mx-auto shadow-sm flex items-center justify-center">
            <img
              src={ASSETS.logo}
              alt="AwaazSetu"
              className="w-16 h-16 object-contain rounded-full"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-3 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[10px] font-bold uppercase tracking-wider">
              AMC Ward 14 • Bodakdev
            </span>
            <h1 className="text-xl font-bold text-on-surface">
              Sign in to Continue to{' '}
              {portal === 'engineer' ? 'Engineer Dispatch Console' : 'Citizen Portal'}
            </h1>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Sign in with Google to submit voice grievances, support neighborhood reports, chat
              with AwaazSetu AI, and sync live Ward 14 dispatch tickets.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-error-container text-on-error-container text-xs font-medium">
              {authError}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={signingIn}
              onClick={signInWithGoogle}
              className="w-full h-12 rounded-full bg-primary text-on-primary font-bold text-sm shadow-md hover:bg-primary-container transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-xl">verified_user</span>
              <span>{signingIn ? 'Signing in with Google...' : 'Sign in with Google'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPortal('welcome')}
              className="w-full h-11 rounded-full bg-surface-container text-on-surface-variant text-xs font-semibold hover:bg-surface-container-high"
            >
              ← Back to Welcome &amp; Language Setup
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (portal !== 'welcome' && loading && grievances.length === 0) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-full border-4 border-primary-fixed border-t-primary animate-spin" />
          <p className="text-sm font-semibold text-on-surface-variant">
            Loading Ward 14 Bodakdev Grievance Grid...
          </p>
        </div>
      </div>
    );
  }

  if (portal !== 'welcome' && loadError && grievances.length === 0) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="max-w-sm bg-surface-container-lowest p-6 rounded-3xl shadow-md text-center space-y-3">
          <span className="material-symbols-outlined text-error text-4xl">cloud_off</span>
          <h2 className="text-base font-bold text-on-surface">Connection Unavailable</h2>
          <p className="text-xs text-on-surface-variant">{loadError}</p>
          <div className="flex gap-2 justify-center">
            <button
              type="button"
              onClick={() => void fetchBoardData()}
              className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => setPortal('welcome')}
              className="px-4 py-2.5 rounded-full bg-surface-container text-on-surface text-xs font-semibold"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {portal === 'welcome' && (
        <WelcomeSetupScreen
          language={language}
          onSelectLanguage={setLanguage}
          onCompleteOnboarding={() => {
            setPortal('citizen');
            setCitizenTab('home');
          }}
          onOpenEngineerConsole={() => setPortal('engineer')}
        />
      )}

      {portal === 'citizen' && citizenTab === 'intake' && (
        <VoiceIntakeScreen
          key={intakePrefill || 'default-intake'}
          language={language}
          initialPrompt={intakePrefill}
          onBack={() => {
            setIntakePrefill(undefined);
            setCitizenTab('home');
          }}
          onProceedToConfirm={(draft) => {
            setActiveDraft(draft);
            setCitizenTab('confirm');
          }}
          onOpenLiveVoice={() => setLiveVoiceOpen(true)}
        />
      )}

      {portal === 'citizen' && citizenTab === 'confirm' && activeDraft && (
        <GrievanceConfirmScreen
          draft={activeDraft}
          onBack={() => setCitizenTab('intake')}
          onSubmitOfficial={handleSubmitOfficial}
          onSaveDraft={(draft) => {
            setActiveDraft(draft);
            setDraftSavedBanner(true);
            window.setTimeout(() => setDraftSavedBanner(false), 3000);
            setCitizenTab('home');
          }}
          onSuccessNavigate={(_ticket, dest) => {
            setActiveDraft(null);
            setIntakePrefill(undefined);
            if (dest === 'engineer') {
              setPortal('engineer');
            } else {
              setCitizenTab('track');
            }
          }}
        />
      )}

      {portal === 'citizen' && citizenTab !== 'intake' && citizenTab !== 'confirm' && (
        <CitizenHomeScreen
          language={language}
          onChangeLanguage={setLanguage}
          activeTab={citizenTab}
          onSelectTab={setCitizenTab}
          grievances={grievances}
          onToggleSupport={handleToggleSupport}
          onStartVoiceIntake={(prefill) => {
            setIntakePrefill(prefill);
            setCitizenTab('intake');
          }}
          onOpenEngineerConsole={() => setPortal('engineer')}
          onOpenWelcome={() => setPortal('welcome')}
          onOpenChatbot={openChatbotWithPrompt}
          onOpenLiveVoice={() => setLiveVoiceOpen(true)}
        />
      )}

      {portal === 'engineer' && (
        <EngineerConsoleScreen
          grievances={grievances}
          squads={squads}
          onDispatch={handleDispatch}
          onToggleScada={handleToggleScada}
          onResolve={handleResolve}
          onMerge={handleMerge}
          onSwitchToCitizen={() => {
            setPortal('citizen');
            setCitizenTab('home');
          }}
          onOpenChatbot={openChatbotWithPrompt}
          onOpenLiveVoice={() => setLiveVoiceOpen(true)}
        />
      )}

      <CivicChatbotPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        contextMode={portal === 'engineer' ? 'engineer' : 'citizen'}
        initialPrompt={chatInitialPrompt}
      />

      <LiveVoiceModal
        open={liveVoiceOpen}
        onClose={() => setLiveVoiceOpen(false)}
        mode={portal === 'engineer' ? 'engineer' : 'citizen'}
        onApplyTranscript={
          portal === 'citizen'
            ? (spokenText) => {
                setIntakePrefill(spokenText);
                setCitizenTab('intake');
              }
            : undefined
        }
      />

      {draftSavedBanner && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-inverse-surface text-inverse-on-surface px-5 py-2.5 rounded-full shadow-xl text-xs font-semibold">
          Grievance draft saved locally. Tap the Mic button anytime to resume.
        </div>
      )}
    </>
  );
}

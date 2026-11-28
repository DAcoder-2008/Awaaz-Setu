import React, { useMemo, useState } from 'react';
import type { CitizenTab, Grievance, GrievanceCategory, Language } from '../types';
import { ASSETS, LANG_COPY } from '../data/localization';
import { useAuth } from '../context/AuthContext';

interface CitizenHomeScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  activeTab: CitizenTab;
  onSelectTab: (tab: CitizenTab) => void;
  grievances: Grievance[];
  onToggleSupport: (id: string) => Promise<void>;
  onStartVoiceIntake: (prefillPrompt?: string) => void;
  onOpenEngineerConsole: () => void;
  onOpenWelcome: () => void;
  onOpenChatbot: (prompt?: string) => void;
  onOpenLiveVoice: () => void;
}

const CATEGORIES: Array<'All' | GrievanceCategory> = [
  'All',
  'Roads & Potholes',
  'Water Supply',
  'Sanitation',
  'Streetlights',
  'Stormwater Drain',
];

function getCategoryIcon(cat: GrievanceCategory): string {
  switch (cat) {
    case 'Water Supply':
      return 'water_drop';
    case 'Sanitation':
      return 'delete_sweep';
    case 'Roads & Potholes':
      return 'add_road';
    case 'Streetlights':
      return 'lightbulb';
    case 'Stormwater Drain':
      return 'flood';
    default:
      return 'report_problem';
  }
}

export const CitizenHomeScreen: React.FC<CitizenHomeScreenProps> = ({
  language,
  onChangeLanguage,
  activeTab,
  onSelectTab,
  grievances,
  onToggleSupport,
  onStartVoiceIntake,
  onOpenEngineerConsole,
  onOpenWelcome,
  onOpenChatbot,
  onOpenLiveVoice,
}) => {
  const copy = LANG_COPY[language];
  const { user, signInWithGoogle, signOutUser } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'All' | GrievanceCategory>('All');
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [helplineModalOpen, setHelplineModalOpen] = useState(false);
  const [supportingId, setSupportingId] = useState<string | null>(null);

  const cycleLanguage = () => {
    const order: Language[] = ['en', 'hi', 'gu'];
    const next = order[(order.indexOf(language) + 1) % order.length];
    onChangeLanguage(next);
  };

  const activeFeedGrievances = useMemo(() => {
    const base = grievances.filter((g) => g.status !== 'Merged');
    if (selectedCategory === 'All') return base;
    return base.filter((g) => g.category === selectedCategory);
  }, [grievances, selectedCategory]);

  const supportedCount = useMemo(
    () => grievances.filter((g) => g.supportedByUser).length,
    [grievances]
  );

  const resolvedThisWeek = useMemo(
    () => 11 + grievances.filter((g) => g.status === 'Resolved').length,
    [grievances]
  );

  const trackedGrievances = useMemo(
    () => grievances.filter((g) => g.citizenName === 'Rohit Patel' || g.supportedByUser),
    [grievances]
  );

  const handleSupport = async (id: string) => {
    setSupportingId(id);
    try {
      await onToggleSupport(id);
    } finally {
      setSupportingId(null);
    }
  };

  const renderStatusPill = (g: Grievance) => {
    if (g.status === 'Resolved') {
      return (
        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-[10px] font-bold">
          <span className="material-symbols-outlined text-xs">check_circle</span>
          <span>{g.statusNote}</span>
        </div>
      );
    }
    if (g.status === 'In Progress' || g.status === 'Squad Dispatched') {
      return (
        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed-dim/30 text-on-tertiary-fixed-variant text-[10px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-tertiary-container animate-pulse" />
          <span>{g.statusNote}</span>
        </div>
      );
    }
    if (g.priority === 'P1') {
      return (
        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-[10px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-error" />
          <span>{g.statusNote || 'Priority 1 Open'}</span>
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[10px] font-bold">
        <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
        <span>{g.statusNote || 'Under Review'}</span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top App Bar */}
      <header className="sticky top-0 w-full z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(19,27,46,0.05)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <img
              alt="AwaazSetu Civic Logo"
              className="h-9 w-9 rounded-xl object-contain"
              src={ASSETS.logo}
              referrerPolicy="no-referrer"
            />
            <div className="flex flex-col">
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold text-primary tracking-tight">AwaazSetu</span>
                <span className="text-[11px] font-medium text-on-surface-variant hidden sm:inline">
                  • Citizen Portal
                </span>
              </div>
              <span className="text-[10px] font-medium text-on-surface-variant leading-none">
                आवाज़सेतु • ગુજરાત
              </span>
            </div>
          </button>

          {/* Desktop Tab Bar */}
          <nav className="hidden lg:flex items-center gap-1 bg-surface-container-low p-1 rounded-full">
            {(
              [
                { id: 'home', label: 'Home Feed', icon: 'home' },
                { id: 'community', label: 'Ward Map', icon: 'location_city' },
                { id: 'track', label: 'Track Tickets', icon: 'assignment_turned_in' },
                { id: 'profile', label: 'Profile', icon: 'account_circle' },
              ] as const
            ).map((navItem) => (
              <button
                key={navItem.id}
                type="button"
                onClick={() => onSelectTab(navItem.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === navItem.id
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">{navItem.icon}</span>
                <span>{navItem.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={cycleLanguage}
              className="h-9 px-3 rounded-full bg-surface-container-high text-primary text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap"
              title="Switch interface language"
            >
              <span className="material-symbols-outlined text-[15px]">translate</span>
              <span>
                {language === 'gu' ? 'ગુજ' : language === 'hi' ? 'हिन्दी' : 'EN'} • ગુજ | हि | EN
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenChatbot()}
              className="h-9 px-3 rounded-full bg-secondary-fixed text-on-secondary-fixed text-xs font-bold flex items-center gap-1.5 hover:bg-secondary-fixed-dim transition-colors whitespace-nowrap"
              title="Open AwaazSetu AI Civic Assistant"
            >
              <span className="material-symbols-outlined text-[16px]">forum</span>
              <span className="hidden md:inline">AI Sahayak</span>
            </button>

            <button
              type="button"
              onClick={onOpenEngineerConsole}
              className="hidden sm:inline-flex h-9 px-3.5 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-bold items-center gap-1.5 hover:bg-primary-fixed-dim transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]">engineering</span>
              <span>Engineer Console</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="relative flex items-center rounded-full focus:outline-none"
              aria-label="Citizen Profile"
            >
              <img
                alt={user?.displayName || 'Rohit Patel'}
                className="w-9 h-9 rounded-full object-cover ring-2 ring-primary-fixed"
                src={user?.photoURL || ASSETS.citizenAvatar}
                referrerPolicy="no-referrer"
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-28 lg:pb-12">
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (Welcome, Hero Voice Intake, Quick Stats, Helpline) */}
            <div className="lg:col-span-5 flex flex-col space-y-4">
              {/* Top Citizen Welcome & Ward Status */}
              <div className="flex flex-col bg-surface-container-lowest rounded-2xl p-4 shadow-sm relative">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1">
                      <span className="text-xl font-semibold text-on-surface">{copy.greeting}</span>
                      <span className="text-lg">🙏</span>
                    </div>
                    <span className="text-xs text-on-surface-variant font-medium">
                      {copy.greetingNative}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen((prev) => !prev)}
                    className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-primary hover:bg-surface-container-highest transition-colors relative"
                    aria-label="Ward Notifications"
                  >
                    <span className="material-symbols-outlined text-[22px]">
                      notifications_active
                    </span>
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-secondary-container" />
                  </button>
                </div>

                {notificationsOpen && (
                  <div className="mt-3 p-3 rounded-xl bg-surface-container-low text-xs space-y-1.5 border border-outline-variant/40">
                    <div className="font-bold text-primary flex items-center justify-between">
                      <span>Ward 14 Live Updates</span>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-on-surface-variant hover:text-on-surface"
                      >
                        Close
                      </button>
                    </div>
                    <p className="text-on-surface-variant">
                      • #AMC-W14-8920: Ward 14 Sanitation Squad dispatched near Judge Bungalow.
                    </p>
                    <p className="text-on-surface-variant">
                      • #AMC-W14-8908: Squad B patching Pakwan Crossroad crater.
                    </p>
                  </div>
                )}

                <div className="mt-3 pt-1 flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-semibold">
                    <span className="material-symbols-outlined text-[15px] text-primary">
                      location_on
                    </span>
                    <span>Bodakdev, Ward 14 • AMC</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-container/15 text-tertiary-container text-[11px] font-semibold">
                    <span className="w-2 h-2 rounded-full bg-tertiary-fixed-dim animate-pulse" />
                    <span>Ward Response: ~4.2 hrs</span>
                  </div>
                </div>
              </div>

              {/* Hero Voice Intake CTA Card */}
              <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-primary-container to-secondary-container p-6 text-on-primary shadow-md">
                <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-secondary-fixed/20 blur-2xl pointer-events-none" />
                <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-full bg-tertiary-fixed/15 blur-xl pointer-events-none" />

                <div className="relative z-10 flex flex-col">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-on-primary/15 text-on-primary text-[11px] font-bold backdrop-blur-md">
                      <span className="material-symbols-outlined text-[13px]">graphic_eq</span>
                      AI Voice Assistant • ભાષા આધારિત
                    </span>
                    <span className="material-symbols-outlined text-secondary-fixed text-[20px]">
                      verified
                    </span>
                  </div>

                  <div className="mt-3">
                    <h2 className="text-2xl font-bold text-on-primary leading-tight">
                      {copy.speakHeadline}
                    </h2>
                    <p className="text-sm text-on-primary-container mt-0.5 font-medium">
                      {copy.speakSubtitle}
                    </p>
                  </div>

                  {/* Tactile Audio Record Area */}
                  <button
                    type="button"
                    onClick={() => onStartVoiceIntake()}
                    className="my-4 w-full text-left flex items-center gap-4 p-2.5 bg-on-primary/10 hover:bg-on-primary/15 rounded-2xl backdrop-blur-md transition-colors group"
                  >
                    <div className="relative w-14 h-14 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-lg group-active:scale-95 transition-transform shrink-0">
                      <span className="absolute inset-0 rounded-full bg-secondary-container/40 animate-ping" />
                      <span className="material-symbols-outlined text-[28px] relative z-10">
                        mic
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-sm text-on-primary font-semibold truncate">
                        {copy.tapToRecord}
                      </span>
                      <span className="text-[11px] text-on-primary-container truncate">
                        Natural Voice • Automatic ward dispatch
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-on-primary/80 pr-2">
                      arrow_forward
                    </span>
                  </button>

                  {/* Quick Issue Prompt Pills */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] text-on-primary-container font-semibold tracking-wider uppercase">
                      Or try speaking:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onStartVoiceIntake(
                            'SG હાઈવે પર બોડકદેવ પાસે પીવાના પાણીની પાઈપલાઈન તૂટી ગઈ છે અને પાણી વહી રહ્યું છે.'
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-on-primary/15 hover:bg-on-primary/25 text-on-primary text-[11px] font-medium transition-colors text-left"
                      >
                        🗣️ &quot;Broken water pipeline on SG Highway&quot;
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onStartVoiceIntake(
                            'जज बंगलो क्रॉसवॉक के पास कचरा पेटी ओवरफ्लो हो रही है, तुरंत सफाई करवाएं।'
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-on-primary/15 hover:bg-on-primary/25 text-on-primary text-[11px] font-medium transition-colors text-left"
                      >
                        🗣️ &quot;Garbage overflow near Judge Bungalow&quot;
                      </button>
                    </div>
                  </div>

                  {/* Real-Time Voice Call & AI Chat Quick Row */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-on-primary/15">
                    <button
                      type="button"
                      onClick={onOpenLiveVoice}
                      className="h-10 px-3 rounded-full bg-on-primary/15 hover:bg-on-primary/25 text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        spatial_audio_off
                      </span>
                      <span>Live Voice Call</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChatbot()}
                      className="h-10 px-3 rounded-full bg-on-primary text-primary hover:opacity-95 text-xs font-bold flex items-center justify-center gap-1.5 transition-opacity"
                    >
                      <span className="material-symbols-outlined text-[16px]">forum</span>
                      <span>Ask AI Sahayak</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Stats Row */}
              <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col p-3 rounded-2xl bg-surface-container-lowest shadow-sm">
                  <div className="flex items-center justify-between text-tertiary">
                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    <span className="text-[10px] font-semibold text-tertiary">Ward 14</span>
                  </div>
                  <span className="mt-2 text-xl font-bold text-on-surface tabular-nums">
                    {resolvedThisWeek}
                  </span>
                  <span className="text-[11px] text-on-surface-variant leading-tight">
                    Resolved this week
                  </span>
                </div>

                <div className="flex flex-col p-3 rounded-2xl bg-surface-container-lowest shadow-sm">
                  <div className="flex items-center justify-between text-secondary">
                    <span className="material-symbols-outlined text-[18px]">thumb_up</span>
                    <span className="text-[10px] font-semibold text-secondary">Active</span>
                  </div>
                  <span className="mt-2 text-xl font-bold text-on-surface tabular-nums">
                    {supportedCount}
                  </span>
                  <span className="text-[11px] text-on-surface-variant leading-tight">
                    Supported by you
                  </span>
                </div>

                <div className="flex flex-col p-3 rounded-2xl bg-surface-container-lowest shadow-sm">
                  <div className="flex items-center justify-between text-primary">
                    <span className="material-symbols-outlined text-[18px]">timer</span>
                    <span className="text-[10px] font-semibold text-primary">AMC SLA</span>
                  </div>
                  <span className="mt-2 text-xl font-bold text-on-surface tabular-nums">88%</span>
                  <span className="text-[11px] text-on-surface-variant leading-tight">
                    On-time closure
                  </span>
                </div>
              </div>

              {/* Emergency Civic Quick Contact Bar */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-surface-container-low shadow-sm">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]">phone_in_talk</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm text-on-surface font-bold leading-tight">
                      AMC Rapid Civic Helpline
                    </span>
                    <span className="text-[11px] text-on-surface-variant">
                      Toll Free 155303 • Water &amp; Road Emergency
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHelplineModalOpen(true)}
                  className="px-3.5 py-2 rounded-full bg-surface-container-highest text-primary text-xs font-bold active:scale-95 transition-transform flex items-center gap-1"
                >
                  <span>Call</span>
                  <span className="material-symbols-outlined text-[15px]">call</span>
                </button>
              </div>
            </div>

            {/* Right Column: Grievances Feed */}
            <div className="lg:col-span-7 flex flex-col space-y-3">
              <div className="flex flex-col">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-4 bg-primary rounded-full" />
                    <h3 className="text-lg font-bold text-on-surface">{copy.activeInWard}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTab('community')}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-surface-container-high text-primary text-xs font-semibold active:scale-95 transition-transform"
                  >
                    <span className="material-symbols-outlined text-[16px]">map</span>
                    <span>{copy.viewOnMap}</span>
                  </button>
                </div>

                {/* Category Filter Chips */}
                <div className="flex items-center gap-1.5 overflow-x-auto py-3 no-scrollbar">
                  {CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat;
                    const count =
                      cat === 'All'
                        ? grievances.filter((g) => g.status !== 'Merged').length
                        : grievances.filter((g) => g.status !== 'Merged' && g.category === cat)
                            .length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                        }`}
                      >
                        {cat === 'All' ? `All Issues (${count})` : `${cat} (${count})`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Feed Cards */}
              <div className="flex flex-col space-y-4">
                {activeFeedGrievances.map((g) => (
                  <article
                    key={g.id}
                    className="flex flex-col bg-surface-container-lowest rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-secondary text-[18px]">
                          {getCategoryIcon(g.category)}
                        </span>
                        <span className="text-xs font-bold text-on-surface">
                          {g.categoryDetail || g.category}
                        </span>
                        <span className="text-[11px] font-mono text-outline">
                          {g.ticketNumber}
                        </span>
                      </div>
                      {renderStatusPill(g)}
                    </div>

                    <h4 className="mt-2.5 text-base font-bold text-on-surface leading-snug">
                      {g.title}
                    </h4>
                    <p className="text-sm text-on-surface-variant mt-1 line-clamp-2">{g.summary}</p>

                    {g.photos.length === 1 && (
                      <div className="relative mt-3 rounded-2xl overflow-hidden h-44 bg-surface-container">
                        <img
                          className="w-full h-full object-cover"
                          alt={g.title}
                          src={g.photos[0].url}
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-inverse-surface/80 text-inverse-on-surface text-[10px] font-medium backdrop-blur-sm flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">schedule</span>
                          <span>
                            Reported {g.loggedAgoLabel} • {g.assignedSquadLabel || 'Ward 14 Queue'}
                          </span>
                        </div>
                      </div>
                    )}

                    {g.photos.length >= 2 && (
                      <div className="grid grid-cols-2 gap-2 mt-3">
                        <div className="relative rounded-2xl overflow-hidden h-28 bg-surface-container">
                          <img
                            className="w-full h-full object-cover"
                            alt={g.title}
                            src={g.photos[0].url}
                            referrerPolicy="no-referrer"
                          />
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-inverse-surface/80 text-inverse-on-surface text-[10px]">
                            Photo 1
                          </span>
                        </div>
                        <div className="relative rounded-2xl overflow-hidden h-28 bg-surface-container-high">
                          <img
                            className="w-full h-full object-cover"
                            alt={`${g.title} street view`}
                            src={g.photos[1].url}
                            referrerPolicy="no-referrer"
                          />
                          <span className="absolute inset-0 bg-on-surface/35 flex items-center justify-center text-on-primary text-xs font-bold backdrop-blur-[1px]">
                            {g.photos.length > 2 ? `+${g.photos.length - 1} More` : 'Street View'}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="mt-3 pt-2.5 flex items-center justify-between border-t border-surface-container-high/50">
                      <div className="flex items-center gap-1 text-secondary text-xs font-semibold tabular-nums">
                        <span className="material-symbols-outlined text-[16px] text-secondary-container">
                          {g.coSigners >= 30 ? 'local_fire_department' : 'group'}
                        </span>
                        <span>{g.coSigners} residents supported</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={supportingId === g.id}
                          onClick={() => handleSupport(g.id)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all ${
                            g.supportedByUser
                              ? 'bg-secondary-fixed text-on-secondary-fixed'
                              : 'bg-primary text-on-primary shadow-sm'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {g.supportedByUser ? 'check' : 'thumb_up'}
                          </span>
                          <span>
                            {g.supportedByUser ? `Supported (${g.coSigners})` : 'Support (+1)'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedGrievance(g)}
                          aria-label="View complaint details"
                          className="w-9 h-9 rounded-full bg-surface-container-high text-primary flex items-center justify-center active:scale-95 transition-transform"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            chevron_right
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* COMMUNITY WARD MAP TAB */}
        {activeTab === 'community' && (
          <div className="space-y-4 max-w-5xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-lowest p-4 rounded-2xl shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-on-surface">
                  Bodakdev Ward 14 Live Issue Map
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Tap any geo-pinned civic marker to inspect evidence or co-sign for faster SLA
                  dispatch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartVoiceIntake()}
                className="px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 self-start"
              >
                <span className="material-symbols-outlined text-base">mic</span>
                <span>Report Nearby Issue</span>
              </button>
            </div>

            <div className="relative w-full h-[380px] sm:h-[440px] rounded-[2rem] overflow-hidden bg-surface-container-high shadow-sm border border-outline-variant/40">
              <svg
                className="w-full h-full object-cover"
                viewBox="0 0 800 440"
                preserveAspectRatio="xMidYMid slice"
                fill="none"
              >
                <rect width="800" height="440" fill="#e8ecf8" />
                <rect x="30" y="30" width="180" height="110" rx="10" fill="#dce3f6" />
                <rect x="240" y="30" width="240" height="110" rx="10" fill="#dce3f6" />
                <rect x="510" y="30" width="260" height="110" rx="10" fill="#dce3f6" />
                <rect x="30" y="185" width="210" height="220" rx="10" fill="#dce3f6" />
                <rect x="275" y="185" width="230" height="220" rx="10" fill="#cdebe6" />
                <rect x="535" y="185" width="235" height="220" rx="10" fill="#dce3f6" />
                <path d="M0 160 H800" stroke="#ffffff" strokeWidth="22" />
                <path
                  d="M0 160 H800"
                  stroke="#fea619"
                  strokeWidth="2"
                  strokeDasharray="8 8"
                  opacity="0.6"
                />
                <path d="M255 0 V440" stroke="#ffffff" strokeWidth="20" />
                <path d="M520 0 V440" stroke="#ffffff" strokeWidth="18" />
                <text x="295" y="295" fill="#005951" fontSize="14" fontWeight="700">
                  Prernatirth Civic Park
                </text>
                <text x="35" y="154" fill="#454652" fontSize="12" fontWeight="600">
                  Satellite - Bodakdev Link Rd
                </text>
                <text x="535" y="154" fill="#454652" fontSize="12" fontWeight="600">
                  Judges Bungalow Marg
                </text>
                <text x="265" y="42" fill="#454652" fontSize="12" fontWeight="600">
                  SG Highway Corridor
                </text>
              </svg>

              {grievances
                .filter((g) => g.status !== 'Merged')
                .map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGrievance(g)}
                    style={{ left: `${g.coords.mapX}%`, top: `${g.coords.mapY}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center focus:outline-none"
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shadow-lg border-2 border-white transition-transform group-hover:scale-110 ${
                        g.status === 'Resolved'
                          ? 'bg-tertiary-container text-white'
                          : g.priority === 'P1'
                          ? 'bg-error text-white'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {getCategoryIcon(g.category)}
                      </span>
                    </div>
                    <span className="mt-1 px-2 py-0.5 rounded bg-inverse-surface/90 text-inverse-on-surface text-[10px] font-bold shadow whitespace-nowrap">
                      {g.landmark.split(',')[0]} ({g.coSigners})
                    </span>
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* TRACK GRIEVANCES TAB */}
        {activeTab === 'track' && (
          <div className="space-y-4 max-w-4xl mx-auto">
            <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-lg font-bold text-on-surface">
                  My Reported &amp; Supported Grievances
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Live sync with AMC Ward 14 Engineer Dispatch Console
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartVoiceIntake()}
                className="px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base">add</span>
                <span>New Voice Report</span>
              </button>
            </div>

            {trackedGrievances.length === 0 ? (
              <div className="bg-surface-container-lowest p-8 rounded-2xl text-center space-y-3">
                <p className="text-sm text-on-surface-variant">
                  No tracked grievances yet. Report or support a neighborhood issue to track live
                  squad dispatch.
                </p>
                <button
                  type="button"
                  onClick={() => onStartVoiceIntake()}
                  className="px-5 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold"
                >
                  Speak a Grievance
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {trackedGrievances.map((g) => (
                  <div
                    key={g.id}
                    className="bg-surface-container-lowest p-4 rounded-2xl shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-primary">
                            {g.ticketNumber}
                          </span>
                          {g.workOrderNumber && (
                            <span className="text-[11px] font-mono text-tertiary font-semibold">
                              • #{g.workOrderNumber}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-on-surface mt-0.5">{g.title}</h3>
                        <p className="text-xs text-on-surface-variant">{g.landmark}</p>
                      </div>
                      {renderStatusPill(g)}
                    </div>

                    {/* Progress Steps */}
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {[
                        { label: 'Voice Logged', done: true },
                        { label: 'Ward Routed', done: true },
                        {
                          label: 'Squad Dispatched',
                          done:
                            g.status === 'In Progress' ||
                            g.status === 'Squad Dispatched' ||
                            g.status === 'Resolved',
                        },
                        { label: 'Resolved', done: g.status === 'Resolved' },
                      ].map((step) => (
                        <div key={step.label} className="flex flex-col gap-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              step.done ? 'bg-tertiary-container' : 'bg-surface-container-highest'
                            }`}
                          />
                          <span
                            className={`text-[10px] font-semibold ${
                              step.done ? 'text-tertiary' : 'text-outline'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-surface-container-high/50 text-xs">
                      <span className="text-on-surface-variant">
                        {g.assignedSquadLabel
                          ? `Assigned: ${g.assignedSquadLabel}`
                          : `Assigned Wing: ${g.engineeringWing}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedGrievance(g)}
                        className="font-bold text-primary hover:underline"
                      >
                        View Dossier →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="bg-surface-container-lowest p-6 rounded-[2rem] shadow-sm flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                <img
                  src={user?.photoURL || ASSETS.citizenAvatar}
                  alt={user?.displayName || 'Rohit Patel'}
                  className="w-16 h-16 rounded-full object-cover ring-4 ring-primary-fixed"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h2 className="text-xl font-bold text-on-surface">
                    {user?.displayName || 'Rohit Patel'}
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    {user?.email || '+91 98250 41820'} • Bodakdev, Ward 14 (AMC North West Zone)
                  </p>
                  <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-tertiary">
                    <span className="material-symbols-outlined text-sm">verified</span>
                    Verified Citizen Grid Member
                  </span>
                </div>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={signOutUser}
                  className="px-4 py-2 rounded-full bg-surface-container text-on-surface-variant hover:text-error text-xs font-bold"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-4 py-2 rounded-full bg-primary text-on-primary text-xs font-bold"
                >
                  Sign in with Google
                </button>
              )}
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-on-surface">Voice Language Preference</h3>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'gu', label: 'ગુજરાતી' },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => onChangeLanguage(l.code)}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
                      language === l.code
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-on-surface">
                  Municipal Operations Access
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Switch to the AMC Ward 14 Engineer Dispatch Console to triage &amp; dispatch field
                  squads.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenEngineerConsole}
                className="px-4 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold whitespace-nowrap"
              >
                Open Engineer Console →
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenWelcome}
              className="w-full py-3 rounded-full bg-surface-container text-on-surface-variant text-xs font-bold hover:bg-surface-container-high"
            >
              Return to Welcome &amp; Language Setup
            </button>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Stitch design) */}
      <nav className="lg:hidden fixed bottom-0 w-full z-40 bg-surface/95 backdrop-blur-xl shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="relative flex items-center justify-around h-20 px-2 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] ${
              activeTab === 'home' ? 'text-primary font-semibold' : 'text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-2xl">home</span>
            <span className="text-[10px] font-bold mt-0.5">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('community')}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] ${
              activeTab === 'community' ? 'text-primary font-semibold' : 'text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-2xl">location_city</span>
            <span className="text-[10px] font-bold mt-0.5">Community</span>
          </button>

          <div className="relative -top-5 flex flex-col items-center">
            <button
              type="button"
              onClick={() => onStartVoiceIntake()}
              className="w-14 h-14 rounded-full bg-gradient-to-tr from-primary to-secondary-container text-on-primary flex items-center justify-center shadow-[0_6px_16px_rgba(52,70,165,0.35)] ring-4 ring-surface active:scale-95 transition-all"
              aria-label="Report grievance by voice"
            >
              <span className="material-symbols-outlined text-3xl">mic</span>
            </button>
            <span className="text-[10px] text-primary font-bold mt-1">Report</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('track')}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] ${
              activeTab === 'track' ? 'text-primary font-semibold' : 'text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-2xl">assignment_turned_in</span>
            <span className="text-[10px] font-bold mt-0.5">Track</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] ${
              activeTab === 'profile' ? 'text-primary font-semibold' : 'text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-2xl">account_circle</span>
            <span className="text-[10px] font-bold mt-0.5">Profile</span>
          </button>
        </div>
      </nav>

      {/* Grievance Detail Modal */}
      {selectedGrievance && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-mono font-bold text-primary">
                  {selectedGrievance.ticketNumber}
                </span>
                <h3 className="text-lg font-bold text-on-surface mt-0.5">
                  {selectedGrievance.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGrievance(null)}
                className="w-9 h-9 rounded-full hover:bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {selectedGrievance.photos[0] && (
              <img
                src={selectedGrievance.photos[0].url}
                alt={selectedGrievance.title}
                className="w-full h-48 object-cover rounded-2xl"
                referrerPolicy="no-referrer"
              />
            )}

            <div className="bg-surface-container-low p-3.5 rounded-2xl space-y-1.5">
              <span className="text-[10px] font-bold uppercase text-outline">
                Citizen Voice Transcript ({selectedGrievance.detectedLanguage})
              </span>
              <p className="text-sm font-medium text-on-surface">
                &ldquo;{selectedGrievance.originalTranscript}&rdquo;
              </p>
              <p className="text-xs text-on-surface-variant italic">
                English: &ldquo;{selectedGrievance.englishTranslation}&rdquo;
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-surface-container p-3 rounded-xl">
                <span className="text-outline block">Location</span>
                <span className="font-semibold text-on-surface">{selectedGrievance.landmark}</span>
              </div>
              <div className="bg-surface-container p-3 rounded-xl">
                <span className="text-outline block">Assigned Wing</span>
                <span className="font-semibold text-on-surface">
                  {selectedGrievance.engineeringWing}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await handleSupport(selectedGrievance.id);
                    setSelectedGrievance(null);
                  }}
                  className="px-4 py-2.5 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">thumb_up</span>
                  <span>
                    {selectedGrievance.supportedByUser ? 'Remove Support' : 'Support This Report'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ticketNum = selectedGrievance.ticketNumber;
                    setSelectedGrievance(null);
                    onOpenChatbot(
                      `What is the current dispatch status and SLA timeline for ${ticketNum}?`
                    );
                  }}
                  className="px-3.5 py-2.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-xs font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">forum</span>
                  <span>Ask AI</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGrievance(null)}
                className="px-4 py-2.5 rounded-full bg-surface-container text-on-surface text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Helpline Modal */}
      {helplineModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-surface-container-lowest rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                <span className="material-symbols-outlined">phone_in_talk</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface">AMC Rapid Civic Helpline</h3>
                <p className="text-xs text-on-surface-variant">24x7 Emergency Control Room</p>
              </div>
            </div>
            <div className="bg-surface-container-low p-4 rounded-2xl space-y-1 text-center">
              <span className="text-xs text-on-surface-variant">Toll Free Number</span>
              <p className="text-2xl font-bold font-mono text-primary tabular-nums">155303</p>
              <span className="text-[11px] text-on-surface-variant">
                North West Zone • Ward 14 Bodakdev Direct Desk
              </span>
            </div>
            <div className="flex gap-2">
              <a
                href="tel:155303"
                className="flex-1 h-11 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base">call</span>
                <span>Dial 155303</span>
              </a>
              <button
                type="button"
                onClick={() => setHelplineModalOpen(false)}
                className="px-4 h-11 rounded-full bg-surface-container text-on-surface text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

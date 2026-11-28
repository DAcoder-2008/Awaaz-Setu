export type Language = 'en' | 'hi' | 'gu';

export type GrievanceCategory =
  | 'Water Supply'
  | 'Sanitation'
  | 'Roads & Potholes'
  | 'Streetlights'
  | 'Stormwater Drain';

export type GrievanceStatus =
  | 'Open'
  | 'Under Review'
  | 'In Progress'
  | 'Squad Dispatched'
  | 'Resolved'
  | 'Merged';

export type PriorityLevel = 'P1' | 'P2' | 'P3';

export interface GrievancePhoto {
  id: string;
  url: string;
  filename: string;
  caption?: string;
  geoTagged: boolean;
  timestamp: string;
  coordsLabel: string;
}

export interface Grievance {
  id: string;
  ticketNumber: string;
  workOrderNumber?: string;
  title: string;
  summary: string;
  originalTranscript: string;
  englishTranslation: string;
  detectedLanguage: string;
  category: GrievanceCategory;
  categoryDetail: string;
  ward: string;
  zone: string;
  landmark: string;
  address: string;
  coords: { lat: number; lng: number; mapX: number; mapY: number };
  rtkPrecision: string;
  urgencyLabel: string;
  priority: PriorityLevel;
  status: GrievanceStatus;
  statusNote: string;
  slaRemainingMinutes: number;
  targetSlaHours: number;
  loggedAgoLabel: string;
  createdAt: string;
  citizenName: string;
  citizenPhone: string;
  coSigners: number;
  supportedByUser: boolean;
  photos: GrievancePhoto[];
  audioDurationSec: number;
  asrConfidence: number;
  assignedSquadId?: string;
  assignedSquadLabel?: string;
  engineerNotes?: string;
  engineeringWing: string;
  engineerName: string;
  nlpEntities: string[];
  valveId?: string;
  valveClosed?: boolean;
  whatsappBroadcastCount: number;
  mergedIntoTicket?: string;
  resolvedAt?: string;
}

export interface FieldSquad {
  id: string;
  name: string;
  unitType: string;
  lead: string;
  vehicle: string;
  distanceKm: number;
  etaMinutes: number;
  status: 'Available' | 'Deployed' | 'En Route';
  activeTicketId?: string;
  ward: string;
  phone: string;
}

export interface DraftGrievance {
  transcript: string;
  englishTranslation: string;
  detectedLanguage: string;
  category: GrievanceCategory;
  categoryDetail: string;
  ward: string;
  zone: string;
  landmark: string;
  address: string;
  coords: { lat: number; lng: number; mapX: number; mapY: number };
  urgencyLabel: string;
  priority: PriorityLevel;
  targetSlaHours: number;
  asrConfidence: number;
  audioDurationSec: number;
  photos: GrievancePhoto[];
  nlpEntities: string[];
  engineeringWing: string;
  engineerName: string;
  coSigningEnabled: boolean;
}

export interface AiAnalysisResult {
  englishTranslation: string;
  detectedLanguage: string;
  ward: string;
  landmark: string;
  category: GrievanceCategory;
  categoryDetail: string;
  urgencyLabel: string;
  priority: PriorityLevel;
  targetSlaHours: number;
  confidence: number;
  suggestedTitle: string;
  suggestedSummary: string;
  nlpEntities: string[];
}

export interface VoiceCadResult {
  action: 'dispatch' | 'scada_shutoff' | 'resolve' | 'filter' | 'unknown';
  ticketNumber?: string;
  squadId?: string;
  note?: string;
  summary: string;
}

export type ChatRoleMode = 'sahayak' | 'fast_faq' | 'ops_strategist' | 'root_cause';

export interface ChatSessionItem {
  id: number;
  roleMode: ChatRoleMode;
  model: string;
  title: string;
  createdAt: string;
}

export interface ChatMessageItem {
  id: number;
  sessionId: number;
  sender: 'user' | 'model';
  content: string;
  modelUsed?: string | null;
  createdAt: string;
}

export type AppPortal = 'welcome' | 'citizen' | 'engineer';
export type CitizenTab = 'home' | 'community' | 'intake' | 'confirm' | 'track' | 'profile';
export type EngineerNav =
  | 'live-dispatch-queue'
  | 'gis-ward-heatmap'
  | 'field-crew-squads'
  | 'sla-analytics'
  | 'verified-resolutions'
  | 'settings';

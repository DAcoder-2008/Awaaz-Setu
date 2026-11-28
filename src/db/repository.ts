import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatMessages,
  chatSessions,
  grievances,
  grievanceSupports,
  squads,
} from './schema.ts';
import type {
  ChatMessageItem,
  ChatRoleMode,
  ChatSessionItem,
  FieldSquad,
  Grievance,
  GrievanceCategory,
  GrievanceStatus,
  PriorityLevel,
} from '../types.ts';

const INITIAL_SQUADS: Array<typeof squads.$inferInsert> = [
  {
    id: 'squad-4',
    name: 'Squad 4 (Hydraulic Leak Repair Unit)',
    unitType: 'Water & Pipeline Hydraulics',
    lead: 'M. Solanki',
    vehicle: 'GJ-01-CZ-4412',
    distanceKm: 1.2,
    etaMinutes: 8,
    status: 'Available',
    ward: 'Ward 14 • Bodakdev',
    phone: '+91 98251 44120',
  },
  {
    id: 'squad-2',
    name: 'Squad 2 (General Pipeline Squad)',
    unitType: 'Water Distribution Maintenance',
    lead: 'K. Vaghela',
    vehicle: 'GJ-01-AH-8109',
    distanceKm: 3.4,
    etaMinutes: 22,
    status: 'Available',
    ward: 'Ward 14 • Bodakdev',
    phone: '+91 98251 81090',
  },
  {
    id: 'squad-7',
    name: 'Squad 7 (Emergency Water Tanker Fleet)',
    unitType: '4000L Potable Support Unit',
    lead: 'R. Parmar',
    vehicle: 'GJ-01-G-7721',
    distanceKm: 2.1,
    etaMinutes: 14,
    status: 'Available',
    ward: 'Ward 14 • Bodakdev',
    phone: '+91 98251 77210',
  },
  {
    id: 'squad-c',
    name: 'Squad C (Stormwater Jetting Unit)',
    unitType: 'Drainage & Desilting Suction',
    lead: 'D. Chauhan',
    vehicle: 'GJ-01-BZ-3190',
    distanceKm: 0.9,
    etaMinutes: 6,
    status: 'En Route',
    activeTicketId: 'g-8919',
    ward: 'Ward 14 • Bodakdev',
    phone: '+91 98251 31900',
  },
  {
    id: 'squad-b',
    name: 'Squad B (Hot-Mix Asphalt Repair)',
    unitType: 'Road & Bitumen Patching',
    lead: 'P. Rathod',
    vehicle: 'GJ-01-CX-5504',
    distanceKm: 0.3,
    etaMinutes: 2,
    status: 'Deployed',
    activeTicketId: 'g-8908',
    ward: 'Ward 14 • Bodakdev',
    phone: '+91 98251 55040',
  },
  {
    id: 'squad-14-san',
    name: 'Ward 14 Sanitation Squad',
    unitType: 'Solid Waste Compactor Fleet',
    lead: 'J. Makwana',
    vehicle: 'GJ-01-SW-1409',
    distanceKm: 0.6,
    etaMinutes: 5,
    status: 'Deployed',
    activeTicketId: 'g-8920',
    ward: 'Ward 14 • Bodakdev',
    phone: '+91 98251 14090',
  },
];

const INITIAL_GRIEVANCES: Array<typeof grievances.$inferInsert> = [
  {
    id: 'g-8921',
    ticketNumber: '#AMC-W14-8921',
    workOrderNumber: 'WO-8921',
    title: 'Clean Water Main Pipeline Rupture & Severe Street Flooding',
    summary:
      'Municipal Water Distribution Network • Transmission Line Ductile Iron (DI) 350mm burst opposite Prernatirth Derasar causing heavy potable water loss.',
    originalTranscript:
      'સાહેબ, અમારા બોડકદેવ વિસ્તારમાં પ્રેરણા તીર્થ દેરાસર પાસે છેલ્લા ત્રણ દિવસથી મુખ્ય પીવાના પાણીની લાઈન લીક થઈ રહી છે અને રસ્તા પર પાણી ભરાઈ ગયું છે અને વેસ્ટ થાય છે.',
    englishTranslation:
      'In my ward opposite Prernatirth Derasar, the main drinking water pipeline has burst. Water is flooding the road and being wasted.',
    detectedLanguage: 'Gujarati (Ahmedabad North West)',
    category: 'Water Supply',
    categoryDetail: 'Water Supply & Pipeline Leakage',
    ward: 'Bodakdev, Ward 14',
    zone: 'AMC North West Zone',
    landmark: 'Opp. Prernatirth Derasar, Bodakdev',
    address: 'Opp. Prernatirth Derasar, Satellite-Bodakdev Link Rd, Bodakdev, Ahmedabad - 380054',
    coordsJson: { lat: 23.0368, lng: 72.5127, mapX: 44, mapY: 36 },
    rtkPrecision: '±2.8m',
    urgencyLabel: 'High (Clean Water Wastage)',
    priority: 'P1',
    status: 'Open',
    statusNote: 'Critical Escalation',
    slaRemainingMinutes: 108,
    targetSlaHours: 4,
    loggedAgoLabel: '24m ago',
    citizenName: 'Rohit Patel',
    citizenPhone: '+91 98250 XXXXX',
    coSigners: 14,
    photosJson: [
      {
        id: 'p-8921-1',
        url: '/src/assets/images/pipeline_leak.png',
        filename: 'IMG_2024_0318_1045.jpg',
        caption: 'High pressure potable water leak near curb',
        geoTagged: true,
        timestamp: '08:14 AM IST',
        coordsLabel: '23.0368° N, 72.5127° E • Bodakdev Road',
      },
    ],
    audioDurationSec: 28,
    asrConfidence: 96.8,
    engineerNotes:
      'Heavy potable water wastage onto main Bodakdev thoroughfare. Excavation clearance granted under emergency civil protocol. Isolate feeder segment immediately upon arrival.',
    engineeringWing: 'Water Supply & Drainage Division',
    engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
    nlpEntitiesJson: [
      'Category: Potable Water Loss',
      'Zone: AMC North West',
      'Ward: 14 Bodakdev',
      'Pressure: High Line (3.8 Bar)',
      'Est. Flow: >400 L/min',
    ],
    valveId: 'SV-14B',
    valveClosed: false,
    whatsappBroadcastCount: 15,
  },
  {
    id: 'g-8920',
    ticketNumber: '#AMC-W14-8920',
    workOrderNumber: 'WO-8920',
    title: 'Overflowing dumper bin near Judge Bungalow crosswalk',
    summary:
      'Severe solid waste accumulation spilling onto main road. Stray cattle hazard during morning rush hours.',
    originalTranscript:
      'જજ બંગલો ક્રોસરોડ પાસે કચરાપેટી ભરાઈ ગઈ છે અને રસ્તા પર કચરો ફેલાયો છે.',
    englishTranslation:
      'The municipal garbage dumper near Judge Bungalow crosswalk is overflowing onto the main street, creating traffic and hygiene issues.',
    detectedLanguage: 'Gujarati',
    category: 'Sanitation',
    categoryDetail: 'Sanitation & Solid Waste',
    ward: 'Bodakdev, Ward 14',
    zone: 'AMC North West Zone',
    landmark: 'Judge Bungalow Crosswalk, Bodakdev',
    address: 'Near Judge Bungalow Crossroad, Bodakdev, Ahmedabad - 380054',
    coordsJson: { lat: 23.0389, lng: 72.5182, mapX: 68, mapY: 42 },
    rtkPrecision: '±3.2m',
    urgencyLabel: 'Medium (Public Hygiene)',
    priority: 'P2',
    status: 'In Progress',
    statusNote: 'In Progress (Team Dispatched)',
    slaRemainingMinutes: 190,
    targetSlaHours: 6,
    loggedAgoLabel: '2 hrs ago',
    citizenName: 'Meera Shah',
    citizenPhone: '+91 98980 XXXXX',
    coSigners: 48,
    photosJson: [
      {
        id: 'p-8920-1',
        url: '/src/assets/images/sanitation_overflow_bin_1795840011166.jpg',
        filename: 'SAN_W14_JB_01.jpg',
        geoTagged: true,
        timestamp: '08:45 AM IST',
        coordsLabel: '23.0389° N, 72.5182° E • Judge Bungalow Rd',
      },
    ],
    audioDurationSec: 19,
    asrConfidence: 95.1,
    assignedSquadId: 'squad-14-san',
    assignedSquadLabel: 'Ward 14 Squad',
    engineeringWing: 'Solid Waste Management Dept',
    engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
    nlpEntitiesJson: [
      'Category: Solid Waste Overflow',
      'Ward: 14 Bodakdev',
      'Hazard: Rush Hour Blockage',
    ],
    whatsappBroadcastCount: 48,
  },
  {
    id: 'g-8908',
    ticketNumber: '#AMC-W14-8908',
    workOrderNumber: 'WO-8908',
    title: 'Deep pothole causing two-wheeler skids opposite Pakwan',
    summary:
      'Monsoon water collection has eroded asphalt creating an 8-inch depression near service lane turning. Quick-mix bitumen truck actively patch-filling.',
    originalTranscript:
      'पक्वान चार रास्ता के पास सर्विस रोड पर बड़ा गड्ढा हो गया है, टू-व्हीलर फिसल रहे हैं।',
    englishTranslation:
      'Deep asphalt crater near Pakwan Crossroad SG Highway service lane turning; two-wheelers are skidding in stagnant water.',
    detectedLanguage: 'Hindi',
    category: 'Roads & Potholes',
    categoryDetail: 'Road Infrastructure',
    ward: 'Bodakdev, Ward 14',
    zone: 'AMC North West Zone',
    landmark: 'Pakwan Flyover Base, SG Highway',
    address: 'Opposite Pakwan Crossroad Service Lane, SG Highway, Bodakdev - 380054',
    coordsJson: { lat: 23.0394, lng: 72.5071, mapX: 25, mapY: 58 },
    rtkPrecision: '±2.5m',
    urgencyLabel: 'High (Traffic Hazard)',
    priority: 'P1',
    status: 'Squad Dispatched',
    statusNote: 'Squad B On Site',
    slaRemainingMinutes: 85,
    targetSlaHours: 4,
    loggedAgoLabel: '2h 05m ago',
    citizenName: 'Karan Desai',
    citizenPhone: '+91 99099 XXXXX',
    coSigners: 114,
    photosJson: [
      {
        id: 'p-8908-1',
        url: '/src/assets/images/pothole_road_closeup_1795840011106.jpg',
        filename: 'POTHOLE_PAKWAN_01.jpg',
        geoTagged: true,
        timestamp: '08:30 AM IST',
        coordsLabel: '23.0394° N, 72.5071° E • Pakwan Crossroad',
      },
      {
        id: 'p-8908-2',
        url: '/src/assets/images/pothole_street_traffic_1795840012556.jpg',
        filename: 'POTHOLE_PAKWAN_02.jpg',
        geoTagged: true,
        timestamp: '08:31 AM IST',
        coordsLabel: '23.0394° N, 72.5071° E • SG Highway',
      },
    ],
    audioDurationSec: 24,
    asrConfidence: 94.4,
    assignedSquadId: 'squad-b',
    assignedSquadLabel: 'Squad B On Site',
    engineeringWing: 'Road & Bridges Engineering Division',
    engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
    nlpEntitiesJson: [
      'Category: Road Crater (8-inch)',
      'Corridor: SG Highway Service Rd',
      'Ward: 14 Bodakdev',
      'Crew: Bitumen Patch Squad B',
    ],
    whatsappBroadcastCount: 114,
  },
  {
    id: 'g-8919',
    ticketNumber: '#AMC-W14-8919',
    title: 'Stormwater drain blockage with plastic silt overflow',
    summary:
      'Behind Sindhu Bhavan Marg corporate hub corridor. Suction jetting requested to prevent backflow.',
    originalTranscript:
      'સિંધુ ભવન રોડ કોર્પોરેટ હબ પાછળ સ્ટોર્મવોટર ગટર જામ થઈ ગઈ છે અને પાણી ભરાઈ રહ્યું છે.',
    englishTranslation:
      'Behind the Sindhu Bhavan Marg corporate hub corridor, the stormwater drain is blocked with plastic silt and overflowing.',
    detectedLanguage: 'Gujarati',
    category: 'Stormwater Drain',
    categoryDetail: 'Stormwater & Drainage',
    ward: 'Bodakdev, Ward 14',
    zone: 'AMC North West Zone',
    landmark: 'Sindhu Bhavan Rd Junction',
    address: 'Behind Sindhu Bhavan Marg Corporate Corridor, Bodakdev, Ahmedabad - 380054',
    coordsJson: { lat: 23.0412, lng: 72.5055, mapX: 32, mapY: 28 },
    rtkPrecision: '±3.1m',
    urgencyLabel: 'Medium (Drainage Backflow)',
    priority: 'P2',
    status: 'Squad Dispatched',
    statusNote: 'Squad C En Route',
    slaRemainingMinutes: 245,
    targetSlaHours: 6,
    loggedAgoLabel: '52m ago',
    citizenName: 'Nisha Modi',
    citizenPhone: '+91 97240 XXXXX',
    coSigners: 6,
    photosJson: [],
    audioDurationSec: 17,
    asrConfidence: 93.7,
    assignedSquadId: 'squad-c',
    assignedSquadLabel: 'Squad C En Route',
    engineeringWing: 'Water Supply & Drainage Division',
    engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
    nlpEntitiesJson: [
      'Category: Stormwater Drain Blockage',
      'Corridor: Sindhu Bhavan Marg',
      'Equipment: Suction Jetting',
    ],
    whatsappBroadcastCount: 6,
  },
  {
    id: 'g-8914',
    ticketNumber: '#AMC-W14-8914',
    title: 'Streetlight outage cluster (8 LED poles dark)',
    summary:
      'Judges Bungalow crossway to Premchandnagar junction. Pedestrian & commuter safety risk after sunset.',
    originalTranscript:
      'જજીસ બંગલો થી પ્રેમચંદનગર જંક્શન સુધી આઠ સ્ટ્રીટ લાઈટ બંધ છે, રાત્રે ખૂબ અંધારું રહે છે.',
    englishTranslation:
      'From Judges Bungalow crossway to Premchandnagar junction, 8 LED streetlight poles are out, creating a safety risk at night.',
    detectedLanguage: 'Gujarati',
    category: 'Streetlights',
    categoryDetail: 'Electrical Infrastructure',
    ward: 'Bodakdev, Ward 14',
    zone: 'AMC North West Zone',
    landmark: 'Judges Bungalow Road',
    address: 'Judges Bungalow Crossway to Premchandnagar Junction, Bodakdev - 380054',
    coordsJson: { lat: 23.0355, lng: 72.521, mapX: 76, mapY: 66 },
    rtkPrecision: '±3.5m',
    urgencyLabel: 'Medium (Night Safety)',
    priority: 'P2',
    status: 'Under Review',
    statusNote: 'Pending Squad',
    slaRemainingMinutes: 310,
    targetSlaHours: 8,
    loggedAgoLabel: '1h 14m ago',
    citizenName: 'Arjun Mehta',
    citizenPhone: '+91 98242 XXXXX',
    coSigners: 11,
    photosJson: [],
    audioDurationSec: 15,
    asrConfidence: 95.8,
    engineeringWing: 'AMC Streetlight & Electrical Wing',
    engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
    nlpEntitiesJson: [
      'Category: LED Pole Cluster Outage',
      'Count: 8 Poles',
      'Sector: Judges Bungalow Rd',
    ],
    whatsappBroadcastCount: 11,
  },
  {
    id: 'g-8892',
    ticketNumber: '#AMC-W14-8892',
    workOrderNumber: 'WO-8892',
    title: 'Leaking feeder valve chamber near Vastrapur Lake gate',
    summary:
      'Pressure flange gasket replaced and road surface restored after citizen geo-tagged report.',
    originalTranscript: 'વસ્ત્રાપુર તળાવ ગેટ પાસે વાલ્વ ચેમ્બરમાંથી પાણી લીક થતું હતું.',
    englishTranslation: 'Water was leaking from the valve chamber near Vastrapur Lake gate.',
    detectedLanguage: 'Gujarati',
    category: 'Water Supply',
    categoryDetail: 'Water Supply & Pipeline Leakage',
    ward: 'Bodakdev, Ward 14',
    zone: 'AMC North West Zone',
    landmark: 'Vastrapur Lake Gate 2',
    address: 'Near Vastrapur Lake Gate 2, Bodakdev Ward 14, Ahmedabad - 380015',
    coordsJson: { lat: 23.0351, lng: 72.5288, mapX: 84, mapY: 50 },
    rtkPrecision: '±2.9m',
    urgencyLabel: 'Resolved',
    priority: 'P1',
    status: 'Resolved',
    statusNote: 'Verified Resolved (2h 40m)',
    slaRemainingMinutes: 0,
    targetSlaHours: 4,
    loggedAgoLabel: 'Yesterday',
    resolvedAt: new Date(Date.now() - 23 * 3600 * 1000),
    citizenName: 'Bhavesh Joshi',
    citizenPhone: '+91 98791 XXXXX',
    coSigners: 19,
    photosJson: [],
    audioDurationSec: 21,
    asrConfidence: 97.2,
    assignedSquadId: 'squad-4',
    assignedSquadLabel: 'Squad 4 Completed',
    engineeringWing: 'Water Supply & Drainage Division',
    engineerName: 'Er. Hitesh Patel, Asst. City Engineer',
    nlpEntitiesJson: ['Category: Valve Chamber Seal', 'Resolved within SLA'],
    whatsappBroadcastCount: 19,
  },
];

function mapGrievanceRow(
  row: typeof grievances.$inferSelect,
  supportedSet: Set<string>
): Grievance {
  return {
    id: row.id,
    ticketNumber: row.ticketNumber,
    workOrderNumber: row.workOrderNumber ?? undefined,
    title: row.title,
    summary: row.summary,
    originalTranscript: row.originalTranscript,
    englishTranslation: row.englishTranslation,
    detectedLanguage: row.detectedLanguage,
    category: row.category as GrievanceCategory,
    categoryDetail: row.categoryDetail,
    ward: row.ward,
    zone: row.zone,
    landmark: row.landmark,
    address: row.address,
    coords: row.coordsJson,
    rtkPrecision: row.rtkPrecision,
    urgencyLabel: row.urgencyLabel,
    priority: row.priority as PriorityLevel,
    status: row.status as GrievanceStatus,
    statusNote: row.statusNote,
    slaRemainingMinutes: row.slaRemainingMinutes,
    targetSlaHours: row.targetSlaHours,
    loggedAgoLabel: row.loggedAgoLabel,
    createdAt: row.createdAt.toISOString(),
    citizenName: row.citizenName,
    citizenPhone: row.citizenPhone,
    coSigners: row.coSigners,
    supportedByUser: supportedSet.has(row.id),
    photos: row.photosJson,
    audioDurationSec: row.audioDurationSec,
    asrConfidence: row.asrConfidence,
    assignedSquadId: row.assignedSquadId ?? undefined,
    assignedSquadLabel: row.assignedSquadLabel ?? undefined,
    engineerNotes: row.engineerNotes ?? undefined,
    engineeringWing: row.engineeringWing,
    engineerName: row.engineerName,
    nlpEntities: row.nlpEntitiesJson,
    valveId: row.valveId ?? undefined,
    valveClosed: row.valveClosed,
    whatsappBroadcastCount: row.whatsappBroadcastCount,
    mergedIntoTicket: row.mergedIntoTicket ?? undefined,
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : undefined,
  };
}

function mapSquadRow(row: typeof squads.$inferSelect): FieldSquad {
  return {
    id: row.id,
    name: row.name,
    unitType: row.unitType,
    lead: row.lead,
    vehicle: row.vehicle,
    distanceKm: row.distanceKm,
    etaMinutes: row.etaMinutes,
    status: row.status as FieldSquad['status'],
    activeTicketId: row.activeTicketId ?? undefined,
    ward: row.ward,
    phone: row.phone,
  };
}

export async function ensureSeededData() {
  try {
    const existingSquads = await db.select({ id: squads.id }).from(squads).limit(1);
    if (existingSquads.length === 0) {
      await db.insert(squads).values(INITIAL_SQUADS).onConflictDoNothing();
    }

    const existingGrievances = await db.select({ id: grievances.id }).from(grievances).limit(1);
    if (existingGrievances.length === 0) {
      await db.insert(grievances).values(INITIAL_GRIEVANCES).onConflictDoNothing();
    }
  } catch (error) {
    console.error('Database seed check failed:', error);
    throw new Error('Failed to prepare municipal database records.', { cause: error });
  }
}

export async function getBoardData(userUid: string) {
  try {
    await ensureSeededData();
    const [grievanceRows, squadRows, userSupportRows] = await Promise.all([
      db.select().from(grievances).orderBy(desc(grievances.createdAt)),
      db.select().from(squads),
      db
        .select({ grievanceId: grievanceSupports.grievanceId })
        .from(grievanceSupports)
        .where(eq(grievanceSupports.userUid, userUid)),
    ]);

    const supportedSet = new Set(userSupportRows.map((s) => s.grievanceId));
    return {
      grievances: grievanceRows.map((row) => mapGrievanceRow(row, supportedSet)),
      squads: squadRows.map(mapSquadRow),
    };
  } catch (error) {
    console.error('Database query getBoardData failed:', error);
    throw new Error('Unable to load grievances from database.', { cause: error });
  }
}

export async function createGrievanceRecord(
  userUid: string,
  input: {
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
    urgencyLabel: string;
    priority: PriorityLevel;
    targetSlaHours: number;
    asrConfidence: number;
    audioDurationSec: number;
    photos: Grievance['photos'];
    nlpEntities: string[];
    engineeringWing: string;
    engineerName: string;
    coSigningEnabled: boolean;
    citizenName: string;
  }
): Promise<Grievance> {
  try {
    await ensureSeededData();
    const num = Math.floor(8922 + Math.random() * 900);
    const id = `g-${num}-${Date.now().toString().slice(-4)}`;
    const ticketNumber = `#AMC-W14-${num}`;

    const [inserted] = await db
      .insert(grievances)
      .values({
        id,
        userUid,
        ticketNumber,
        title: input.title,
        summary: input.summary,
        originalTranscript: input.originalTranscript,
        englishTranslation: input.englishTranslation,
        detectedLanguage: input.detectedLanguage,
        category: input.category,
        categoryDetail: input.categoryDetail,
        ward: input.ward,
        zone: input.zone,
        landmark: input.landmark,
        address: input.address,
        coordsJson: input.coords,
        rtkPrecision: '±3.0m',
        urgencyLabel: input.urgencyLabel,
        priority: input.priority,
        status: 'Open',
        statusNote:
          input.priority === 'P1' ? 'Priority 1 Escalation' : 'Logged via AwaazSetu Voice',
        slaRemainingMinutes: input.targetSlaHours * 60,
        targetSlaHours: input.targetSlaHours,
        loggedAgoLabel: 'Just now',
        citizenName: input.citizenName,
        citizenPhone: '+91 98250 XXXXX',
        coSigners: input.coSigningEnabled ? 4 : 1,
        photosJson: input.photos,
        audioDurationSec: input.audioDurationSec,
        asrConfidence: input.asrConfidence,
        engineeringWing: input.engineeringWing,
        engineerName: input.engineerName,
        nlpEntitiesJson: input.nlpEntities,
        valveId: input.category === 'Water Supply' ? 'SV-14B' : null,
        valveClosed: false,
        whatsappBroadcastCount: input.coSigningEnabled ? 4 : 1,
      })
      .returning();

    await db
      .insert(grievanceSupports)
      .values({ grievanceId: inserted.id, userUid })
      .onConflictDoNothing();

    return mapGrievanceRow(inserted, new Set([inserted.id]));
  } catch (error) {
    console.error('Database createGrievanceRecord failed:', error);
    throw new Error('Failed to save grievance to database.', { cause: error });
  }
}

export async function toggleGrievanceSupportRecord(userUid: string, grievanceId: string) {
  try {
    const existing = await db
      .select()
      .from(grievanceSupports)
      .where(
        and(eq(grievanceSupports.grievanceId, grievanceId), eq(grievanceSupports.userUid, userUid))
      )
      .limit(1);

    const [target] = await db
      .select()
      .from(grievances)
      .where(eq(grievances.id, grievanceId))
      .limit(1);
    if (!target) return null;

    let supportedNow = false;
    let nextCoSigners = target.coSigners;

    if (existing.length > 0) {
      await db
        .delete(grievanceSupports)
        .where(
          and(eq(grievanceSupports.grievanceId, grievanceId), eq(grievanceSupports.userUid, userUid))
        );
      nextCoSigners = Math.max(0, target.coSigners - 1);
      supportedNow = false;
    } else {
      await db
        .insert(grievanceSupports)
        .values({ grievanceId, userUid })
        .onConflictDoNothing();
      nextCoSigners = target.coSigners + 1;
      supportedNow = true;
    }

    const nextPriority = nextCoSigners >= 5 && target.priority === 'P2' ? 'P1' : target.priority;
    const nextUrgency =
      nextCoSigners >= 5 && target.priority === 'P2'
        ? 'High (Community Escalated)'
        : target.urgencyLabel;

    const [updated] = await db
      .update(grievances)
      .set({
        coSigners: nextCoSigners,
        priority: nextPriority,
        urgencyLabel: nextUrgency,
      })
      .where(eq(grievances.id, grievanceId))
      .returning();

    return mapGrievanceRow(updated, supportedNow ? new Set([grievanceId]) : new Set());
  } catch (error) {
    console.error('Database toggleGrievanceSupportRecord failed:', error);
    throw new Error('Failed to update support count.', { cause: error });
  }
}

export async function dispatchSquadRecord(
  userUid: string,
  grievanceId: string,
  squadId: string,
  engineerNotes?: string,
  notifyCitizens = true
) {
  try {
    const [target] = await db
      .select()
      .from(grievances)
      .where(eq(grievances.id, grievanceId))
      .limit(1);
    if (!target) return null;

    const [squadRow] = await db.select().from(squads).where(eq(squads.id, squadId)).limit(1);
    const chosenSquad = squadRow || (await db.select().from(squads).limit(1))[0];
    if (!chosenSquad) return null;

    const woNum =
      target.workOrderNumber || `WO-${target.ticketNumber.replace(/\D/g, '').slice(-4)}`;
    const shortSquad = chosenSquad.name.split('(')[0].trim();

    const [updatedGrievance] = await db
      .update(grievances)
      .set({
        workOrderNumber: woNum,
        assignedSquadId: chosenSquad.id,
        assignedSquadLabel: `${shortSquad} En Route`,
        status: 'Squad Dispatched',
        statusNote: `${shortSquad} Dispatched`,
        ...(engineerNotes && engineerNotes.trim() ? { engineerNotes: engineerNotes.trim() } : {}),
        ...(notifyCitizens ? { whatsappBroadcastCount: target.coSigners + 1 } : {}),
      })
      .where(eq(grievances.id, grievanceId))
      .returning();

    const [updatedSquad] = await db
      .update(squads)
      .set({
        status: 'Deployed',
        activeTicketId: target.id,
      })
      .where(eq(squads.id, chosenSquad.id))
      .returning();

    const userSupport = await db
      .select({ grievanceId: grievanceSupports.grievanceId })
      .from(grievanceSupports)
      .where(
        and(eq(grievanceSupports.grievanceId, grievanceId), eq(grievanceSupports.userUid, userUid))
      )
      .limit(1);

    return {
      grievance: mapGrievanceRow(
        updatedGrievance,
        userSupport.length > 0 ? new Set([grievanceId]) : new Set()
      ),
      squad: mapSquadRow(updatedSquad),
      workOrderNumber: woNum,
    };
  } catch (error) {
    console.error('Database dispatchSquadRecord failed:', error);
    throw new Error('Failed to dispatch field squad.', { cause: error });
  }
}

export async function toggleScadaRecord(userUid: string, grievanceId: string) {
  try {
    const [target] = await db
      .select()
      .from(grievances)
      .where(eq(grievances.id, grievanceId))
      .limit(1);
    if (!target) return null;

    const [updated] = await db
      .update(grievances)
      .set({ valveClosed: !target.valveClosed })
      .where(eq(grievances.id, grievanceId))
      .returning();

    const userSupport = await db
      .select({ grievanceId: grievanceSupports.grievanceId })
      .from(grievanceSupports)
      .where(
        and(eq(grievanceSupports.grievanceId, grievanceId), eq(grievanceSupports.userUid, userUid))
      )
      .limit(1);

    return mapGrievanceRow(
      updated,
      userSupport.length > 0 ? new Set([grievanceId]) : new Set()
    );
  } catch (error) {
    console.error('Database toggleScadaRecord failed:', error);
    throw new Error('Failed to toggle SCADA valve state.', { cause: error });
  }
}

export async function resolveGrievanceRecord(userUid: string, grievanceId: string) {
  try {
    const [target] = await db
      .select()
      .from(grievances)
      .where(eq(grievances.id, grievanceId))
      .limit(1);
    if (!target) return null;

    const [updated] = await db
      .update(grievances)
      .set({
        status: 'Resolved',
        statusNote: 'Verified Resolved',
        slaRemainingMinutes: 0,
        resolvedAt: new Date(),
      })
      .where(eq(grievances.id, grievanceId))
      .returning();

    if (target.assignedSquadId) {
      await db
        .update(squads)
        .set({ status: 'Available', activeTicketId: null })
        .where(eq(squads.id, target.assignedSquadId));
    }

    const userSupport = await db
      .select({ grievanceId: grievanceSupports.grievanceId })
      .from(grievanceSupports)
      .where(
        and(eq(grievanceSupports.grievanceId, grievanceId), eq(grievanceSupports.userUid, userUid))
      )
      .limit(1);

    return mapGrievanceRow(
      updated,
      userSupport.length > 0 ? new Set([grievanceId]) : new Set()
    );
  } catch (error) {
    console.error('Database resolveGrievanceRecord failed:', error);
    throw new Error('Failed to mark grievance resolved.', { cause: error });
  }
}

export async function mergeGrievanceRecord(
  userUid: string,
  grievanceId: string,
  targetTicket: string
) {
  try {
    const [updated] = await db
      .update(grievances)
      .set({
        status: 'Merged',
        statusNote: 'Merged via Bhashini Deduplication',
        mergedIntoTicket: targetTicket,
      })
      .where(eq(grievances.id, grievanceId))
      .returning();

    if (!updated) return null;

    const userSupport = await db
      .select({ grievanceId: grievanceSupports.grievanceId })
      .from(grievanceSupports)
      .where(
        and(eq(grievanceSupports.grievanceId, grievanceId), eq(grievanceSupports.userUid, userUid))
      )
      .limit(1);

    return mapGrievanceRow(
      updated,
      userSupport.length > 0 ? new Set([grievanceId]) : new Set()
    );
  } catch (error) {
    console.error('Database mergeGrievanceRecord failed:', error);
    throw new Error('Failed to merge duplicate grievance.', { cause: error });
  }
}

export async function listChatSessions(userUid: string): Promise<ChatSessionItem[]> {
  try {
    const rows = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.userUid, userUid))
      .orderBy(desc(chatSessions.createdAt))
      .limit(20);

    return rows.map((r) => ({
      id: r.id,
      roleMode: r.roleMode as ChatRoleMode,
      model: r.model,
      title: r.title,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database listChatSessions failed:', error);
    throw new Error('Failed to load chat history.', { cause: error });
  }
}

export async function createChatSessionRecord(
  userUid: string,
  roleMode: ChatRoleMode,
  model: string,
  title: string
): Promise<ChatSessionItem> {
  try {
    const [row] = await db
      .insert(chatSessions)
      .values({ userUid, roleMode, model, title })
      .returning();

    return {
      id: row.id,
      roleMode: row.roleMode as ChatRoleMode,
      model: row.model,
      title: row.title,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Database createChatSessionRecord failed:', error);
    throw new Error('Failed to create chat thread.', { cause: error });
  }
}

export async function getChatSessionMessages(
  userUid: string,
  sessionId: number
): Promise<{ session: ChatSessionItem; messages: ChatMessageItem[] } | null> {
  try {
    const [session] = await db
      .select()
      .from(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userUid, userUid)))
      .limit(1);

    if (!session) return null;

    const msgs = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(sql`${chatMessages.id} ASC`);

    return {
      session: {
        id: session.id,
        roleMode: session.roleMode as ChatRoleMode,
        model: session.model,
        title: session.title,
        createdAt: session.createdAt.toISOString(),
      },
      messages: msgs.map((m) => ({
        id: m.id,
        sessionId: m.sessionId,
        sender: m.sender as 'user' | 'model',
        content: m.content,
        modelUsed: m.modelUsed,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error('Database getChatSessionMessages failed:', error);
    throw new Error('Failed to load chat messages.', { cause: error });
  }
}

export async function appendChatMessageRecord(
  sessionId: number,
  sender: 'user' | 'model',
  content: string,
  modelUsed?: string
): Promise<ChatMessageItem> {
  try {
    const [row] = await db
      .insert(chatMessages)
      .values({ sessionId, sender, content, modelUsed: modelUsed ?? null })
      .returning();

    return {
      id: row.id,
      sessionId: row.sessionId,
      sender: row.sender as 'user' | 'model',
      content: row.content,
      modelUsed: row.modelUsed,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Database appendChatMessageRecord failed:', error);
    throw new Error('Failed to save chat message.', { cause: error });
  }
}

import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('citizen'),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const squads = pgTable('squads', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  unitType: text('unit_type').notNull(),
  lead: text('lead').notNull(),
  vehicle: text('vehicle').notNull(),
  distanceKm: real('distance_km').notNull(),
  etaMinutes: integer('eta_minutes').notNull(),
  status: text('status').notNull().default('Available'),
  activeTicketId: text('active_ticket_id'),
  ward: text('ward').notNull(),
  phone: text('phone').notNull(),
});

export const grievances = pgTable('grievances', {
  id: text('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid),
  ticketNumber: text('ticket_number').notNull().unique(),
  workOrderNumber: text('work_order_number'),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  originalTranscript: text('original_transcript').notNull(),
  englishTranslation: text('english_translation').notNull(),
  detectedLanguage: text('detected_language').notNull(),
  category: text('category').notNull(),
  categoryDetail: text('category_detail').notNull(),
  ward: text('ward').notNull(),
  zone: text('zone').notNull(),
  landmark: text('landmark').notNull(),
  address: text('address').notNull(),
  coordsJson: jsonb('coords_json')
    .$type<{ lat: number; lng: number; mapX: number; mapY: number }>()
    .notNull(),
  rtkPrecision: text('rtk_precision').notNull(),
  urgencyLabel: text('urgency_label').notNull(),
  priority: text('priority').notNull(),
  status: text('status').notNull(),
  statusNote: text('status_note').notNull(),
  slaRemainingMinutes: integer('sla_remaining_minutes').notNull(),
  targetSlaHours: integer('target_sla_hours').notNull(),
  loggedAgoLabel: text('logged_ago_label').notNull(),
  citizenName: text('citizen_name').notNull(),
  citizenPhone: text('citizen_phone').notNull(),
  coSigners: integer('co_signers').notNull().default(1),
  photosJson: jsonb('photos_json')
    .$type<
      Array<{
        id: string;
        url: string;
        filename: string;
        caption?: string;
        geoTagged: boolean;
        timestamp: string;
        coordsLabel: string;
      }>
    >()
    .notNull()
    .default([]),
  audioDurationSec: integer('audio_duration_sec').notNull().default(20),
  asrConfidence: real('asr_confidence').notNull().default(95.0),
  assignedSquadId: text('assigned_squad_id'),
  assignedSquadLabel: text('assigned_squad_label'),
  engineerNotes: text('engineer_notes'),
  engineeringWing: text('engineering_wing').notNull(),
  engineerName: text('engineer_name').notNull(),
  nlpEntitiesJson: jsonb('nlp_entities_json').$type<string[]>().notNull().default([]),
  valveId: text('valve_id'),
  valveClosed: boolean('valve_closed').notNull().default(false),
  whatsappBroadcastCount: integer('whatsapp_broadcast_count').notNull().default(1),
  mergedIntoTicket: text('merged_into_ticket'),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const grievanceSupports = pgTable(
  'grievance_supports',
  {
    id: serial('id').primaryKey(),
    grievanceId: text('grievance_id')
      .references(() => grievances.id, { onDelete: 'cascade' })
      .notNull(),
    userUid: text('user_uid')
      .references(() => users.uid, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('grievance_support_unique').on(table.grievanceId, table.userUid)]
);

export const chatSessions = pgTable('chat_sessions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  roleMode: text('role_mode').notNull(),
  model: text('model').notNull(),
  title: text('title').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => chatSessions.id, { onDelete: 'cascade' })
    .notNull(),
  sender: text('sender').notNull(),
  content: text('content').notNull(),
  modelUsed: text('model_used'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  grievances: many(grievances),
  chatSessions: many(chatSessions),
}));

export const chatSessionsRelations = relations(chatSessions, ({ many, one }) => ({
  user: one(users, { fields: [chatSessions.userUid], references: [users.uid] }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  session: one(chatSessions, {
    fields: [chatMessages.sessionId],
    references: [chatSessions.id],
  }),
}));

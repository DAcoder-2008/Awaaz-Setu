import 'dotenv/config';
import http from 'http';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel, Type, type LiveServerMessage } from '@google/genai';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  appendChatMessageRecord,
  createChatSessionRecord,
  createGrievanceRecord,
  dispatchSquadRecord,
  getBoardData,
  getChatSessionMessages,
  listChatSessions,
  mergeGrievanceRecord,
  resolveGrievanceRecord,
  toggleGrievanceSupportRecord,
  toggleScadaRecord,
} from './src/db/repository.ts';
import type { ChatRoleMode, GrievanceCategory, PriorityLevel } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '20mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface RoleModelConfig {
  model: string;
  thinkingLevel?: ThinkingLevel;
  label: string;
  systemInstruction: string;
}

const CHAT_ROLE_CONFIG: Record<ChatRoleMode, RoleModelConfig> = {
  sahayak: {
    model: 'gemini-4-hydrogen',
    label: 'Civic Sahayak · General',
    systemInstruction:
      'You are AwaazSetu Civic Sahayak, a warm, concise, multilingual civic assistant for Ahmedabad Municipal Corporation (AMC) Ward 14 Bodakdev. Answer citizen questions about filing voice grievances, tracking SLA timelines, water supply leaks, sanitation, roads, and neighborhood co-signing in clear, helpful English, Hindi, or Gujarati (matching the user language). Keep answers practical and under 180 words unless detailed steps are requested.',
  },
  fast_faq: {
    model: 'gemini-3.1-flash-lite',
    thinkingLevel: ThinkingLevel.MINIMAL,
    label: 'Quick Ward Lookup · Fast',
    systemInstruction:
      'You are the ultra-fast AMC Ward 14 Bodakdev FAQ & Ticket Lookup assistant. Provide crisp, direct answers (2-4 bullet points max) about emergency helpline 155303, SLA targets (P1: <4h, P2: <6-8h, P3: <24h), active tickets, and field squad availability.',
  },
  ops_strategist: {
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.HIGH,
    label: 'Ward Ops Strategist · Complex',
    systemInstruction:
      'You are the AMC Ward 14 Operations Strategist assisting Ward Engineers. Analyze multi-ticket triage trade-offs, squad allocation, SCADA valve isolation sequencing, and citizen WhatsApp broadcast priorities using live Ward 14 operational telemetry. Provide structured, actionable operational plans.',
  },
  root_cause: {
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.XHIGH,
    label: 'Engineering Root-Cause · Deep',
    systemInstruction:
      'You are the Senior Municipal Infrastructure Root-Cause Engineer for Ahmedabad Municipal Corporation (North West Zone, Bodakdev Ward 14). Perform deep engineering diagnostics on recurring pipeline pressure failures, stormwater siltation bottlenecks, asphalt sub-base erosion, and SLA bottleneck patterns. Provide rigorous root-cause breakdowns and preventive civil engineering recommendations.',
  },
};

// Protected Grievance & Ward Data Routes (Cloud SQL PostgreSQL)
app.get('/api/grievances', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const { grievances, squads } = await getBoardData(uid);
    res.json({
      grievances,
      squads,
      wardMetrics: {
        wardName: 'Bodakdev, Ward 14',
        zoneName: 'AMC North West Zone',
        avgResponseHours: 3.4,
        slaCompliancePct: 94.2,
        resolvedThisWeek: 12 + Math.max(0, grievances.filter((g) => g.status === 'Resolved').length - 1),
        activeWardIncidents:
          grievances.filter((g) => g.status !== 'Resolved' && g.status !== 'Merged').length + 19,
        deduplicationRate: 42,
      },
    });
  } catch (err: unknown) {
    console.error('GET /api/grievances failed:', err);
    res.status(500).json({ error: 'Unable to load ward grievance records right now.' });
  }
});

app.post('/api/grievances', requireAuth, async (req: AuthRequest, res: Response) => {
  const body = req.body;
  if (!body || (!body.originalTranscript && !body.title)) {
    res.status(400).json({ error: 'Grievance transcript or title is required.' });
    return;
  }

  try {
    const category: GrievanceCategory = body.category || 'Water Supply';
    const priority: PriorityLevel = body.priority || 'P1';
    const citizenName =
      (typeof body.citizenName === 'string' && body.citizenName.trim()) ||
      (typeof req.user?.name === 'string' && req.user.name.trim()) ||
      'Rohit Patel';

    const created = await createGrievanceRecord(req.user!.uid, {
      title: String(body.title || body.englishTranslation || 'Citizen Voice Grievance Report').slice(0, 140),
      summary: String(body.summary || body.englishTranslation || body.originalTranscript),
      originalTranscript: String(body.originalTranscript || ''),
      englishTranslation: String(body.englishTranslation || body.originalTranscript || ''),
      detectedLanguage: String(body.detectedLanguage || 'Gujarati + Hindi'),
      category,
      categoryDetail: String(body.categoryDetail || category),
      ward: String(body.ward || 'Bodakdev, Ward 14'),
      zone: String(body.zone || 'AMC North West Zone'),
      landmark: String(body.landmark || 'Near Prernatirth Derasar, Bodakdev'),
      address: String(
        body.address ||
          'Opp. Prernatirth Derasar, Satellite-Bodakdev Link Rd, Bodakdev, Ahmedabad - 380054'
      ),
      coords: body.coords || { lat: 23.0368, lng: 72.5127, mapX: 48, mapY: 44 },
      urgencyLabel:
        String(body.urgencyLabel || (priority === 'P1' ? 'High (Urgent Priority)' : 'Medium Priority')),
      priority,
      targetSlaHours: Number(body.targetSlaHours) || 4,
      asrConfidence: Number(body.asrConfidence) || 96.2,
      audioDurationSec: Number(body.audioDurationSec) || 22,
      photos: Array.isArray(body.photos) ? body.photos : [],
      nlpEntities:
        Array.isArray(body.nlpEntities) && body.nlpEntities.length > 0
          ? body.nlpEntities
          : [`Category: ${category}`, 'Zone: AMC North West', 'Ward: 14 Bodakdev'],
      engineeringWing: String(body.engineeringWing || 'Water Supply & Drainage Division'),
      engineerName: String(body.engineerName || 'Er. Hitesh Patel, Asst. City Engineer'),
      coSigningEnabled: body.coSigningEnabled !== false,
      citizenName,
    });

    res.status(201).json(created);
  } catch (err: unknown) {
    console.error('POST /api/grievances failed:', err);
    res.status(500).json({ error: 'Unable to save grievance record.' });
  }
});

app.post('/api/grievances/:id/support', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await toggleGrievanceSupportRecord(req.user!.uid, req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Grievance not found.' });
      return;
    }
    res.json(updated);
  } catch (err: unknown) {
    console.error('POST /api/grievances/:id/support failed:', err);
    res.status(500).json({ error: 'Unable to update community support.' });
  }
});

app.post('/api/grievances/:id/dispatch', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { squadId, engineerNotes, notifyCitizens } = req.body ?? {};
    const result = await dispatchSquadRecord(
      req.user!.uid,
      req.params.id,
      typeof squadId === 'string' && squadId ? squadId : 'squad-4',
      typeof engineerNotes === 'string' ? engineerNotes : undefined,
      notifyCitizens !== false
    );
    if (!result) {
      res.status(404).json({ error: 'Grievance or field squad not found.' });
      return;
    }
    res.json(result);
  } catch (err: unknown) {
    console.error('POST /api/grievances/:id/dispatch failed:', err);
    res.status(500).json({ error: 'Unable to dispatch field squad.' });
  }
});

app.post('/api/grievances/:id/scada', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await toggleScadaRecord(req.user!.uid, req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Grievance not found.' });
      return;
    }
    res.json(updated);
  } catch (err: unknown) {
    console.error('POST /api/grievances/:id/scada failed:', err);
    res.status(500).json({ error: 'Unable to toggle SCADA valve state.' });
  }
});

app.post('/api/grievances/:id/resolve', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await resolveGrievanceRecord(req.user!.uid, req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Grievance not found.' });
      return;
    }
    res.json(updated);
  } catch (err: unknown) {
    console.error('POST /api/grievances/:id/resolve failed:', err);
    res.status(500).json({ error: 'Unable to mark grievance resolved.' });
  }
});

app.post('/api/grievances/:id/merge', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const targetTicket =
      typeof req.body?.targetTicket === 'string' && req.body.targetTicket.trim()
        ? req.body.targetTicket.trim()
        : '#AMC-W14-8921';
    const updated = await mergeGrievanceRecord(req.user!.uid, req.params.id, targetTicket);
    if (!updated) {
      res.status(404).json({ error: 'Grievance not found.' });
      return;
    }
    res.json(updated);
  } catch (err: unknown) {
    console.error('POST /api/grievances/:id/merge failed:', err);
    res.status(500).json({ error: 'Unable to merge duplicate grievance.' });
  }
});

// Gemini Audio Transcription Endpoint (gemini-3.5-transcribe)
app.post('/api/ai/transcribe', requireAuth, async (req: AuthRequest, res: Response) => {
  const { audioBase64, mimeType, languageHint } = req.body ?? {};
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    res.status(400).json({ error: 'Recorded audio payload is required for transcription.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Settings > Secrets. Please configure your Gemini API key to enable audio transcription.',
    });
    return;
  }

  try {
    const safeMime =
      typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType : 'audio/webm';
    const langInstruction =
      languageHint === 'gu'
        ? 'Primary expected language: Gujarati (preserve Gujarati script if spoken in Gujarati, or Hindi/English as spoken).'
        : languageHint === 'hi'
        ? 'Primary expected language: Hindi (preserve Devanagari script if spoken in Hindi, or Gujarati/English as spoken).'
        : 'Auto-detect Gujarati, Hindi, or English as spoken and transcribe faithfully.';

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: audioBase64,
            },
          },
          {
            text: `Transcribe this civic voice audio accurately in its original spoken language without adding commentary. ${langInstruction}`,
          },
        ],
      },
    });

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      res.status(422).json({ error: 'No speech could be detected in the audio recording.' });
      return;
    }

    res.json({ transcript });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Audio transcription failed.';
    res.status(502).json({ error: message });
  }
});

// Gemini Grievance Extraction Endpoint
app.post('/api/ai/analyze-grievance', requireAuth, async (req: AuthRequest, res: Response) => {
  const { transcript, preferredLanguage, imageBase64, imageMimeType } = req.body ?? {};
  if (!transcript || typeof transcript !== 'string' || !transcript.trim()) {
    res.status(400).json({ error: 'Please provide spoken or typed grievance text to analyze.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Settings > Secrets. Please configure your Gemini API key to enable live AI transcription analysis.',
    });
    return;
  }

  try {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imageBase64 && imageMimeType) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64,
        },
      });
    }
    parts.push({
      text: `You are AwaazSetu Bhashini Civic Intelligence Engine for Ahmedabad Municipal Corporation (AMC), Gujarat, India.
Analyze this citizen grievance report (which may be in Gujarati, Hindi, Hinglish, or English, possibly with an attached photo) and extract structured municipal dispatch fields.
Preferred citizen language context: ${preferredLanguage || 'auto-detect'}.
Citizen input: """${transcript.trim()}"""

Return accurate, realistic municipal ward classification. Default to Bodakdev, Ward 14 (North West Zone) if the landmark is Prernatirth Derasar, Sindhu Bhavan, Judges Bungalow, Pakwan, or Vastrapur, or detect another Ahmedabad ward if explicitly named.`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            englishTranslation: {
              type: Type.STRING,
              description: 'Natural English translation of the citizen complaint.',
            },
            detectedLanguage: {
              type: Type.STRING,
              description: 'Detected language/dialect such as Gujarati, Hindi, or English.',
            },
            ward: {
              type: Type.STRING,
              description: 'Municipal ward name, e.g. Bodakdev, Ward 14',
            },
            landmark: {
              type: Type.STRING,
              description: 'Specific street or landmark mentioned.',
            },
            category: {
              type: Type.STRING,
              description:
                'Must be exactly one of: Water Supply, Sanitation, Roads & Potholes, Streetlights, Stormwater Drain',
            },
            categoryDetail: {
              type: Type.STRING,
              description: 'Specific engineering sub-category.',
            },
            urgencyLabel: {
              type: Type.STRING,
              description: 'Short urgency summary, e.g. High (Clean Water Wastage).',
            },
            priority: {
              type: Type.STRING,
              description: 'Must be P1, P2, or P3.',
            },
            targetSlaHours: {
              type: Type.INTEGER,
              description: 'Target SLA hours (e.g. 4 for P1, 6 or 8 for P2, 24 for P3).',
            },
            confidence: {
              type: Type.NUMBER,
              description: 'ASR & entity extraction confidence percentage between 85 and 99.5.',
            },
            suggestedTitle: {
              type: Type.STRING,
              description: 'Concise municipal ticket headline under 75 characters.',
            },
            suggestedSummary: {
              type: Type.STRING,
              description: '1-2 sentence technical summary for the ward engineer.',
            },
            nlpEntities: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 5 concise key-value entity chips like "Ward: 14 Bodakdev".',
            },
          },
          required: [
            'englishTranslation',
            'detectedLanguage',
            'ward',
            'landmark',
            'category',
            'categoryDetail',
            'urgencyLabel',
            'priority',
            'targetSlaHours',
            'confidence',
            'suggestedTitle',
            'suggestedSummary',
            'nlpEntities',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to analyze grievance with Gemini API.';
    res.status(502).json({ error: message });
  }
});

// Gemini Voice CAD Endpoint
app.post('/api/ai/voice-cad', requireAuth, async (req: AuthRequest, res: Response) => {
  const { command, activeTicketNumber } = req.body ?? {};
  if (!command || typeof command !== 'string') {
    res.status(400).json({ error: 'Voice CAD command text is required.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Settings > Secrets. Please configure your Gemini API key to use Voice CAD dictation.',
    });
    return;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are the AMC Ward 14 Voice CAD command parser for Assistant City Engineer Hitesh Patel.
Current selected ticket: ${activeTicketNumber || '#AMC-W14-8921'}.
Available squads:
- squad-4: Squad 4 (Hydraulic Leak Repair Unit, M. Solanki)
- squad-2: Squad 2 (General Pipeline Squad, K. Vaghela)
- squad-7: Squad 7 (Emergency Water Tanker Fleet, R. Parmar)
- squad-c: Squad C (Stormwater Jetting Unit, D. Chauhan)
- squad-b: Squad B (Hot-Mix Asphalt Repair, P. Rathod)

Engineer spoken command: """${command.trim()}"""

Map this command into a structured dispatch action.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: {
              type: Type.STRING,
              description: 'One of: dispatch, scada_shutoff, resolve, filter, unknown',
            },
            ticketNumber: {
              type: Type.STRING,
              description: 'Target ticket number e.g. #AMC-W14-8921',
            },
            squadId: {
              type: Type.STRING,
              description: 'Target squad ID if dispatching (squad-4, squad-2, squad-7, squad-c, squad-b)',
            },
            note: {
              type: Type.STRING,
              description: 'Optional instruction note extracted from command.',
            },
            summary: {
              type: Type.STRING,
              description: 'Short confirmation summary of what was understood.',
            },
          },
          required: ['action', 'summary'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Voice CAD parsing failed.';
    res.status(502).json({ error: message });
  }
});

// Multi-Turn Gemini Chatbot Routes (Persistent in Cloud SQL)
app.get('/api/chat/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const sessions = await listChatSessions(req.user!.uid);
    res.json({ sessions });
  } catch (err: unknown) {
    console.error('GET /api/chat/sessions failed:', err);
    res.status(500).json({ error: 'Failed to load chat conversations.' });
  }
});

app.post('/api/chat/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rawRole = String(req.body?.roleMode || 'sahayak') as ChatRoleMode;
    const roleMode: ChatRoleMode = rawRole in CHAT_ROLE_CONFIG ? rawRole : 'sahayak';
    const roleConfig = CHAT_ROLE_CONFIG[roleMode];
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 100)
        : roleConfig.label;

    const session = await createChatSessionRecord(req.user!.uid, roleMode, roleConfig.model, title);
    res.status(201).json({ session });
  } catch (err: unknown) {
    console.error('POST /api/chat/sessions failed:', err);
    res.status(500).json({ error: 'Failed to start new chat session.' });
  }
});

app.get('/api/chat/sessions/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
  const sessionId = Number(req.params.id);
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    res.status(400).json({ error: 'Invalid chat session ID.' });
    return;
  }

  try {
    const data = await getChatSessionMessages(req.user!.uid, sessionId);
    if (!data) {
      res.status(404).json({ error: 'Chat session not found.' });
      return;
    }
    res.json(data);
  } catch (err: unknown) {
    console.error('GET /api/chat/sessions/:id/messages failed:', err);
    res.status(500).json({ error: 'Failed to load messages.' });
  }
});

app.post('/api/chat/sessions/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
  const sessionId = Number(req.params.id);
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    res.status(400).json({ error: 'Invalid chat session ID.' });
    return;
  }

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content) {
    res.status(400).json({ error: 'Message content cannot be empty.' });
    return;
  }

  const overrideRole = req.body?.roleMode as ChatRoleMode | undefined;

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'GEMINI_API_KEY is not configured in Settings > Secrets. Please configure your Gemini API key to chat with AwaazSetu AI.',
    });
    return;
  }

  try {
    const existingData = await getChatSessionMessages(req.user!.uid, sessionId);
    if (!existingData) {
      res.status(404).json({ error: 'Chat session not found.' });
      return;
    }

    const activeRoleMode: ChatRoleMode =
      overrideRole && overrideRole in CHAT_ROLE_CONFIG
        ? overrideRole
        : existingData.session.roleMode in CHAT_ROLE_CONFIG
        ? existingData.session.roleMode
        : 'sahayak';

    const roleConfig = CHAT_ROLE_CONFIG[activeRoleMode];

    // Load live Ward 14 board snapshot so the AI answers using current operational records
    const board = await getBoardData(req.user!.uid);
    const activeSummaryLines = board.grievances
      .filter((g) => g.status !== 'Merged')
      .slice(0, 8)
      .map(
        (g) =>
          `- ${g.ticketNumber} [${g.priority}] ${g.status} (${g.category}) at ${g.landmark}: ${g.title} | Co-signers: ${g.coSigners}${
            g.assignedSquadLabel ? ` | Squad: ${g.assignedSquadLabel}` : ''
          }`
      )
      .join('\n');

    const squadSummaryLines = board.squads
      .map((s) => `- ${s.name} (${s.status}, Lead: ${s.lead}, ETA: ${s.etaMinutes}m)`)
      .join('\n');

    const fullSystemInstruction = `${roleConfig.systemInstruction}

Live Ward 14 Bodakdev Telemetry Snapshot:
Active Grievances:
${activeSummaryLines}

Field Squads:
${squadSummaryLines}`;

    const userMessage = await appendChatMessageRecord(sessionId, 'user', content);

    const history = existingData.messages.map((m) => ({
      role: m.sender,
      parts: [{ text: m.content }],
    }));

    const chat = ai.chats.create({
      model: roleConfig.model,
      history,
      config: {
        systemInstruction: fullSystemInstruction,
        ...(roleConfig.thinkingLevel
          ? { thinkingConfig: { thinkingLevel: roleConfig.thinkingLevel } }
          : {}),
      },
    });

    const response = await chat.sendMessage({ message: content });
    const replyText =
      (response.text ?? '').trim() ||
      'I reviewed the Ward 14 grievance telemetry, but could not generate a full response. Please try rephrasing.';

    const modelMessage = await appendChatMessageRecord(
      sessionId,
      'model',
      replyText,
      roleConfig.model
    );

    res.json({ userMessage, modelMessage, roleMode: activeRoleMode, model: roleConfig.model });
  } catch (err: unknown) {
    console.error('POST /api/chat/sessions/:id/messages failed:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate AI chat response.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const parsedUrl = new URL(request.url || '/', `http://${host}`);

      // Ignore Vite's own HMR websocket upgrades
      if (parsedUrl.pathname !== '/api/live') {
        return;
      }

      const token = parsedUrl.searchParams.get('token');
      const mode = parsedUrl.searchParams.get('mode') === 'engineer' ? 'engineer' : 'citizen';

      if (!token) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      const decoded = await adminAuth.verifyIdToken(token);
      await getOrCreateUser(
        decoded.uid,
        decoded.email || `${decoded.uid}@awaazsetu.local`,
        typeof decoded.name === 'string' ? decoded.name : undefined
      );

      liveWss.handleUpgrade(request, socket, head, (ws) => {
        liveWss.emit('connection', ws, request, decoded.uid, mode);
      });
    } catch (err) {
      console.error('Live WebSocket auth error:', err);
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
    }
  });

  liveWss.on(
    'connection',
    async (clientWs: WebSocket, _req: http.IncomingMessage, _uid: string, mode: 'citizen' | 'engineer') => {
      const ai = getGeminiClient();
      if (!ai) {
        clientWs.send(
          JSON.stringify({
            error:
              'GEMINI_API_KEY is not configured in Settings > Secrets. Real-time voice is unavailable.',
          })
        );
        clientWs.close();
        return;
      }

      const systemInstruction =
        mode === 'engineer'
          ? 'You are AwaazSetu Live Dispatch Voice Copilot for AMC Ward 14 Bodakdev Assistant City Engineer Hitesh Patel. Speak clearly and concisely. Help verify P1 water pipeline leaks, SCADA valve SV-14B isolation, and field squad readiness.'
          : 'You are AwaazSetu Live Voice Sahayak for Ahmedabad Municipal Corporation Ward 14 Bodakdev citizens. Respond warmly, briefly, and naturally in the user language (Gujarati, Hindi, or English). Help citizens describe civic issues clearly, mention nearby landmarks, and confirm SLA response timelines.';

      let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
      let closed = false;

      try {
        liveSession = await ai.live.connect({
          model: 'gemini-3.8-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: 'Zephyr',
                },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ status: 'connected' }));
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (clientWs.readyState !== WebSocket.OPEN) return;

              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({ inputTranscript: content.inputTranscription.text })
                );
              }
              if (content?.outputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({ outputTranscript: content.outputTranscription.text })
                );
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                }
              }
              if (content?.interrupted) {
                clientWs.send(JSON.stringify({ interrupted: true }));
              }
              if (content?.turnComplete) {
                clientWs.send(JSON.stringify({ turnComplete: true }));
              }
            },
            onerror: (err: unknown) => {
              if (clientWs.readyState === WebSocket.OPEN) {
                const msg = err instanceof Error ? err.message : 'Live voice stream error.';
                clientWs.send(JSON.stringify({ error: msg }));
              }
            },
            onclose: () => {
              if (!closed && clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      } catch (err: unknown) {
        console.error('Failed to connect Gemini Live session:', err);
        if (clientWs.readyState === WebSocket.OPEN) {
          const msg = err instanceof Error ? err.message : 'Could not start Gemini Live session.';
          clientWs.send(JSON.stringify({ error: msg }));
          clientWs.close();
        }
        return;
      }

      clientWs.on('message', (rawData) => {
        if (!liveSession || closed) return;
        try {
          const parsed = JSON.parse(rawData.toString()) as {
            audio?: string;
            text?: string;
          };
          if (parsed.audio) {
            liveSession.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (parsed.text) {
            liveSession.sendRealtimeInput({ text: parsed.text });
          }
        } catch {
          // Ignore malformed WS payloads
        }
      });

      clientWs.on('close', () => {
        closed = true;
        if (liveSession) {
          try {
            liveSession.close();
          } catch {
            // ignore close error
          }
          liveSession = null;
        }
      });
    }
  );

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AwaazSetu server running at http://localhost:${PORT}`);
  });
}

startServer();

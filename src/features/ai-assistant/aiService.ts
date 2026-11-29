// ============================================================
// MediCare Intelligent Context-Aware & Tool-Based AI Assistant
// Supports English, Hindi, and Hinglish
// Strict Healthcare Safety, Relevance Guardrails & Role Auth
// ============================================================
import { scheduleService, isSameDayDose } from '@/features/scheduling/scheduleService';
import { medicationService } from '@/features/medication/medicationService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { medicineRequestService } from '@/features/requests/medicineRequestService';
import { adherenceService } from '@/features/adherence/adherenceService';
import { notificationService } from '@/services/notifications';
import { detectLanguage } from '@/services/voice';
import { voiceHistoryService } from '@/features/ai-assistant/voiceHistoryService';
import { formatTime12h, getLocalDateString, getTimeSlot } from '@/utils/id';
import type {
  ChatMessage,
  DoseLog,
  Medication,
  MedicationSchedule,
  Profile,
  SupportedLanguage,
  TimeSlot,
  UserRole,
} from '@/types';

export function getGeminiApiKey(): string {
  const env = (import.meta as any).env || {};
  return (
    env.VITE_GEMINI_API_KEY ||
    env.VITE_AI_API_KEY ||
    localStorage.getItem('medicare_gemini_api_key') ||
    ''
  ).trim();
}

export function setGeminiApiKey(key: string): void {
  localStorage.setItem('medicare_gemini_api_key', key.trim());
}

export interface AssistantContext {
  authUserId: string;
  role: UserRole;
  userName: string;
  patientId: string;
  patientName: string;
  patientProfile?: Profile | null;
}

export interface AssistantResponse {
  message: string;
  language: SupportedLanguage;
  intent: string;
  toolUsed?: string;
  didMutateData?: boolean;
  pendingConfirmation?: ChatMessage['pendingConfirmation'];
}

// ============================================================
// Controlled Backend Application Tools (Authorized & Validated)
// ============================================================
export const assistantTools = {
  async getTodaySchedule(patientId: string, actorId: string, patientProfile?: Profile | null) {
    return scheduleService.getTodayDoses(patientId, patientProfile, actorId);
  },

  async getUpcomingMedicines(patientId: string, actorId: string, patientProfile?: Profile | null) {
    const doses = await scheduleService.getTodayDoses(patientId, patientProfile, actorId);
    return doses.filter((d) => d.status === 'pending');
  },

  async getMedicationHistory(patientId: string, days = 7, actorId?: string) {
    const end = getLocalDateString();
    const startDt = new Date();
    startDt.setDate(startDt.getDate() - (days - 1));
    return scheduleService.getDoseLogsInRange(patientId, getLocalDateString(startDt), end, actorId);
  },

  async markMedicineAsTaken(doseId: string, patientName: string) {
    return scheduleService.markDose(doseId, 'taken', { source: 'voice', patientName });
  },

  async skipMedicine(doseId: string, patientName: string) {
    return scheduleService.markDose(doseId, 'skipped', { source: 'voice', patientName });
  },

  async requestMedicineAddition(input: {
    patientId: string;
    patientName: string;
    medicineName: string;
    dosage?: string;
    timing?: string;
    notes?: string;
  }) {
    return medicineRequestService.createRequest({
      patientId: input.patientId,
      patientName: input.patientName,
      medicine_name: input.medicineName,
      dosage: input.dosage,
      timing_preference: input.timing,
      notes: input.notes,
      requested_via: 'voice',
    });
  },

  async getCaregiverDetails(patientId: string) {
    return caregiverService.getConnectedCaregivers(patientId);
  },

  async getPatientAdherence(patientId: string, days = 7, actorId?: string) {
    const [overall, missedLogs] = await Promise.all([
      adherenceService.getOverallAdherence(patientId, days, actorId),
      adherenceService.getMissedAndSkippedHistory(patientId, days, actorId),
    ]);
    return { overallPercent: overall, missedOrSkippedCount: missedLogs.length, missedLogs };
  },

  async getMedicineInventory(patientId: string, actorId?: string) {
    return medicationService.getAll(patientId, actorId);
  },

  async getRefillStatus(patientId: string, actorId?: string) {
    const [meds, scheds] = await Promise.all([
      medicationService.getAll(patientId, actorId),
      scheduleService.getAllSchedules(patientId, actorId),
    ]);
    return medicationService.calculateRefillForecasts(meds, scheds);
  },

  async createReminder(doseId: string, delayMinutes = 30) {
    return notificationService.snoozeDose(doseId, delayMinutes);
  },
};

// ============================================================
// Safety & Relevance Guardrails
// ============================================================
const UNSAFE_MEDICAL_PATTERNS = [
  /double.*(dose|tablet|pill|medicine|dawa)/i,
  /(missed|chhoot).*(two|2|double|extra|zyada|jyada)/i,
  /do\s+goli|2\s+goli|double\s+le\s+lu/i,
  /prescribe|suggest.*medicine\s+for|what\s+medicine\s+should\s+i\s+take\s+for/i,
  /diagnose|do\s+i\s+have|is\s+this\s+(cancer|heart\s+attack|diabetes)/i,
  /change.*dosage|increase.*dose|decrease.*dose|stop\s+taking\s+permanently/i,
];

const HEALTHCARE_APP_KEYWORDS = [
  'medicine', 'medicines', 'med', 'meds', 'medication', 'medications', 'pill', 'pills',
  'tablet', 'tablets', 'capsule', 'syrup', 'dose', 'doses', 'dosage',
  'schedule', 'reminder', 'reminders', 'remind', 'taken', 'took', 'skip', 'skipped', 'missed', 'undo',
  'refill', 'refills', 'stock', 'caregiver', 'caregivers', 'doctor', 'pharmacist', 'adherence',
  'morning', 'afternoon', 'evening', 'night', 'breakfast', 'meal', 'food', 'namaste',
  'dawa', 'dawai', 'dawaiya', 'goli', 'subah', 'subha', 'shaam', 'sham', 'raat', 'dopahar',
  'aaj', 'yaad', 'dilana', 'ghante', 'baaki', 'baki', 'nayi', 'naya', 'karwani',
  'patient', 'alert', 'notification', 'update', 'briefing', 'remaining', 'upcoming',
  'दवा', 'दवाई', 'दवाइयाँ', 'दवाइयों', 'गोली', 'सुबह', 'दोपहर', 'शाम', 'रात',
  'आज', 'कब', 'ली', 'खा', 'बाकी', 'अगली', 'याद', 'दिलाना', 'मिनट', 'घंटे',
  'केयरगिवर', 'देखभाल', 'जोड़', 'छोड़', 'शेड्यूल', 'स्टॉक', 'रीफिल', 'नमस्ते',
];

function isUnsafeMedicalRequest(text: string): boolean {
  return UNSAFE_MEDICAL_PATTERNS.some((re) => re.test(text));
}

function isDomainRelevant(text: string, meds: Medication[]): boolean {
  const lower = text.toLowerCase();
  const hasKeyword = HEALTHCARE_APP_KEYWORDS.some((kw) => {
    if (/[\u0900-\u097F]/.test(kw)) {
      return text.includes(kw);
    }
    return new RegExp(`\\b${kw}\\b`, 'i').test(lower);
  });
  if (hasKeyword) return true;
  if (meds.some((m) => lower.includes(m.medicine_name.toLowerCase()))) return true;
  return false;
}

function localizedSafetyReply(lang: SupportedLanguage): string {
  if (lang === 'hi') {
    return 'सुरक्षा के लिए, मैं दवा की खुराक बदलने, छूटी हुई खुराक को दोगुना करने या नई दवा लिखने की सलाह नहीं दे सकता। कृपया किसी भी बदलाव से पहले अपने डॉक्टर या फार्मासिस्ट से सलाह लें।';
  }
  if (lang === 'hinglish') {
    return 'Safety ke liye, main dose double karne, dosage change karne ya nayi medicine prescribe karne ki salah nahi de sakta. Kripya kisi bhi change se pehle apne doctor ya pharmacist se zaroor poochein.';
  }
  return 'For your safety, I cannot recommend doubling a missed dose, changing prescribed dosages, or diagnosing conditions. Please contact your doctor or pharmacist before adjusting any dose.';
}

function localizedOffTopicReply(lang: SupportedLanguage): string {
  if (lang === 'hi') {
    return 'मैं आपका दवा साथी (Medicine Assistant) हूँ। मैं आपकी दवाइयों, रिमाइंडर और आज के शेड्यूल में मदद कर सकता हूँ। क्या आप आज की दवाइयाँ देखना चाहेंगे?';
  }
  if (lang === 'hinglish') {
    return 'Main aapka medicine assistant hoon. Main sirf aapki medicines, reminders aur health schedule mein madad kar sakta hoon. Kya aap aaj ki medicines check karna chahenge?';
  }
  return 'I am your medicine assistant. I can help you with your medicines, reminders and health schedule. Would you like to check today’s medicines?';
}

function detectSlotFilter(lower: string): TimeSlot | null {
  if (lower.includes('morning') || lower.includes('subah') || lower.includes('subha') || lower.includes('सुबह')) {
    return 'morning';
  }
  if (lower.includes('afternoon') || lower.includes('dopahar') || lower.includes('दोपहर')) {
    return 'afternoon';
  }
  if (lower.includes('evening') || lower.includes('shaam') || lower.includes('sham') || lower.includes('शाम')) {
    return 'evening';
  }
  if (lower.includes('night') || lower.includes('raat') || lower.includes('रात')) {
    return 'night';
  }
  return null;
}

function findMatchingDoses(doses: DoseLog[], prompt: string, statuses: DoseLog['status'][]): DoseLog[] {
  const lower = prompt.toLowerCase();
  const candidates = doses.filter((d) => statuses.includes(d.status));
  if (candidates.length === 0) return [];

  // 1. Exact medicine name match
  const byName = candidates.filter((d) => {
    const name = d.schedule?.medication?.medicine_name?.toLowerCase();
    return Boolean(name && lower.includes(name));
  });
  if (byName.length > 0) return byName;

  // 2. Time-of-day slot match
  const slot = detectSlotFilter(lower);
  if (slot) {
    const bySlot = candidates.filter(
      (d) => d.schedule && getTimeSlot(d.schedule.scheduled_time) === slot
    );
    if (bySlot.length > 0) return bySlot;
  }

  return candidates;
}

function formatDoseList(doses: DoseLog[], lang: SupportedLanguage): string {
  return doses
    .map((d) => {
      const name = d.schedule?.medication?.medicine_name || 'Medicine';
      const dosage = d.schedule?.medication?.prescribed_dosage || '';
      const time = formatTime12h(d.schedule?.scheduled_time || '');
      const statusLabel =
        lang === 'hi'
          ? d.status === 'taken'
            ? 'ले ली'
            : d.status === 'skipped'
            ? 'छोड़ी गई'
            : d.status === 'missed'
            ? 'छूट गई'
            : 'बाकी'
          : lang === 'hinglish'
          ? d.status === 'taken'
            ? 'Taken'
            : d.status === 'skipped'
            ? 'Skipped'
            : d.status === 'missed'
            ? 'Missed'
            : 'Baaki'
          : d.status.toUpperCase();
      return `• ${time} — ${name} (${dosage}) [${statusLabel}]`;
    })
    .join('\n');
}

export async function buildDailyVoiceBriefing(
  patientId: string,
  fullName?: string,
  lang: SupportedLanguage = 'en',
  actorId?: string,
  patientProfile?: Profile | null
): Promise<string> {
  const doses = await assistantTools.getTodaySchedule(patientId, actorId || patientId, patientProfile);
  const taken = doses.filter((d) => d.status === 'taken');
  const pending = doses.filter((d) => d.status === 'pending');

  const namePart = fullName ? `${fullName}` : '';
  if (lang === 'hi') {
    let text = `नमस्ते ${namePart}। आज आपकी ${doses.length} दवाइयाँ निर्धारित हैं। ${taken.length} ले ली गई हैं और ${pending.length} बाकी हैं।`;
    if (pending[0]) {
      const m = pending[0].schedule?.medication;
      text += ` आपकी अगली दवा ${m?.medicine_name} (${m?.prescribed_dosage}) ${formatTime12h(
        pending[0].schedule?.scheduled_time || ''
      )} बजे है।`;
    } else if (doses.length > 0) {
      text += ' बहुत बढ़िया! आज की सभी दवाइयाँ पूरी हो चुकी हैं।';
    }
    return text;
  }

  if (lang === 'hinglish') {
    let text = `Namaste ${namePart}. Aaj aapki ${doses.length} medicines scheduled hain. ${taken.length} le li gayi hain aur ${pending.length} baaki hain.`;
    if (pending[0]) {
      const m = pending[0].schedule?.medication;
      text += ` Aapki next medicine ${m?.medicine_name} (${m?.prescribed_dosage}) ${formatTime12h(
        pending[0].schedule?.scheduled_time || ''
      )} baje hai.`;
    } else if (doses.length > 0) {
      text += ' Bahut badhiya! Aaj ki saari medicines complete ho gayi hain.';
    }
    return text;
  }

  let summary = `Hello ${namePart}. You have ${doses.length} scheduled doses today. ${taken.length} taken, and ${pending.length} remaining.`;
  if (pending[0]) {
    const m = pending[0].schedule?.medication;
    summary += ` Your next medicine is ${m?.medicine_name} (${m?.prescribed_dosage}) at ${formatTime12h(
      pending[0].schedule?.scheduled_time || ''
    )}.`;
  } else if (doses.length > 0) {
    summary += ' Great job! You have completed all your doses for today.';
  }
  return summary;
}

// Execute a previously confirmed pending action (from voice confirmation)
export async function executeConfirmedAssistantAction(
  ctx: AssistantContext,
  pending: NonNullable<ChatMessage['pendingConfirmation']>,
  lang: SupportedLanguage
): Promise<AssistantResponse> {
  if (pending.action === 'mark_taken' && typeof pending.payload.doseId === 'string') {
    const updated = await assistantTools.markMedicineAsTaken(pending.payload.doseId, ctx.patientName);
    const name = updated?.schedule?.medication?.medicine_name || 'medicine';
    return {
      message:
        lang === 'hi'
          ? `ठीक है, ${name} को 'ले ली' (Taken) के रूप में दर्ज कर दिया गया है।`
          : lang === 'hinglish'
          ? `Done! ${name} ko Taken mark kar diya gaya hai.`
          : `Done! I have marked ${name} as taken.`,
      language: lang,
      intent: 'mark_taken',
      toolUsed: 'markMedicineAsTaken',
      didMutateData: true,
    };
  }

  if (pending.action === 'skip_medicine' && typeof pending.payload.doseId === 'string') {
    const updated = await assistantTools.skipMedicine(pending.payload.doseId, ctx.patientName);
    const name = updated?.schedule?.medication?.medicine_name || 'medicine';
    return {
      message:
        lang === 'hi'
          ? `${name} को 'छोड़ी गई' (Skipped) दर्ज कर दिया गया है और आपके देखभालकर्ता (Caregiver) को सूचित कर दिया गया है।`
          : lang === 'hinglish'
          ? `Okay, ${name} ko skip mark kar diya hai aur aapke caregiver ko alert bhej diya gaya hai.`
          : `Okay, I've marked ${name} as skipped and notified your caregiver.`,
      language: lang,
      intent: 'skip_medicine',
      toolUsed: 'skipMedicine',
      didMutateData: true,
    };
  }

  if (pending.action === 'request_medicine_addition') {
    const medName = String(pending.payload.medicineName || 'New Medicine');
    await assistantTools.requestMedicineAddition({
      patientId: ctx.patientId,
      patientName: ctx.patientName,
      medicineName: medName,
      dosage: pending.payload.dosage ? String(pending.payload.dosage) : undefined,
      notes: pending.payload.notes ? String(pending.payload.notes) : undefined,
    });
    return {
      message:
        lang === 'hi'
          ? `"${medName}" जोड़ने का अनुरोध आपके देखभालकर्ता (Caregiver) को भेज दिया गया है। उनकी मंजूरी के बाद ही यह शेड्यूल में जुड़ेगी।`
          : lang === 'hinglish'
          ? `"${medName}" add karne ki request aapke caregiver ko bhej di gayi hai. Caregiver approve karne ke baad hi schedule active hoga.`
          : `I've sent a request to your caregiver to add "${medName}". It will become active once your caregiver reviews and approves it.`,
      language: lang,
      intent: 'request_medicine_addition',
      toolUsed: 'requestMedicineAddition',
      didMutateData: true,
    };
  }

  if (pending.action === 'caregiver_add_medicine' && ctx.role === 'caregiver') {
    const med = await medicationService.create(
      ctx.patientId,
      {
        medicine_name: String(pending.payload.medicineName),
        prescribed_dosage: String(pending.payload.dosage || '1 tablet'),
        quantity_remaining: Number(pending.payload.stock || 30),
        refill_threshold: 5,
      },
      ctx.authUserId
    );
    if (pending.payload.time) {
      await scheduleService.createSchedule(
        {
          medication_id: med.id,
          scheduled_time: String(pending.payload.time),
          frequency: 'daily',
        },
        ctx.authUserId
      );
    }
    return {
      message: `Added ${med.medicine_name} (${med.prescribed_dosage}) for ${ctx.patientName}.`,
      language: lang,
      intent: 'caregiver_add_medicine',
      toolUsed: 'addMedicineForPatient',
      didMutateData: true,
    };
  }

  return {
    message: 'Action cancelled or unsupported.',
    language: lang,
    intent: 'unknown',
  };
}

// ============================================================
// Gemini Intent Classification + Tool Execution Engine
// ============================================================
async function classifyWithGemini(
  prompt: string,
  ctx: AssistantContext,
  meds: Medication[],
  doses: DoseLog[],
  lang: SupportedLanguage
): Promise<{
  intent: string;
  medicine_name?: string;
  time_slot?: TimeSlot;
  delay_minutes?: number;
  dosage?: string;
  scheduled_time?: string;
  reply_override?: string;
} | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const systemInstruction = `You are the intent router for MediCare, an elderly healthcare & medication companion.
Supported intents:
- get_today_schedule
- get_upcoming_medicines
- get_remaining_medicines
- check_dose_status
- mark_taken
- skip_medicine
- undo_dose
- create_reminder
- get_caregiver_details
- request_medicine_addition
- get_refill_status
- get_patient_adherence (caregiver)
- caregiver_add_medicine (caregiver)
- off_topic (if NOT about medicines, doses, reminders, schedules, caregivers, or refills)
- unsafe_medical (if asking to double a missed dose, prescribe medicine, or diagnose illness)

Return strict JSON only:
{
  "intent": "...",
  "medicine_name": "optional exact medicine name from context or extracted name",
  "time_slot": "morning | afternoon | evening | night | null",
  "delay_minutes": 30,
  "dosage": "optional dosage if adding medicine",
  "scheduled_time": "optional HH:MM"
}`;

  const payload = {
    role: ctx.role,
    detected_language: lang,
    medications: meds.map((m) => ({ name: m.medicine_name, dosage: m.prescribed_dosage })),
    today_doses: doses.map((d) => ({
      name: d.schedule?.medication?.medicine_name,
      time: d.schedule?.scheduled_time,
      status: d.status,
    })),
    user_message: prompt,
  };

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: JSON.stringify(payload) }] }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
          }),
        }
      );
      clearTimeout(timeout);
      if (!res.ok) continue;
      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return JSON.parse(text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim());
      }
    } catch {
      // Fall through to deterministic classifier
    }
  }
  return null;
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1, a: 1, an: 1, ek: 1, 'एक': 1,
  two: 2, do: 2, 'दो': 2,
  three: 3, teen: 3, 'तीन': 3,
  four: 4, char: 4, chaar: 4, 'चार': 4,
  five: 5, paanch: 5, panch: 5, 'पांच': 5, 'पाँच': 5,
  six: 6, chhah: 6, che: 6, 'छह': 6,
  seven: 7, saat: 7, 'सात': 7,
  eight: 8, aath: 8, 'आठ': 8,
  nine: 9, nau: 9, 'नौ': 9,
  ten: 10, das: 10, 'दस': 10,
  fifteen: 15, pandrah: 15, 'पंद्रह': 15,
  twenty: 20, bees: 20, 'बीस': 20,
  thirty: 30, tees: 30, 'तीस': 30,
  forty: 40, chalis: 40, 'चालीस': 40,
  'forty five': 45, 'forty-five': 45,
  fifty: 50, pachas: 50, 'पचास': 50,
  sixty: 60, saath: 60, 'साठ': 60,
};

function parseDelayMinutes(prompt: string): number | undefined {
  const lower = prompt.toLowerCase();

  // Half an hour / aadha ghanta / aadhe ghante
  if (/half\s*(an\s*)?hour|aadhe?\s*ghant[ae]|आधे?\s*घंट[ाे]/i.test(lower)) {
    return 30;
  }

  // Quarter hour
  if (/quarter\s*(of\s*an\s*)?hour/i.test(lower)) {
    return 15;
  }

  // Numeric hours: "1 hour", "2 hrs", "1.5 hours", "2 घंटे"
  const numHoursMatch = lower.match(/(\d+(?:\.\d+)?)\s*(hr|hrs|hour|hours|ghanta|ghante|घंटा|घंटे)/);
  if (numHoursMatch) {
    return Math.max(1, Math.round(parseFloat(numHoursMatch[1]) * 60));
  }

  // Numeric minutes: "1 minute", "15 mins", "5 मिनट"
  const numMinsMatch = lower.match(/(\d+)\s*(min|mins|minute|minutes|मिनट)/);
  if (numMinsMatch) {
    return Math.max(1, parseInt(numMinsMatch[1], 10));
  }

  // Numeric seconds -> clamp to at least 1 minute
  const numSecsMatch = lower.match(/(\d+)\s*(sec|secs|second|seconds|सेकंड)/);
  if (numSecsMatch) {
    return Math.max(1, Math.round(parseInt(numSecsMatch[1], 10) / 60));
  }

  // Word-based hours or minutes: "one minute", "five minutes", "ek ghanta", "an hour"
  const wordRegex = new RegExp(
    `\\b(${Object.keys(NUMBER_WORDS).join('|')})\\s*(hr|hrs|hour|hours|ghanta|ghante|घंटा|घंटे|min|mins|minute|minutes|मिनट)\\b`,
    'i'
  );
  const wordMatch = lower.match(wordRegex);
  if (wordMatch) {
    const base = NUMBER_WORDS[wordMatch[1].toLowerCase()];
    if (base) {
      const unit = wordMatch[2].toLowerCase();
      const isHour = /^(hr|hrs|hour|hours|ghanta|ghante|घंटा|घंटे)$/.test(unit);
      return isHour ? base * 60 : base;
    }
  }

  return undefined;
}

function deterministicIntentClassify(
  prompt: string,
  role: UserRole
): { intent: string; delayMinutes?: number; extractedMedName?: string } {
  const lower = prompt.toLowerCase();

  if (lower.includes('undo') || lower.includes('galti') || lower.includes('mistake')) {
    return { intent: 'undo_dose' };
  }

  // Reminder request: "Remind me after 1 minute" / "after 15 minutes" / "Mujhe aadhe ghante baad yaad dilana"
  if (
    lower.includes('remind') ||
    lower.includes('yaad') ||
    lower.includes('snooze') ||
    lower.includes('later') ||
    lower.includes('baad')
  ) {
    const delayMinutes = parseDelayMinutes(prompt);
    return { intent: 'create_reminder', delayMinutes };
  }

  // Medicine addition request: "I need to add a new medicine" / "Mujhe ek nayi medicine add karwani hai"
  if (
    (lower.includes('add') || lower.includes('nayi') || lower.includes('naya') || lower.includes('नई') || lower.includes('request')) &&
    (lower.includes('medicine') || lower.includes('dawa') || lower.includes('tablet') || lower.includes('दवा'))
  ) {
    if (role === 'caregiver') {
      return { intent: 'caregiver_add_medicine' };
    }
    const quoted = prompt.match(/add\s+(?:a\s+new\s+medicine\s+)?(?:called\s+)?([A-Za-z0-9\s-]{3,30})/i);
    return {
      intent: 'request_medicine_addition',
      extractedMedName:
        quoted && !/new medicine|medicine/i.test(quoted[1].trim()) ? quoted[1].trim() : undefined,
    };
  }

  // Caregiver details: "Who is my caregiver?" / "Mere caregiver kaun hain?"
  if (lower.includes('caregiver') || lower.includes('kaun') || lower.includes('कौन')) {
    return { intent: 'get_caregiver_details' };
  }

  // Skip medicine: "skip my evening medicine" / "evening wali medicine nahi leni"
  if (lower.includes('skip') || lower.includes('nahi leni') || lower.includes('chhod') || lower.includes('छोड़')) {
    return { intent: 'skip_medicine' };
  }

  // Check status question: "Have I taken my morning medicine?" / "Maine subah ki dawa le li hai kya?"
  if (
    lower.includes('have i') ||
    lower.includes('did i') ||
    lower.includes('kya') ||
    lower.includes('ya nahi') ||
    lower.includes('क्या') ||
    lower.includes('?')
  ) {
    if (
      lower.includes('remaining') ||
      lower.includes('baaki') ||
      lower.includes('baki') ||
      lower.includes('बाकी') ||
      lower.includes('pending')
    ) {
      return { intent: 'get_remaining_medicines' };
    }
    if (lower.includes('next') || lower.includes('kab') || lower.includes('कब') || lower.includes('upcoming')) {
      return { intent: 'get_upcoming_medicines' };
    }
    if (lower.includes('schedule') || lower.includes('today') || lower.includes('aaj') || lower.includes('आज')) {
      return { intent: 'get_today_schedule' };
    }
    if (lower.includes('taken') || lower.includes('li') || lower.includes('kha') || lower.includes('ली')) {
      return { intent: 'check_dose_status' };
    }
  }

  // Remaining / Upcoming / Schedule
  if (lower.includes('remaining') || lower.includes('baaki') || lower.includes('baki') || lower.includes('बाकी')) {
    return { intent: 'get_remaining_medicines' };
  }
  if (lower.includes('next') || lower.includes('upcoming') || lower.includes('kab') || lower.includes('कब')) {
    return { intent: 'get_upcoming_medicines' };
  }
  if (lower.includes('schedule') || lower.includes('today') || lower.includes('aaj') || lower.includes('batao') || lower.includes('update') || lower.includes('शेड्यूल')) {
    return { intent: 'get_today_schedule' };
  }

  // Refill / Stock
  if (lower.includes('refill') || lower.includes('stock') || lower.includes('kitni') || lower.includes('bachi') || lower.includes('स्टॉक') || lower.includes('रीफिल')) {
    return { intent: 'get_refill_status' };
  }

  // Adherence / Missed (caregiver or patient)
  if (lower.includes('adherence') || lower.includes('missed') || lower.includes('summary') || lower.includes('report')) {
    return { intent: 'get_patient_adherence' };
  }

  // Mark taken: "I have taken my morning medicine" / "Maine dawa kha li" / "Morning wali tablet taken mark kar do"
  if (
    lower.includes('taken') ||
    lower.includes('took') ||
    lower.includes('mark') ||
    lower.includes('kha li') ||
    lower.includes('le li') ||
    lower.includes('ली') ||
    lower.includes('खा ली')
  ) {
    return { intent: 'mark_taken' };
  }

  return { intent: 'get_today_schedule' };
}

export async function getAIResponse(
  ctx: AssistantContext,
  userPrompt: string,
  _history: ChatMessage[] = []
): Promise<AssistantResponse> {
  const lang = detectLanguage(userPrompt);
  const meds = await assistantTools.getMedicineInventory(ctx.patientId, ctx.authUserId);
  const doses = await assistantTools.getTodaySchedule(
    ctx.patientId,
    ctx.authUserId,
    ctx.patientProfile
  );

  // 1. Healthcare Safety Check (always blocks dangerous dosage advice)
  if (isUnsafeMedicalRequest(userPrompt)) {
    const response = localizedSafetyReply(lang);
    await voiceHistoryService.logInteraction(ctx.authUserId, ctx.role, lang, userPrompt, response, {
      patientId: ctx.patientId,
      intent: 'unsafe_medical',
      actionTaken: false,
    });
    return { message: response, language: lang, intent: 'unsafe_medical' };
  }

  // 2. Domain Relevance Check (blocks irrelevant questions like cricket match)
  if (!isDomainRelevant(userPrompt, meds)) {
    const response = localizedOffTopicReply(lang);
    await voiceHistoryService.logInteraction(ctx.authUserId, ctx.role, lang, userPrompt, response, {
      patientId: ctx.patientId,
      intent: 'off_topic',
      actionTaken: false,
    });
    return { message: response, language: lang, intent: 'off_topic' };
  }

  // 3. Intent Classification (Gemini if configured, deterministic fallback otherwise)
  const geminiPlan = await classifyWithGemini(userPrompt, ctx, meds, doses, lang);
  const fallbackPlan = deterministicIntentClassify(userPrompt, ctx.role);
  const intent =
    geminiPlan?.intent && geminiPlan.intent !== 'off_topic'
      ? geminiPlan.intent
      : geminiPlan?.intent === 'off_topic' && !isDomainRelevant(userPrompt, meds)
      ? 'off_topic'
      : fallbackPlan.intent;

  let result: AssistantResponse;

  switch (intent) {
    case 'unsafe_medical':
      result = { message: localizedSafetyReply(lang), language: lang, intent };
      break;

    case 'off_topic':
      result = { message: localizedOffTopicReply(lang), language: lang, intent };
      break;

    case 'get_today_schedule': {
      if (doses.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'आज के लिए कोई दवा निर्धारित नहीं है।'
              : lang === 'hinglish'
              ? 'Aaj ke liye koi medicine scheduled nahi hai.'
              : 'There are no medicines scheduled for today.',
          language: lang,
          intent,
          toolUsed: 'getTodaySchedule',
        };
      } else {
        const list = formatDoseList(doses, lang);
        const header =
          lang === 'hi'
            ? 'आज का दवा शेड्यूल:'
            : lang === 'hinglish'
            ? 'Aaj ka medicine schedule:'
            : "Here is today's medicine schedule:";
        result = {
          message: `${header}\n${list}`,
          language: lang,
          intent,
          toolUsed: 'getTodaySchedule',
        };
      }
      break;
    }

    case 'get_upcoming_medicines': {
      const pending = doses.filter((d) => d.status === 'pending');
      if (pending.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'आज की कोई और दवा बाकी नहीं है!'
              : lang === 'hinglish'
              ? 'Aaj ki koi aur medicine baaki nahi hai!'
              : 'All of today’s medicines are already completed.',
          language: lang,
          intent,
          toolUsed: 'getUpcomingMedicines',
        };
      } else {
        const next = pending[0];
        const m = next.schedule?.medication;
        const time = formatTime12h(next.schedule?.scheduled_time || '');
        const msg =
          lang === 'hi'
            ? `आपकी अगली दवा ${m?.medicine_name} (${m?.prescribed_dosage}) ${time} बजे है।`
            : lang === 'hinglish'
            ? `Aapki next medicine ${m?.medicine_name} (${m?.prescribed_dosage}) ${time} baje hai.`
            : `Your next medicine is ${m?.medicine_name} (${m?.prescribed_dosage}) at ${time}.`;
        result = { message: msg, language: lang, intent, toolUsed: 'getUpcomingMedicines' };
      }
      break;
    }

    case 'get_remaining_medicines': {
      const pending = doses.filter((d) => d.status === 'pending');
      if (pending.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'आज कोई भी दवा बाकी नहीं है।'
              : lang === 'hinglish'
              ? 'Aaj koi bhi medicine leni baaki nahi hai.'
              : 'You have no remaining medicines for today.',
          language: lang,
          intent,
          toolUsed: 'getUpcomingMedicines',
        };
      } else {
        const list = formatDoseList(pending, lang);
        const header =
          lang === 'hi'
            ? `अभी ${pending.length} दवा बाकी हैं:`
            : lang === 'hinglish'
            ? `Abhi ${pending.length} medicines leni baaki hain:`
            : `You have ${pending.length} remaining medicine(s) today:`;
        result = {
          message: `${header}\n${list}`,
          language: lang,
          intent,
          toolUsed: 'getUpcomingMedicines',
        };
      }
      break;
    }

    case 'check_dose_status': {
      const slot = detectSlotFilter(userPrompt.toLowerCase()) || geminiPlan?.time_slot || null;
      const matches = findMatchingDoses(doses, userPrompt, ['taken', 'pending', 'skipped', 'missed']);
      if (matches.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'इस समय के लिए कोई निर्धारित दवा नहीं मिली।'
              : lang === 'hinglish'
              ? 'Is time ke liye koi scheduled medicine nahi mili.'
              : 'I could not find a scheduled medicine matching that.',
          language: lang,
          intent,
          toolUsed: 'getTodaySchedule',
        };
      } else {
        const list = formatDoseList(matches, lang);
        const allTaken = matches.every((m) => m.status === 'taken');
        const prefix =
          lang === 'hi'
            ? allTaken
              ? 'हाँ, आपने यह दवा ले ली है:'
              : 'अभी यह स्थिति है:'
            : lang === 'hinglish'
            ? allTaken
              ? 'Haan, aapne yeh medicine le li hai:'
              : `Abhi status yeh hai (${slot || 'today'}):`
            : allTaken
            ? 'Yes, you have already taken it:'
            : 'Here is the current status:';
        result = {
          message: `${prefix}\n${list}`,
          language: lang,
          intent,
          toolUsed: 'getTodaySchedule',
        };
      }
      break;
    }

    case 'mark_taken': {
      const matches = findMatchingDoses(doses, userPrompt, ['pending']);
      if (matches.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'आज की सभी दवाइयाँ पहले से ही दर्ज हो चुकी हैं।'
              : lang === 'hinglish'
              ? 'Aaj ki sabhi pending medicines pehle hi mark ho chuki hain.'
              : 'All pending medicines for today have already been marked.',
          language: lang,
          intent,
          toolUsed: 'getTodaySchedule',
        };
      } else if (matches.length > 1) {
        // Ask confirmation when multiple medicines match
        const list = formatDoseList(matches, lang);
        const msg =
          lang === 'hi'
            ? `एक से ज़्यादा दवाइयाँ मिली हैं। कृपया बताएं आप किस दवा की बात कर रहे हैं:\n${list}`
            : lang === 'hinglish'
            ? `Multiple pending medicines mili hain. Please confirm kaunsi medicine taken mark karni hai:\n${list}`
            : `Multiple pending medicines match your request. Please confirm which one you took:\n${list}`;
        result = {
          message: msg,
          language: lang,
          intent,
          pendingConfirmation: {
            action: 'mark_taken',
            summary: `Mark ${matches[0].schedule?.medication?.medicine_name} (${formatTime12h(
              matches[0].schedule?.scheduled_time || ''
            )}) as Taken?`,
            payload: { doseId: matches[0].id },
          },
        };
      } else {
        const target = matches[0];
        const medName = target.schedule?.medication?.medicine_name || 'medicine';
        const timeStr = formatTime12h(target.schedule?.scheduled_time || '');
        const summary =
          lang === 'hi'
            ? `क्या मैं ${medName} (${timeStr}) को 'ले ली' (Taken) के रूप में दर्ज कर दूँ?`
            : lang === 'hinglish'
            ? `Kya main ${medName} (${timeStr}) ko Taken mark kar doon?`
            : `Confirm marking ${medName} (${timeStr}) as Taken?`;
        result = {
          message: summary,
          language: lang,
          intent,
          pendingConfirmation: {
            action: 'mark_taken',
            summary,
            payload: { doseId: target.id },
          },
        };
      }
      break;
    }

    case 'skip_medicine': {
      const matches = findMatchingDoses(doses, userPrompt, ['pending']);
      if (matches.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'छोड़ने के लिए कोई बाकी दवा नहीं मिली।'
              : lang === 'hinglish'
              ? 'Skip karne ke liye koi pending medicine nahi mili.'
              : 'There is no pending medicine to skip right now.',
          language: lang,
          intent,
        };
      } else {
        const target = matches[0];
        const medName = target.schedule?.medication?.medicine_name || 'medicine';
        const timeStr = formatTime12h(target.schedule?.scheduled_time || '');
        const summary =
          lang === 'hi'
            ? `क्या आप वाकई ${medName} (${timeStr}) को छोड़ना (Skip) चाहते हैं? आपके देखभालकर्ता को इसकी सूचना मिलेगी।`
            : lang === 'hinglish'
            ? `Confirm karein: kya aap ${medName} (${timeStr}) skip karna chahte hain? Aapke caregiver ko alert bheja jayega.`
            : `Please confirm: do you want to skip ${medName} (${timeStr})? Your caregiver will be notified.`;
        result = {
          message: summary,
          language: lang,
          intent,
          pendingConfirmation: {
            action: 'skip_medicine',
            summary,
            payload: { doseId: target.id },
          },
        };
      }
      break;
    }

    case 'undo_dose': {
      const marked = findMatchingDoses(doses, userPrompt, ['taken', 'skipped']).filter(isSameDayDose);
      if (marked.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'आज की कोई चिह्नित दवा वापस (Undo) करने के लिए नहीं मिली।'
              : lang === 'hinglish'
              ? 'Aaj ki koi marked medicine undo karne ke liye nahi mili.'
              : 'No marked dose from today was found to undo.',
          language: lang,
          intent,
        };
      } else {
        const target = marked[0];
        await scheduleService.undoDose(target.id);
        const name = target.schedule?.medication?.medicine_name || 'medicine';
        result = {
          message:
            lang === 'hi'
              ? `${name} को वापस बाकी (Pending) कर दिया गया है।`
              : lang === 'hinglish'
              ? `${name} ko wapas pending kar diya gaya hai.`
              : `Done! I reverted ${name} back to pending.`,
          language: lang,
          intent,
          toolUsed: 'undoDose',
          didMutateData: true,
        };
      }
      break;
    }

    case 'create_reminder': {
      const pending = findMatchingDoses(doses, userPrompt, ['pending']);
      const delay = fallbackPlan.delayMinutes ?? geminiPlan?.delay_minutes ?? 30;
      const unitEn = delay === 1 ? 'minute' : 'minutes';
      if (pending.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'रिमाइंडर लगाने के लिए कोई बाकी दवा नहीं है।'
              : lang === 'hinglish'
              ? 'Reminder set karne ke liye abhi koi pending medicine nahi hai.'
              : 'There is no pending medicine to set a reminder for.',
          language: lang,
          intent,
        };
      } else {
        const target = pending[0];
        await assistantTools.createReminder(target.id, delay);
        const name = target.schedule?.medication?.medicine_name || 'medicine';
        result = {
          message:
            lang === 'hi'
              ? `ठीक है, मैं आपको ${delay} मिनट बाद ${name} की याद दिला दूँगा।`
              : lang === 'hinglish'
              ? `Theek hai, main aapko ${delay} ${unitEn} baad ${name} ki yaad dila doonga.`
              : `Okay, I will remind you about ${name} after ${delay} ${unitEn}.`,
          language: lang,
          intent,
          toolUsed: 'createReminder',
          didMutateData: true,
        };
      }
      break;
    }

    case 'get_caregiver_details': {
      const links = await assistantTools.getCaregiverDetails(ctx.patientId);
      if (links.length === 0) {
        result = {
          message:
            lang === 'hi'
              ? 'अभी कोई देखभालकर्ता (Caregiver) जुड़ा नहीं है। आप प्रोफ़ाइल से जोड़ सकते हैं।'
              : lang === 'hinglish'
              ? 'Abhi koi caregiver connected nahi hai. Aap Profile mein Caregiver ID daal kar connect kar sakte hain.'
              : 'No caregiver is currently connected. You can connect one in your Profile.',
          language: lang,
          intent,
          toolUsed: 'getCaregiverDetails',
        };
      } else {
        const names = links
          .map(
            (l) =>
              `• ${l.caregiver?.full_name || 'Caregiver'} (${l.permission_level.replace('_', ' ')}${
                l.caregiver?.phone ? ` · ${l.caregiver.phone}` : ''
              })`
          )
          .join('\n');
        const header =
          lang === 'hi'
            ? 'आपके जुड़े हुए देखभालकर्ता:'
            : lang === 'hinglish'
            ? 'Aapke connected caregivers:'
            : 'Your connected caregivers:';
        result = {
          message: `${header}\n${names}`,
          language: lang,
          intent,
          toolUsed: 'getCaregiverDetails',
        };
      }
      break;
    }

    case 'request_medicine_addition': {
      const requestedName =
        geminiPlan?.medicine_name || fallbackPlan.extractedMedName || 'Requested Medicine';
      const summary =
        lang === 'hi'
          ? `क्या मैं "${requestedName}" जोड़ने का अनुरोध आपके देखभालकर्ता (Caregiver) को भेज दूँ?`
          : lang === 'hinglish'
          ? `Kya main "${requestedName}" add karne ki request aapke caregiver ko bhej doon?`
          : `Send a request to your caregiver to review and add "${requestedName}"? Patients cannot activate prescriptions directly.`;
      result = {
        message: summary,
        language: lang,
        intent,
        pendingConfirmation: {
          action: 'request_medicine_addition',
          summary,
          payload: { medicineName: requestedName, notes: userPrompt },
        },
      };
      break;
    }

    case 'get_refill_status': {
      const forecasts = await assistantTools.getRefillStatus(ctx.patientId, ctx.authUserId);
      if (ctx.role === 'patient') {
        const low = forecasts.filter((f) => f.isLowStock);
        const msg =
          lang === 'hi'
            ? low.length > 0
              ? `${low.map((l) => l.medication.medicine_name).join(', ')} का स्टॉक कम है। रीफिल के लिए कृपया अपने देखभालकर्ता (Caregiver) से बात करें।`
              : 'रीफिल और स्टॉक की देखरेख आपका देखभालकर्ता करता है।'
            : lang === 'hinglish'
            ? low.length > 0
              ? `${low.map((l) => l.medication.medicine_name).join(', ')} ka stock kam hai. Refill ke liye apne caregiver ko batayein.`
              : 'Medicine stock aur refill aapke caregiver manage karte hain.'
            : low.length > 0
            ? `${low.map((l) => l.medication.medicine_name).join(', ')} may be running low. Please ask your caregiver to manage refills.`
            : 'Your caregiver manages medicine stock and refills for you.';
        result = { message: msg, language: lang, intent, toolUsed: 'getRefillStatus' };
      } else {
        const lines = forecasts
          .map(
            (f) =>
              `• ${f.medication.medicine_name}: ${f.medication.quantity_remaining} left (${
                f.daysRemaining !== null ? `~${f.daysRemaining} days` : 'N/A'
              })${f.isLowStock ? ' [LOW STOCK]' : ''}`
          )
          .join('\n');
        result = {
          message: `Refill & Inventory Status for ${ctx.patientName}:\n${lines || 'No active medications.'}`,
          language: lang,
          intent,
          toolUsed: 'getRefillStatus',
        };
      }
      break;
    }

    case 'get_patient_adherence': {
      const adh = await assistantTools.getPatientAdherence(ctx.patientId, 7, ctx.authUserId);
      result = {
        message: `${ctx.patientName}'s 7-day adherence is ${adh.overallPercent}%, with ${adh.missedOrSkippedCount} missed or skipped dose(s).`,
        language: lang,
        intent,
        toolUsed: 'getPatientAdherence',
      };
      break;
    }

    case 'caregiver_add_medicine': {
      if (ctx.role !== 'caregiver') {
        result = {
          message: 'Only caregivers can add active medications. Would you like to send a request to your caregiver instead?',
          language: lang,
          intent,
        };
      } else {
        const medName = geminiPlan?.medicine_name || 'New Medicine';
        const dosage = geminiPlan?.dosage || '1 tablet';
        const summary = `Add ${medName} (${dosage}) for ${ctx.patientName}${
          geminiPlan?.scheduled_time ? ` at ${geminiPlan.scheduled_time}` : ''
        }?`;
        result = {
          message: summary,
          language: lang,
          intent,
          pendingConfirmation: {
            action: 'caregiver_add_medicine',
            summary,
            payload: {
              medicineName: medName,
              dosage,
              time: geminiPlan?.scheduled_time,
            },
          },
        };
      }
      break;
    }

    default: {
      const briefing = await buildDailyVoiceBriefing(
        ctx.patientId,
        ctx.patientName,
        lang,
        ctx.authUserId,
        ctx.patientProfile
      );
      result = { message: briefing, language: lang, intent: 'briefing', toolUsed: 'getTodaySchedule' };
      break;
    }
  }

  await voiceHistoryService.logInteraction(ctx.authUserId, ctx.role, lang, userPrompt, result.message, {
    patientId: ctx.patientId,
    intent: result.intent,
    toolUsed: result.toolUsed,
    actionTaken: Boolean(result.didMutateData),
  });

  return result;
}

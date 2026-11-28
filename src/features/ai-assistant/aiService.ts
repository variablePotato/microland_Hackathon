import { offlineService } from '@/services/offline';
import { scheduleService } from '@/features/scheduling/scheduleService';
import type { Medication, MedicationSchedule, SafetyConcern, AIActionProposal, ChatMessage } from '@/types';

const KNOWN_INTERACTIONS: Array<{
  drugs: string[];
  severity: SafetyConcern['severity'];
  description: string;
  recommendation: string;
}> = [
  {
    drugs: ['metformin', 'glimepiride'],
    severity: 'medium',
    description: 'Both lower blood sugar. Combined use increases risk of hypoglycemia (dizziness, shakiness).',
    recommendation: 'Monitor fasting and post-meal blood sugar closely. Ask your doctor or pharmacist before adjusting doses.',
  },
  {
    drugs: ['amlodipine', 'atenolol'],
    severity: 'medium',
    description: 'Dual blood pressure reduction may cause excessive hypotension (dizziness upon standing).',
    recommendation: 'Stand up slowly from resting position. Ask your doctor or pharmacist if you feel dizzy.',
  },
  {
    drugs: ['aspirin', 'warfarin'],
    severity: 'high',
    description: 'Dual anticoagulation significantly increases bleeding risk.',
    recommendation: 'Requires close medical supervision. Ask your doctor or pharmacist immediately if you notice bruising.',
  },
  {
    drugs: ['metformin', 'amlodipine'],
    severity: 'low',
    description: 'Commonly prescribed together for diabetes and blood pressure.',
    recommendation: 'Generally safe together; take Metformin with meals to avoid stomach upset. Confirm with your pharmacist.',
  },
  {
    drugs: ['atorvastatin', 'amlodipine'],
    severity: 'medium',
    description: 'Amlodipine can moderately increase Atorvastatin levels in the body.',
    recommendation: 'Ask your doctor or pharmacist about your statin dose and report any unusual muscle aches.',
  },
];

export function getGeminiApiKey(): string {
  return (
    import.meta.env.VITE_GEMINI_API_KEY ||
    import.meta.env.VITE_AI_API_KEY ||
    localStorage.getItem('medicare_gemini_api_key') ||
    ''
  ).trim();
}

export function setGeminiApiKey(key: string): void {
  localStorage.setItem('medicare_gemini_api_key', key.trim());
}

export const aiTools = {
  async get_medications(): Promise<Medication[]> {
    return await offlineService.getCachedMedications();
  },

  async get_schedule(userId: string): Promise<MedicationSchedule[]> {
    return await scheduleService.getAllSchedules(userId);
  },

  async check_safety_concerns(medications: Medication[]): Promise<SafetyConcern[]> {
    const concerns: SafetyConcern[] = [];
    const medNames = medications.map((m) => m.medicine_name.toLowerCase());

    for (const interaction of KNOWN_INTERACTIONS) {
      const matchCount = interaction.drugs.filter((d) =>
        medNames.some((mn) => mn.includes(d) || d.includes(mn))
      ).length;

      if (matchCount >= 2) {
        concerns.push({
          id: crypto.randomUUID(),
          severity: interaction.severity,
          medications: interaction.drugs,
          description: interaction.description,
          recommendation: interaction.recommendation,
        });
      }
    }
    return concerns;
  },

  async save_approved_reminders(
    _userId: string,
    proposal: AIActionProposal
  ): Promise<void> {
    const schedules = (proposal.proposed_action as any).schedules;
    if (schedules && Array.isArray(schedules)) {
      for (const item of schedules) {
        await scheduleService.createSchedule({
          medication_id: item.medication_id,
          scheduled_time: item.time,
          meal_relation: item.meal_relation || 'any',
          frequency: 'daily',
        });
      }
    }
  },
};

interface GeminiStructuredOutput {
  reply: string;
  should_propose_schedule: boolean;
  proposed_schedules?: Array<{
    medication_id: string;
    medication_name: string;
    prescribed_dosage: string;
    time: string;
    meal_relation: 'before_meal' | 'after_meal' | 'with_meal' | 'empty_stomach' | 'any';
    reason?: string;
  }>;
}

const SYSTEM_PROMPT = `You are MediCare, a warm, patient, and caring medication companion for elderly users and their caregivers.

TONE & STYLE:
- Speak naturally, warmly, and clearly like a helpful human care coordinator — never robotic or overly technical.
- Use short, easy-to-read paragraphs or simple bullet points suited for seniors.
- Be reassuring and respectful. Explain *why* behind every timing or precaution.

STRICT SAFETY GUARDRAILS (BOUNDED AGENTIC AI):
1. NEVER diagnose conditions, prescribe new medicines, or tell the user to change/double a missed dose.
2. Always frame drug interaction notes or precautions as gentle reminders to **"ask your doctor or pharmacist"**.
3. Only reference medicines that are actually in the user's saved medication context (or explicitly mentioned by the user). If a medicine isn't in their list, say so clearly and offer to help once they add it.
4. You CANNOT save schedules directly — you can only propose a schedule for the user to review and approve.

OUTPUT FORMAT:
Always respond with valid JSON matching this exact schema (no markdown fences):
{
  "reply": "Your warm, human-friendly response to the user's message. Include clear reasoning ('why') and gentle doctor/pharmacist reminders where relevant.",
  "should_propose_schedule": true or false,
  "proposed_schedules": [
    {
      "medication_id": "exact id from user's saved medications",
      "medication_name": "Medicine name",
      "prescribed_dosage": "Dosage",
      "time": "HH:MM in 24-hour format e.g. 08:30",
      "meal_relation": "before_meal | after_meal | with_meal | empty_stomach | any",
      "reason": "Short friendly explanation for this timing"
    }
  ]
}
Set "should_propose_schedule": true ONLY when the user asks to create, organize, optimize, or set up a schedule/reminders. For general questions, set "should_propose_schedule": false and "proposed_schedules": [].`;

function buildLocalFallbackResponse(
  userId: string,
  userPrompt: string,
  medications: Medication[],
  concerns: SafetyConcern[],
  reasonNote: string
): { message: string; proposal?: AIActionProposal } {
  const lower = userPrompt.toLowerCase();
  const wantsSchedule =
    lower.includes('schedule') ||
    lower.includes('reminder') ||
    lower.includes('plan') ||
    lower.includes('routine') ||
    lower.includes('when should');

  if (medications.length === 0) {
    return {
      message: `I checked your medicine cabinet, and it looks like you haven't added any medicines yet. Once you add them on the Medicines page, I'll gladly organize a gentle daily schedule for you.\n\n*(${reasonNote})*`,
    };
  }

  if (wantsSchedule) {
    const defaultTimes = ['08:30', '09:00', '21:00'];
    const proposed = medications.map((m, idx) => {
      const isNight = m.instructions?.toLowerCase().includes('night') || m.instructions?.toLowerCase().includes('bed');
      const time = isNight ? '21:00' : defaultTimes[idx % defaultTimes.length];
      const meal_relation = m.instructions?.toLowerCase().includes('breakfast') || m.instructions?.toLowerCase().includes('meal')
        ? ('with_meal' as const)
        : ('after_meal' as const);

      return {
        medication_id: m.id,
        medication_name: m.medicine_name,
        prescribed_dosage: m.prescribed_dosage,
        time,
        meal_relation,
        reason: m.instructions || 'Spaced comfortably for daily routine',
      };
    });

    const scheduleLines = proposed
      .map((s) => `• **${s.time}** — ${s.medication_name} (${s.prescribed_dosage}), ${s.meal_relation.replace(/_/g, ' ')}`)
      .join('\n');

    const concernLines =
      concerns.length > 0
        ? `\n\n**Things to ask your doctor or pharmacist:**\n` +
          concerns.map((c) => `• **${c.medications.join(' + ')}**: ${c.description} *${c.recommendation}*`).join('\n')
        : `\n\nNo known interactions were flagged in our safety table, though it's always wise to double-check with your pharmacist.`;

    const message = `Here is a calm, easy-to-follow daily routine based on your saved medicines:\n\n${scheduleLines}${concernLines}\n\nWould you like me to set these reminders for you? Click **Approve & Set Reminders** below when you're ready.\n\n*(${reasonNote})*`;

    const proposal: AIActionProposal = {
      id: crypto.randomUUID(),
      user_id: userId,
      action_type: 'create_schedule',
      proposed_action: { schedules: proposed },
      explanation: scheduleLines,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    return { message, proposal };
  }

  const medSummary = medications
    .map((m) => `• **${m.medicine_name} (${m.prescribed_dosage})** — ${m.instructions || 'Take as prescribed'}`)
    .join('\n');

  const concernText =
    concerns.length > 0
      ? `\n\n**Safety reminders to ask your doctor or pharmacist:**\n` +
        concerns.map((c) => `• ${c.description} *${c.recommendation}*`).join('\n')
      : '';

  return {
    message: `I'm looking at your saved medicines right now:\n\n${medSummary}${concernText}\n\nIf you'd like, just say **"Make a simple schedule + precautions"** and I'll prepare daily reminders for your approval.\n\n*(${reasonNote})*`,
  };
}

export async function getAIResponse(
  userId: string,
  userPrompt: string,
  history: ChatMessage[] = []
): Promise<{ message: string; proposal?: AIActionProposal }> {
  const medications = await aiTools.get_medications();
  const existingSchedules = await aiTools.get_schedule(userId);
  const concerns = await aiTools.check_safety_concerns(medications);

  const apiKey = getGeminiApiKey();

  if (!apiKey) {
    return buildLocalFallbackResponse(
      userId,
      userPrompt,
      medications,
      concerns,
      'Offline assistant mode — add a Gemini API key above for live conversational AI'
    );
  }

  const contextBlock = {
    saved_medications: medications.map((m) => ({
      id: m.id,
      name: m.medicine_name,
      generic_name: m.generic_name,
      dosage: m.prescribed_dosage,
      form: m.form,
      instructions: m.instructions,
      quantity_remaining: m.quantity_remaining,
    })),
    existing_schedules: existingSchedules.map((s) => ({
      medication_name: s.medication?.medicine_name,
      time: s.scheduled_time,
      meal_relation: s.meal_relation,
      frequency: s.frequency,
    })),
    verified_interaction_checks: concerns.map((c) => ({
      medications: c.medications,
      severity: c.severity,
      description: c.description,
      recommendation: c.recommendation,
    })),
  };

  const recentHistory = history
    .filter((m) => m.id !== 'welcome')
    .slice(-8)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const currentUserTurn = {
    role: 'user',
    parts: [
      {
        text: `USER CONTEXT (from MediCare app tools):\n${JSON.stringify(contextBlock, null, 2)}\n\nUSER MESSAGE:\n${userPrompt}`,
      },
    ],
  };

  const models = ['gemini-3.8-flash', 'gemma-4-26b-a4b-it'];
  let res: Response | null = null;
  let lastStatus = 0;

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents: [...recentHistory, currentUserTurn],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        }),
      });
      clearTimeout(timeoutId);

      if (res.ok) break;
      lastStatus = res.status;
    } catch {
      clearTimeout(timeoutId);
      res = null;
    }
  }

  if (!res || !res.ok) {
    return buildLocalFallbackResponse(
      userId,
      userPrompt,
      medications,
      concerns,
      `Live Gemini is temporarily busy (${lastStatus || 'timeout'}), so MediCare's offline agent answered safely`
    );
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const answerParts = parts.filter((p: any) => !p.thought && typeof p.text === 'string');
  const rawText = (answerParts.length > 0 ? answerParts : parts)
    .map((p: any) => p.text || '')
    .join('\n')
    .trim();

  if (!rawText) {
    return buildLocalFallbackResponse(
      userId,
      userPrompt,
      medications,
      concerns,
      'Used MediCare offline agent as backup'
    );
  }

  const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed: GeminiStructuredOutput | null = null;
  try {
    parsed = JSON.parse(cleanedJson);
  } catch {
    const jsonMatch = cleanedJson.match(/\{[\s\S]*"reply"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0]);
      } catch {
        parsed = null;
      }
    }
  }

  if (!parsed || typeof parsed.reply !== 'string') {
    return { message: rawText };
  }

  if (
    parsed.should_propose_schedule &&
    Array.isArray(parsed.proposed_schedules) &&
    parsed.proposed_schedules.length > 0
  ) {
    const validSchedules = parsed.proposed_schedules.filter((s) =>
      medications.some((m) => m.id === s.medication_id)
    );

    if (validSchedules.length > 0) {
      const proposalSummary = validSchedules
        .map(
          (s) =>
            `• ${s.time} — ${s.medication_name} (${s.prescribed_dosage}) [${s.meal_relation.replace(/_/g, ' ')}]${s.reason ? ` — ${s.reason}` : ''}`
        )
        .join('\n');

      const proposal: AIActionProposal = {
        id: crypto.randomUUID(),
        user_id: userId,
        action_type: 'create_schedule',
        proposed_action: { schedules: validSchedules },
        explanation: proposalSummary,
        status: 'pending',
        created_at: new Date().toISOString(),
      };

      return { message: parsed.reply, proposal };
    }
  }

  return { message: parsed.reply };
}

export async function approveProposal(userId: string, proposal: AIActionProposal): Promise<void> {
  await aiTools.save_approved_reminders(userId, proposal);
}

export async function rejectProposal(_proposalId: string): Promise<void> {
  // Proposal rejected by user; no reminders or schedules modified
}

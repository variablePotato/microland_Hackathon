import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { offlineService } from '@/services/offline';
import { scheduleService } from '@/features/scheduling/scheduleService';
import type { Medication, MedicationSchedule, SafetyConcern, AIActionProposal, ChatMessage } from '@/types';

const VALID_MEAL_RELATIONS = ['before_meal', 'after_meal', 'with_meal', 'empty_stomach', 'any'] as const;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_PROMPT_LENGTH = 2000;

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

export type AIResponseSource = 'live_ai' | 'offline_fallback';

export interface AIResponseResult {
  message: string;
  proposal?: AIActionProposal;
  source: AIResponseSource;
  fallbackReason?: string;
}

interface ProposedScheduleItem {
  medication_id: string;
  medication_name?: string;
  prescribed_dosage?: string;
  time: string;
  meal_relation?: (typeof VALID_MEAL_RELATIONS)[number];
  reason?: string;
}

function validateProposedSchedules(
  rawSchedules: unknown,
  ownedMedications: Medication[]
): ProposedScheduleItem[] {
  if (!Array.isArray(rawSchedules)) return [];

  const valid: ProposedScheduleItem[] = [];
  for (const item of rawSchedules) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Record<string, unknown>;
    const medId = typeof candidate.medication_id === 'string' ? candidate.medication_id.trim() : '';
    const time = typeof candidate.time === 'string' ? candidate.time.trim() : '';
    const mealRelation =
      typeof candidate.meal_relation === 'string' &&
      (VALID_MEAL_RELATIONS as readonly string[]).includes(candidate.meal_relation)
        ? (candidate.meal_relation as ProposedScheduleItem['meal_relation'])
        : 'any';

    const ownedMed = ownedMedications.find((m) => m.id === medId);
    if (!ownedMed || !TIME_24H_REGEX.test(time)) {
      continue;
    }

    valid.push({
      medication_id: ownedMed.id,
      medication_name: ownedMed.medicine_name,
      prescribed_dosage: ownedMed.prescribed_dosage,
      time,
      meal_relation: mealRelation,
      reason: typeof candidate.reason === 'string' ? candidate.reason.slice(0, 200) : undefined,
    });
  }
  return valid;
}

export const aiTools = {
  async get_medications(userId: string): Promise<Medication[]> {
    const cached = await offlineService.getCachedMedications();
    return cached.filter((m) => m.user_id === userId);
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
    userId: string,
    proposal: AIActionProposal
  ): Promise<void> {
    if (!userId || proposal.user_id !== userId) {
      throw new Error('Unauthorized: proposal does not belong to the active user');
    }
    if (proposal.status !== 'pending') {
      throw new Error('Proposal has already been processed');
    }
    if (proposal.action_type !== 'create_schedule') {
      throw new Error(`Unsupported proposal action: ${proposal.action_type}`);
    }

    const ownedMeds = await aiTools.get_medications(userId);
    const rawSchedules = (proposal.proposed_action as { schedules?: unknown })?.schedules;
    const validatedSchedules = validateProposedSchedules(rawSchedules, ownedMeds);

    if (validatedSchedules.length === 0) {
      throw new Error('No valid medication schedules found in this proposal');
    }

    for (const item of validatedSchedules) {
      await scheduleService.createSchedule({
        medication_id: item.medication_id,
        scheduled_time: item.time,
        meal_relation: item.meal_relation || 'any',
        frequency: 'daily',
      });
    }
  },
};

function buildLocalFallbackResponse(
  userId: string,
  userPrompt: string,
  medications: Medication[],
  concerns: SafetyConcern[],
  reasonNote: string
): AIResponseResult {
  const lower = userPrompt.toLowerCase();
  const wantsSchedule =
    lower.includes('schedule') ||
    lower.includes('reminder') ||
    lower.includes('plan') ||
    lower.includes('routine') ||
    lower.includes('when should');

  if (medications.length === 0) {
    return {
      source: 'offline_fallback',
      fallbackReason: reasonNote,
      message: `I checked your medicine cabinet, and it looks like you haven't added any medicines yet. Once you add them on the Medicines page, I'll gladly organize a gentle daily schedule for you.`,
    };
  }

  if (wantsSchedule) {
    const defaultTimes = ['08:30', '09:00', '21:00'];
    const proposed = medications.map((m, idx) => {
      const isNight = m.instructions?.toLowerCase().includes('night') || m.instructions?.toLowerCase().includes('bed');
      const time = isNight ? '21:00' : defaultTimes[idx % defaultTimes.length];
      const meal_relation =
        m.instructions?.toLowerCase().includes('breakfast') || m.instructions?.toLowerCase().includes('meal')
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

    const message = `Here is a calm, easy-to-follow daily routine based on your saved medicines:\n\n${scheduleLines}${concernLines}\n\nWould you like me to set these reminders for you? Click **Approve & Set Reminders** below when you're ready.`;

    const proposal: AIActionProposal = {
      id: crypto.randomUUID(),
      user_id: userId,
      action_type: 'create_schedule',
      proposed_action: { schedules: proposed },
      explanation: scheduleLines,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    return { message, proposal, source: 'offline_fallback', fallbackReason: reasonNote };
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
    source: 'offline_fallback',
    fallbackReason: reasonNote,
    message: `I'm looking at your saved medicines right now:\n\n${medSummary}${concernText}\n\nIf you'd like, just say **"Make a simple schedule + precautions"** and I'll prepare daily reminders for your approval.`,
  };
}

export async function getAIResponse(
  userId: string,
  userPrompt: string,
  history: ChatMessage[] = []
): Promise<AIResponseResult> {
  const trimmedPrompt = userPrompt.trim();
  if (!userId || !trimmedPrompt) {
    throw new Error('User session and prompt are required');
  }
  if (trimmedPrompt.length > MAX_PROMPT_LENGTH) {
    throw new Error(`Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer`);
  }

  const medications = await aiTools.get_medications(userId);
  await aiTools.get_schedule(userId);
  const concerns = await aiTools.check_safety_concerns(medications);

  const isExplicitDemo = sessionStorage.getItem('medicare_demo_mode') === 'true';

  if (!isSupabaseConfigured || isExplicitDemo || !navigator.onLine) {
    const reason = !isSupabaseConfigured
      ? 'Offline assistant mode (Supabase backend not configured)'
      : isExplicitDemo
        ? 'Offline assistant mode (Explicit Demo Mode)'
        : 'Offline assistant mode (No internet connection)';
    return buildLocalFallbackResponse(userId, trimmedPrompt, medications, concerns, reason);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session || session.user.id !== userId) {
    throw new Error('Unauthorized: active Supabase session does not match requesting user');
  }

  const recentHistory = history
    .filter((m) => m.id !== 'welcome')
    .slice(-8)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      text: m.content.slice(0, MAX_PROMPT_LENGTH),
    }));

  try {
    const { data, error } = await supabase.functions.invoke('ai-assistant', {
      body: {
        goal: trimmedPrompt,
        history: recentHistory,
      },
    });

    if (error || !data || typeof data.message !== 'string') {
      const detail = error?.message || 'Cloud AI service unavailable';
      return buildLocalFallbackResponse(
        userId,
        trimmedPrompt,
        medications,
        concerns,
        `Offline fallback used (${detail})`
      );
    }

    let validatedProposal: AIActionProposal | undefined;
    if (data.proposal && typeof data.proposal === 'object') {
      const validSchedules = validateProposedSchedules(
        data.proposal.proposed_action?.schedules,
        medications
      );
      if (validSchedules.length > 0 && data.proposal.user_id === userId) {
        validatedProposal = {
          ...(data.proposal as AIActionProposal),
          proposed_action: { schedules: validSchedules },
          status: 'pending',
        };
      }
    }

    return {
      message: data.message,
      proposal: validatedProposal,
      source: 'live_ai',
    };
  } catch {
    return buildLocalFallbackResponse(
      userId,
      trimmedPrompt,
      medications,
      concerns,
      'Offline fallback used (Edge Function unreachable)'
    );
  }
}

export async function approveProposal(userId: string, proposal: AIActionProposal): Promise<void> {
  await aiTools.save_approved_reminders(userId, proposal);

  const isExplicitDemo = sessionStorage.getItem('medicare_demo_mode') === 'true';
  if (isSupabaseConfigured && !isExplicitDemo) {
    await supabase
      .from('ai_action_proposals')
      .update({ status: 'approved' })
      .eq('id', proposal.id)
      .eq('user_id', userId);
  }
}

export async function rejectProposal(proposalId: string, userId?: string): Promise<void> {
  // Proposal rejected by user; no reminders or schedules modified
  const isExplicitDemo = sessionStorage.getItem('medicare_demo_mode') === 'true';
  if (isSupabaseConfigured && !isExplicitDemo && userId) {
    await supabase
      .from('ai_action_proposals')
      .update({ status: 'rejected' })
      .eq('id', proposalId)
      .eq('user_id', userId);
  }
}

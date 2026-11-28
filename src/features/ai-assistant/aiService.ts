import { offlineService } from '@/services/offline';
import { scheduleService } from '@/features/scheduling/scheduleService';
import type { Medication, MedicationSchedule, SafetyConcern, AIActionProposal } from '@/types';

const KNOWN_INTERACTIONS: Array<{ drugs: string[]; severity: SafetyConcern['severity']; description: string; recommendation: string }> = [
  { drugs: ['metformin', 'glimepiride'], severity: 'medium', description: 'Both lower blood sugar. Combined use increases risk of hypoglycemia (dizziness, shakiness).', recommendation: 'Monitor fasting and post-meal blood sugar closely. Consult doctor before adjusting doses.' },
  { drugs: ['amlodipine', 'atenolol'], severity: 'medium', description: 'Dual blood pressure reduction may cause excessive hypotension (orthostatic dizziness upon standing).', recommendation: 'Stand up slowly from resting position. Keep track of daily morning BP readings.' },
  { drugs: ['aspirin', 'warfarin'], severity: 'high', description: 'Dual anticoagulation significantly increases internal and gastrointestinal bleeding risk.', recommendation: 'Requires strict medical supervision and INR monitoring. Report any unusual bruising to doctor.' },
  { drugs: ['metformin', 'amlodipine'], severity: 'low', description: 'Standard complementary therapy for diabetic patients with hypertension.', recommendation: 'Safe together. Take Metformin with meals to minimize gastrointestinal discomfort.' },
  { drugs: ['atorvastatin', 'amlodipine'], severity: 'medium', description: 'Amlodipine moderately increases Atorvastatin plasma concentrations.', recommendation: 'Report unexplained muscle pain or fatigue to your physician immediately.' }
];

export const aiTools = {
  async get_medications(): Promise<Medication[]> {
    return await offlineService.getCachedMedications();
  },

  async get_schedule(userId: string): Promise<MedicationSchedule[]> {
    return await scheduleService.getAllSchedules(userId);
  },

  async check_safety_concerns(medications: Medication[]): Promise<SafetyConcern[]> {
    const concerns: SafetyConcern[] = [];
    const medNames = medications.map(m => m.medicine_name.toLowerCase());

    for (const interaction of KNOWN_INTERACTIONS) {
      const matchCount = interaction.drugs.filter(d =>
        medNames.some(mn => mn.includes(d) || d.includes(mn))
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

  async propose_reminders(
    userId: string,
    medications: Medication[],
  ): Promise<AIActionProposal> {
    const defaultTimes = ['08:30', '13:00', '20:30'];
    const proposed = medications.map((m, idx) => ({
      medication_id: m.id,
      medication_name: m.medicine_name,
      prescribed_dosage: m.prescribed_dosage,
      time: defaultTimes[idx % defaultTimes.length],
      meal_relation: m.instructions?.toLowerCase().includes('breakfast') || m.instructions?.toLowerCase().includes('meal') ? 'with_meal' : 'after_meal',
    }));

    return {
      id: crypto.randomUUID(),
      user_id: userId,
      action_type: 'create_schedule',
      proposed_action: { schedules: proposed },
      explanation: '',
      status: 'pending',
      created_at: new Date().toISOString(),
    };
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
          meal_relation: item.meal_relation,
          frequency: 'daily',
        });
      }
    }
  },
};

export async function getAIResponse(
  userId: string,
  _userPrompt: string
): Promise<{ message: string; proposal?: AIActionProposal }> {
  const medications = await aiTools.get_medications();
  const concerns = await aiTools.check_safety_concerns(medications);

  if (medications.length === 0) {
    return {
      message: "I checked your profile but didn't find any medications yet. Please add your BP or diabetes medicines first on the Medicines tab so I can create an optimized schedule and safety review for you.",
    };
  }

  let text = `Hello! I analyzed your ${medications.length} active medications (${medications.map(m => m.medicine_name).join(', ')}):\n\n`;
  text += `📋 **Proposed Elderly-Friendly Daily Schedule:**\n`;

  const proposal = await aiTools.propose_reminders(userId, medications);
  const items = (proposal.proposed_action as any).schedules;

  items.forEach((item: any) => {
    text += `• **${item.time}** — ${item.medication_name} (${item.prescribed_dosage}) [${item.meal_relation.replace('_', ' ')}]\n`;
  });

  if (concerns.length > 0) {
    text += `\n⚠️ **Interaction & Safety Precautions (Ask Doctor / Pharmacist):**\n`;
    concerns.forEach(c => {
      text += `• **${c.medications.join(' + ').toUpperCase()}**: ${c.description}\n  *Precaution:* ${c.recommendation}\n`;
    });
  } else {
    text += `\n✅ No adverse drug-drug interactions detected among current entries. Ensure taking morning doses with water.\n`;
  }

  text += `\nWould you like me to set these reminders into your daily notification schedule?`;
  proposal.explanation = text;

  return { message: text, proposal };
}

export async function approveProposal(userId: string, proposal: AIActionProposal): Promise<void> {
  await aiTools.save_approved_reminders(userId, proposal);
}

export async function rejectProposal(_proposalId: string): Promise<void> {
  // Proposal rejected by user; no reminders or schedules modified
}

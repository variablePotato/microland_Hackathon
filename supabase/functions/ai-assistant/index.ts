// Supabase Edge Function: Agentic AI Orchestrator
// Runs server-side with scoped tools and human-in-the-loop proposals.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const KNOWN_INTERACTIONS = [
  {
    drugs: ['metformin', 'glimepiride'],
    severity: 'medium',
    description: 'Both lower blood sugar. Combined use increases hypoglycemia risk.',
    recommendation: 'Ask your doctor or pharmacist about blood sugar monitoring.',
  },
  {
    drugs: ['amlodipine', 'atenolol'],
    severity: 'medium',
    description: 'Both lower blood pressure and may cause dizziness when standing.',
    recommendation: 'Ask your doctor or pharmacist if you feel lightheaded.',
  },
  {
    drugs: ['atorvastatin', 'amlodipine'],
    severity: 'medium',
    description: 'Amlodipine can increase Atorvastatin levels.',
    recommendation: 'Ask your doctor or pharmacist about dosage limits.',
  },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization')!;
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { goal } = await req.json();

    // Tool 1: get_medications
    const { data: medications = [] } = await supabase
      .from('medications')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true);

    // Tool 2: get_schedule
    const { data: schedules = [] } = await supabase
      .from('medication_schedules')
      .select('*, medication:medications!inner(*)')
      .eq('medication.user_id', user.id)
      .eq('is_active', true);

    // Tool 3: check_safety_concerns
    const names = medications.map((m: any) => m.medicine_name.toLowerCase());
    const concerns = KNOWN_INTERACTIONS.filter(
      (i) => i.drugs.filter((d) => names.some((n: string) => n.includes(d))).length >= 2
    );

    // Tool 4: propose_reminders (not saved until user approves)
    const defaultTimes = ['08:30', '13:00', '20:30'];
    const proposed = medications.map((m: any, idx: number) => ({
      medication_id: m.id,
      medication_name: m.medicine_name,
      prescribed_dosage: m.prescribed_dosage,
      time: defaultTimes[idx % defaultTimes.length],
      meal_relation: 'with_meal',
    }));

    const explanation = [
      `Goal: ${goal || 'Create medication schedule & safety review'}`,
      `Found ${medications.length} active medicines and ${schedules.length} existing schedules.`,
      concerns.length > 0
        ? `Flagged ${concerns.length} interaction note(s) to ask your doctor/pharmacist.`
        : 'No known interactions found in local table (ask your pharmacist to confirm).',
    ].join('\n');

    const { data: proposal } = await supabase
      .from('ai_action_proposals')
      .insert({
        user_id: user.id,
        action_type: 'create_schedule',
        proposed_action: { schedules: proposed, concerns },
        explanation,
        status: 'pending',
      })
      .select()
      .single();

    return new Response(JSON.stringify({ proposal, concerns }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

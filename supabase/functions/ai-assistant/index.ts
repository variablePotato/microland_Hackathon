// Supabase Edge Function: Authenticated Agentic AI Orchestrator
// Reads GEMINI_API_KEY exclusively from server-side Deno secrets.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VALID_MEAL_RELATIONS = new Set([
  'before_meal',
  'after_meal',
  'with_meal',
  'empty_stomach',
  'any',
]);
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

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
    drugs: ['aspirin', 'warfarin'],
    severity: 'high',
    description: 'Dual anticoagulation significantly increases bleeding risk.',
    recommendation: 'Ask your doctor or pharmacist immediately if you notice unusual bruising.',
  },
  {
    drugs: ['metformin', 'amlodipine'],
    severity: 'low',
    description: 'Commonly prescribed together for diabetes and blood pressure.',
    recommendation: 'Take Metformin with meals to reduce stomach upset; confirm with your pharmacist.',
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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => null);
    const goal = typeof body?.goal === 'string' ? body.goal.trim() : '';
    if (!goal || goal.length > 2000) {
      return new Response(JSON.stringify({ error: 'Invalid or missing goal (1-2000 chars)' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!geminiKey) {
      return new Response(
        JSON.stringify({ error: 'GEMINI_API_KEY is not configured in Supabase secrets' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Fetch authoritative medications and schedules strictly scoped to verified user.id
    const { data: medications = [], error: medsErr } = await supabase
      .from('medications')
      .select('id, medicine_name, generic_name, prescribed_dosage, form, instructions, quantity_remaining')
      .eq('user_id', user.id)
      .eq('is_active', true);

    if (medsErr) {
      return new Response(JSON.stringify({ error: 'Failed to load medications' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: schedules = [] } = await supabase
      .from('medication_schedules')
      .select('id, medication_id, scheduled_time, meal_relation, frequency, medication:medications!inner(user_id, medicine_name)')
      .eq('medication.user_id', user.id)
      .eq('is_active', true);

    const names = (medications || []).map((m: any) => String(m.medicine_name || '').toLowerCase());
    const concerns = KNOWN_INTERACTIONS.filter(
      (i) => i.drugs.filter((d) => names.some((n: string) => n.includes(d) || d.includes(n))).length >= 2
    );

    const sanitizedHistory = Array.isArray(body?.history)
      ? body.history
          .slice(-8)
          .filter((h: any) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string')
          .map((h: any) => ({
            role: h.role,
            parts: [{ text: h.text.slice(0, 2000) }],
          }))
      : [];

    const models = ['gemini-3.8-flash', 'gemma-4-26b-a4b-it'];
    let geminiRes: Response | null = null;

    for (const model of models) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [
                {
                  text: 'You are MediCare, a warm elderly care assistant. Never diagnose, prescribe, or advise doubling missed doses. Only reference medications in the provided context. Reply strictly in JSON with keys: reply (string), should_propose_schedule (boolean), proposed_schedules (array of {medication_id, medication_name, prescribed_dosage, time (HH:MM 24h), meal_relation (before_meal|after_meal|with_meal|empty_stomach|any), reason}). Always frame precautions as "ask your doctor or pharmacist".',
                },
              ],
            },
            contents: [
              ...sanitizedHistory,
              {
                role: 'user',
                parts: [
                  {
                    text: `Context: ${JSON.stringify({ medications, schedules, concerns })}\nUser message: ${goal}`,
                  },
                ],
              },
            ],
            generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
          }),
        }
      );

      if (res.ok) {
        geminiRes = res;
        break;
      }
    }

    if (!geminiRes) {
      return new Response(JSON.stringify({ error: 'Upstream AI provider unavailable' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiJson = await geminiRes.json();
    const parts = geminiJson?.candidates?.[0]?.content?.parts || [];
    const answerParts = parts.filter((p: any) => !p.thought && typeof p.text === 'string');
    const raw = (answerParts.length > 0 ? answerParts : parts)
      .map((p: any) => p.text || '')
      .join('\n')
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let replyText = raw;
    let validProposedSchedules: any[] = [];

    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed.reply === 'string') {
        replyText = parsed.reply;
      }
      if (parsed.should_propose_schedule && Array.isArray(parsed.proposed_schedules)) {
        // Strictly validate AI tool arguments against user's owned medications
        for (const item of parsed.proposed_schedules) {
          const ownedMed = (medications || []).find((m: any) => m.id === item?.medication_id);
          const time = typeof item?.time === 'string' ? item.time.trim() : '';
          const mealRel = VALID_MEAL_RELATIONS.has(item?.meal_relation) ? item.meal_relation : 'any';
          if (ownedMed && TIME_24H_REGEX.test(time)) {
            validProposedSchedules.push({
              medication_id: ownedMed.id,
              medication_name: ownedMed.medicine_name,
              prescribed_dosage: ownedMed.prescribed_dosage,
              time,
              meal_relation: mealRel,
              reason: typeof item?.reason === 'string' ? item.reason.slice(0, 200) : undefined,
            });
          }
        }
      }
    } catch {
      // Non-JSON fallback text preserved safely without creating unvalidated schedule proposals
    }

    let proposal = null;
    if (validProposedSchedules.length > 0) {
      const summary = validProposedSchedules
        .map(
          (s) =>
            `• ${s.time} — ${s.medication_name} (${s.prescribed_dosage}) [${String(s.meal_relation).replace(/_/g, ' ')}]`
        )
        .join('\n');

      const { data } = await supabase
        .from('ai_action_proposals')
        .insert({
          user_id: user.id,
          action_type: 'create_schedule',
          proposed_action: { schedules: validProposedSchedules, concerns },
          explanation: summary,
          status: 'pending',
        })
        .select()
        .single();
      proposal = data;
    }

    return new Response(
      JSON.stringify({ message: replyText, proposal, concerns, source: 'live_ai' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

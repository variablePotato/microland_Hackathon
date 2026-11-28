// Supabase Edge Function: Agentic AI Orchestrator with Gemini API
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
    const geminiKey = Deno.env.get('GEMINI_API_KEY');

    const { data: medications = [] } = await supabase
      .from('medications')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true);

    const { data: schedules = [] } = await supabase
      .from('medication_schedules')
      .select('*, medication:medications!inner(*)')
      .eq('medication.user_id', user.id)
      .eq('is_active', true);

    const names = medications.map((m: any) => m.medicine_name.toLowerCase());
    const concerns = KNOWN_INTERACTIONS.filter(
      (i) => i.drugs.filter((d) => names.some((n: string) => n.includes(d))).length >= 2
    );

    let replyText = '';
    let proposedSchedules: any[] = [];

    if (geminiKey) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [{
                text: 'You are MediCare, a warm elderly care assistant. Reply in JSON with keys: reply (string), should_propose_schedule (boolean), proposed_schedules (array of {medication_id, medication_name, prescribed_dosage, time, meal_relation, reason}). Always advise asking a doctor or pharmacist for medical changes.',
              }],
            },
            contents: [{
              role: 'user',
              parts: [{
                text: `Context: ${JSON.stringify({ medications, schedules, concerns })}\nUser message: ${goal}`,
              }],
            }],
            generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
          }),
        }
      );

      const geminiJson = await geminiRes.json();
      const raw = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (raw) {
        const parsed = JSON.parse(raw);
        replyText = parsed.reply || '';
        if (parsed.should_propose_schedule && Array.isArray(parsed.proposed_schedules)) {
          proposedSchedules = parsed.proposed_schedules;
        }
      }
    }

    let proposal = null;
    if (proposedSchedules.length > 0) {
      const { data } = await supabase
        .from('ai_action_proposals')
        .insert({
          user_id: user.id,
          action_type: 'create_schedule',
          proposed_action: { schedules: proposedSchedules, concerns },
          explanation: replyText,
          status: 'pending',
        })
        .select()
        .single();
      proposal = data;
    }

    return new Response(JSON.stringify({ message: replyText, proposal, concerns }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

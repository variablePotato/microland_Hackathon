// Supabase Edge Function: Context-Aware Multilingual AI Assistant
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

    const { goal, patient_id } = await req.json();
    const targetPatientId = patient_id || user.id;
    const geminiKey = Deno.env.get('GEMINI_API_KEY');

    const { data: medications = [] } = await supabase
      .from('medications')
      .select('*')
      .eq('user_id', targetPatientId)
      .eq('is_active', true);

    const medIds = medications.map((m: any) => m.id);
    const { data: schedules = [] } = medIds.length
      ? await supabase
          .from('medication_schedules')
          .select('*')
          .in('medication_id', medIds)
          .eq('is_active', true)
      : { data: [] };

    let replyText = 'Please check your today schedule in MediCare.';
    if (geminiKey) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [{
                text: 'You are MediCare, a safe elderly medication assistant supporting English, Hindi, and Hinglish. Match the user language. Refuse off-topic queries politely. Never prescribe, diagnose, or suggest doubling a missed dose.',
              }],
            },
            contents: [{
              role: 'user',
              parts: [{
                text: `Context: ${JSON.stringify({ medications, schedules })}\nUser message: ${goal}`,
              }],
            }],
            generationConfig: { temperature: 0.2 },
          }),
        }
      );

      const geminiJson = await geminiRes.json();
      const raw = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (raw) replyText = raw;
    }

    return new Response(JSON.stringify({ message: replyText }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

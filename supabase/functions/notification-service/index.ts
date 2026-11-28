// Supabase Edge Function: Caregiver Missed-Dose Push Notification Service
// Dispatches remote FCM push alerts to approved caregivers when a dose is missed.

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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { type, patient_id, medicine_name, scheduled_time, message } = await req.json();

    const { data: links = [] } = await supabase
      .from('caregiver_links')
      .select('caregiver_id')
      .eq('patient_id', patient_id)
      .eq('permission_status', 'approved');

    const caregiverIds = links.map((l: any) => l.caregiver_id);
    if (caregiverIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: tokens = [] } = await supabase
      .from('device_tokens')
      .select('fcm_token')
      .in('user_id', caregiverIds);

    const fcmServerKey = Deno.env.get('FCM_SERVER_KEY');
    let sent = 0;

    const notifTitle =
      type === 'sos_alert' ? '🚨 EMERGENCY SOS ALERT' : 'MediCare Missed Dose Alert';
    const notifBody =
      type === 'sos_alert'
        ? message || 'Patient triggered an emergency SOS alert!'
        : `Patient missed ${medicine_name} scheduled at ${scheduled_time}.`;

    if (fcmServerKey) {
      for (const t of tokens) {
        await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            Authorization: `key=${fcmServerKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: t.fcm_token,
            priority: 'high',
            notification: {
              title: notifTitle,
              body: notifBody,
            },
          }),
        });
        sent++;
      }
    }

    return new Response(JSON.stringify({ sent, targets: tokens.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

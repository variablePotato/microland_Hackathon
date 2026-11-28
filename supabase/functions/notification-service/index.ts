// Supabase Edge Function: Caregiver Alert & Push Notification Service
// Dispatches remote FCM push alerts to approved caregivers for missed, skipped,
// unconfirmed doses, low stock, or medicine addition requests.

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

    const {
      patient_id,
      patient_name,
      type,
      title,
      message,
      medicine_name,
      scheduled_time,
    } = await req.json();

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

    const pushTitle = title || `MediCare Alert (${type || 'update'})`;
    const pushBody =
      message ||
      `${patient_name || 'Patient'} update for ${medicine_name || 'medicine'} at ${scheduled_time || 'scheduled time'}.`;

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
            notification: {
              title: pushTitle,
              body: pushBody,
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

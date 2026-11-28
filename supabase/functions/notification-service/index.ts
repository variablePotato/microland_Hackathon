// Supabase Edge Function: Authorized Caregiver Missed-Dose Push Notification Service
// Enforces JWT authentication and patient/caregiver ownership before using service-role key.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server configuration incomplete' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Authenticate caller via user-scoped client (respects RLS)
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Validate request payload
    const body = await req.json().catch(() => null);
    const patientId = typeof body?.patient_id === 'string' ? body.patient_id.trim() : '';
    const medicineName = typeof body?.medicine_name === 'string' ? body.medicine_name.trim().slice(0, 120) : '';
    const scheduledTime = typeof body?.scheduled_time === 'string' ? body.scheduled_time.trim().slice(0, 32) : '';

    if (!UUID_REGEX.test(patientId) || !medicineName || !scheduledTime) {
      return new Response(
        JSON.stringify({ error: 'Invalid input: patient_id (UUID), medicine_name, and scheduled_time are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // 3. Authorization check: caller must be the patient OR an explicitly approved caregiver
    let authorized = user.id === patientId;
    if (!authorized) {
      const { data: callerLink } = await userClient
        .from('caregiver_links')
        .select('id')
        .eq('patient_id', patientId)
        .eq('caregiver_id', user.id)
        .eq('permission_status', 'approved')
        .maybeSingle();
      authorized = Boolean(callerLink);
    }

    if (!authorized) {
      return new Response(JSON.stringify({ error: 'Forbidden: not authorized for this patient' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 4. Only after authorization succeeds, use service-role solely to read caregiver FCM tokens
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: links = [] } = await adminClient
      .from('caregiver_links')
      .select('caregiver_id')
      .eq('patient_id', patientId)
      .eq('permission_status', 'approved');

    const caregiverIds = (links || []).map((l: any) => l.caregiver_id).filter(Boolean);
    if (caregiverIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0, targets: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: tokens = [] } = await adminClient
      .from('device_tokens')
      .select('fcm_token')
      .in('user_id', caregiverIds);

    const fcmServerKey = Deno.env.get('FCM_SERVER_KEY')?.trim();
    if (!fcmServerKey) {
      return new Response(
        JSON.stringify({ error: 'FCM_SERVER_KEY not configured', sent: 0, targets: (tokens || []).length }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let sent = 0;
    for (const t of tokens || []) {
      const fcmRes = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          Authorization: `key=${fcmServerKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: t.fcm_token,
          notification: {
            title: 'MediCare Missed Dose Alert',
            body: `Patient missed ${medicineName} scheduled at ${scheduledTime}.`,
          },
        }),
      });
      if (fcmRes.ok) {
        sent++;
      }
    }

    return new Response(JSON.stringify({ sent, targets: (tokens || []).length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

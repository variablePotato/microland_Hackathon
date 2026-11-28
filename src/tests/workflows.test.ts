/**
 * Comprehensive Workflow Verification Suite for MediCare
 * Tests all 10 critical workflows end-to-end against real service logic.
 */
import assert from 'node:assert/strict';

// Minimal browser storage + window + WebSocket polyfills for Node test execution
const memStore = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => memStore.set(k, String(v)),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
};
(globalThis as any).window = {
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};
(globalThis as any).CustomEvent = class {
  type: string;
  constructor(type: string) {
    this.type = type;
  }
};
if (!(globalThis as any).WebSocket) {
  (globalThis as any).WebSocket = class {
    close() {}
    send() {}
  };
}

import type { Profile } from '../types';

function makeProfile(overrides: Partial<Profile>): Profile {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    full_name: 'User',
    role: 'patient',
    preferred_language: 'en',
    theme: 'light',
    timezone: 'Asia/Kolkata',
    biometric_enabled: false,
    quiet_hours_start: '22:00',
    quiet_hours_end: '07:00',
    reminder_limit: 4,
    grace_period_minutes: 60,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

async function runTests() {
  const { caregiverService, cacheKnownProfile } = await import('../features/caregiver/caregiverService');
  const { medicationService } = await import('../features/medication/medicationService');
  const { scheduleService } = await import('../features/scheduling/scheduleService');
  const { medicineRequestService } = await import('../features/requests/medicineRequestService');
  const { appNotificationService } = await import('../features/notifications/appNotificationService');
  const { notificationService } = await import('../services/notifications');
  const { computeAdherenceMetrics } = await import('../features/adherence/adherenceService');
  const { getAIResponse, executeConfirmedAssistantAction } = await import('../features/ai-assistant/aiService');
  const { biometricService } = await import('../services/biometric');
  const { getLocalDateString } = await import('../utils/id');
  const { detectLanguage: detectVoiceLang } = await import('../services/voice');
  (globalThis as any).localStorage.clear();

  const patient1 = makeProfile({ id: 'p-1', full_name: 'Ramesh Sharma', role: 'patient' });
  const patient2 = makeProfile({ id: 'p-2', full_name: 'Sita Devi', role: 'patient' });
  const cg1 = makeProfile({
    id: 'cg-1',
    full_name: 'Rahul Sharma',
    role: 'caregiver',
    caregiver_code: 'CG-111111',
  });
  const cg2 = makeProfile({
    id: 'cg-2',
    full_name: 'Dr. Verma',
    role: 'caregiver',
    caregiver_code: 'CG-222222',
  });
  const strangerCg = makeProfile({
    id: 'cg-stranger',
    full_name: 'Unauthorized User',
    role: 'caregiver',
    caregiver_code: 'CG-999999',
  });

  [patient1, patient2, cg1, cg2, strangerCg].forEach(cacheKnownProfile);

  // Scenario 1: Multiple Caregivers connected to one patient
  await caregiverService.requestCaregiverByCode(patient1.id, 'CG-111111', 'primary');
  await caregiverService.requestCaregiverByCode(patient1.id, 'CG-222222', 'secondary');
  const p1Caregivers = await caregiverService.getConnectedCaregivers(patient1.id);
  assert.equal(p1Caregivers.length, 2, 'Patient 1 should have 2 connected caregivers');

  // Scenario 2: Multiple Patients + Authorization Enforcement
  const reqLink = await caregiverService.requestPatientConnection(
    cg1.id,
    patient2.id,
    cg1.full_name,
    'primary'
  );
  assert.equal(reqLink.permission_status, 'pending', 'Caregiver link must stay pending until patient approves');
  assert.equal(
    await caregiverService.isAuthorizedForPatient(cg1.id, patient2.id, false),
    false,
    'Caregiver must NOT have access before patient approves'
  );
  await caregiverService.respondToRequest(reqLink.id, patient2.id, 'approved', 'primary');
  const cg1Patients = await caregiverService.getConnectedPatients(cg1.id);
  assert.equal(cg1Patients.length, 2, 'Caregiver 1 should now manage 2 patients');
  await assert.rejects(
    () => medicationService.getAll(patient1.id, strangerCg.id),
    /Unauthorized/,
    'Unauthorized caregiver must be rejected by backend service'
  );

  // Scenario 3 & 7: Medicine Taken + Stock Decrement + Low Stock Alert + Refill Forecast
  const med = await medicationService.create(
    patient1.id,
    {
      medicine_name: 'Metformin',
      prescribed_dosage: '500mg',
      quantity_remaining: 6,
      refill_threshold: 5,
      daily_dosage_units: 1,
    },
    cg1.id
  );
  const sched = await scheduleService.createSchedule(
    {
      medication_id: med.id,
      scheduled_time: '08:00',
      frequency: 'daily',
      meal_relation: 'after_meal',
    },
    cg1.id
  );
  let todayDoses = await scheduleService.getTodayDoses(patient1.id, patient1, patient1.id);
  assert.equal(todayDoses.length, 1);

  await scheduleService.markDose(todayDoses[0].id, 'taken', {
    source: 'manual',
    patientName: patient1.full_name,
  });
  const medsAfterTake = await medicationService.getAll(patient1.id);
  assert.equal(medsAfterTake[0].quantity_remaining, 5, 'Stock must decrement from 6 to 5');

  // Both caregivers should receive low stock alert because stock == threshold (5)
  const cg1NotifsLow = await appNotificationService.listForUser(cg1.id);
  const cg2NotifsLow = await appNotificationService.listForUser(cg2.id);
  assert.ok(cg1NotifsLow.some((n) => n.type === 'low_stock'), 'CG1 gets low stock alert');
  assert.ok(cg2NotifsLow.some((n) => n.type === 'low_stock'), 'CG2 gets low stock alert');

  // Record Refill: 5 + 30 = 35
  const refillRes = await medicationService.recordRefill({
    medication: medsAfterTake[0],
    addedStock: 30,
    recordedBy: cg1.id,
  });
  assert.equal(refillRes.medication.quantity_remaining, 35);

  // Scenario 4: Medicine Skipped Alert to all Caregivers
  const med2 = await medicationService.create(
    patient1.id,
    { medicine_name: 'Atorvastatin', prescribed_dosage: '20mg', quantity_remaining: 20, refill_threshold: 5 },
    cg1.id
  );
  await scheduleService.createSchedule(
    { medication_id: med2.id, scheduled_time: '21:00', frequency: 'daily' },
    cg1.id
  );
  todayDoses = await scheduleService.getTodayDoses(patient1.id, patient1);
  const atorvaDose = todayDoses.find((d) => d.schedule?.medication_id === med2.id)!;
  await scheduleService.markDose(atorvaDose.id, 'skipped', {
    source: 'manual',
    patientName: patient1.full_name,
  });
  const cg1Alerts = await appNotificationService.listForUser(cg1.id);
  const cg2Alerts = await appNotificationService.listForUser(cg2.id);
  assert.ok(cg1Alerts.some((n) => n.type === 'dose_skipped'), 'CG1 must get skipped dose alert');
  assert.ok(cg2Alerts.some((n) => n.type === 'dose_skipped'), 'CG2 must get skipped dose alert');

  const adhMetrics = computeAdherenceMetrics(await scheduleService.getTodayDoses(patient1.id, patient1));
  assert.equal(adhMetrics.taken, 1);
  assert.equal(adhMetrics.skipped, 1);
  assert.equal(adhMetrics.adherencePercent, 50);

  // Scenario 5: 30-Minute Reminder Engine + Deduplication + Escalation
  const med3 = await medicationService.create(
    patient1.id,
    { medicine_name: 'Amlodipine', prescribed_dosage: '5mg', quantity_remaining: 20, refill_threshold: 5 },
    cg1.id
  );
  const todayStr = getLocalDateString();
  const dueDose = {
    id: 'dose-test-rem-1',
    schedule_id: 'sched-test-rem-1',
    scheduled_for: `${todayStr}T09:00:00`,
    status: 'pending' as const,
    reminder_count: 0,
    created_at: new Date().toISOString(),
    schedule: {
      id: 'sched-test-rem-1',
      medication_id: med3.id,
      scheduled_time: '09:00',
      frequency: 'daily' as const,
      start_date: todayStr,
      is_active: true,
      created_at: new Date().toISOString(),
      medication: med3,
    },
  };
  const daytimeNow = new Date(`${todayStr}T09:05:00`);
  const eval1 = await notificationService.evaluatePendingReminders([dueDose], patient1, daytimeNow);
  assert.ok(eval1.dueDose, 'First reminder should trigger at due time');
  assert.equal(eval1.reminderRound, 1);

  // 10 mins later: must NOT re-trigger (< 30 mins)
  const evalTooSoon = await notificationService.evaluatePendingReminders(
    [eval1.dueDose!],
    patient1,
    new Date(`${todayStr}T09:15:00`)
  );
  assert.equal(evalTooSoon.dueDose, null, 'Must not repeat before 30 minutes');

  // 31 mins later: MUST trigger reminder round 2
  const eval2 = await notificationService.evaluatePendingReminders(
    [eval1.dueDose!],
    patient1,
    new Date(`${todayStr}T09:36:00`)
  );
  assert.ok(eval2.dueDose, 'Second reminder must trigger after 30 minutes');
  assert.equal(eval2.reminderRound, 2);

  // Scenario 6: Medicine Addition Request & Caregiver Approval
  const medReq = await medicineRequestService.createRequest({
    patientId: patient1.id,
    patientName: patient1.full_name,
    medicine_name: 'Vitamin D3',
    dosage: '1000 IU',
    requested_via: 'button',
  });
  assert.equal(medReq.status, 'pending');
  const medsBeforeApprove = await medicationService.getAll(patient1.id);
  assert.ok(!medsBeforeApprove.some((m) => m.medicine_name === 'Vitamin D3'));

  await medicineRequestService.approveRequest({
    requestId: medReq.id,
    caregiverId: cg1.id,
    medicationData: {
      medicine_name: 'Vitamin D3',
      prescribed_dosage: '1000 IU',
      form: 'capsule',
      quantity_remaining: 30,
      refill_threshold: 5,
    },
    scheduleData: { scheduled_time: '10:00', meal_relation: 'after_meal', frequency: 'daily' },
  });
  const medsAfterApprove = await medicationService.getAll(patient1.id);
  assert.ok(medsAfterApprove.some((m) => m.medicine_name === 'Vitamin D3'));

  // Scenario 8 & 10: Multilingual Voice Assistant (EN / HI / Hinglish) + Safety + Off-topic Guardrails
  assert.equal(detectVoiceLang('Maine subah ki dawa le li hai kya?'), 'hinglish');
  assert.equal(detectVoiceLang('मैंने सुबह की दवा ले ली है क्या?'), 'hi');
  assert.equal(detectVoiceLang('Have I taken my morning medicine?'), 'en');

  const ctx = {
    authUserId: patient1.id,
    role: 'patient' as const,
    userName: patient1.full_name,
    patientId: patient1.id,
    patientName: patient1.full_name,
    patientProfile: patient1,
  };

  const enResp = await getAIResponse(ctx, 'What medicines do I need to take today?');
  assert.equal(enResp.intent, 'get_today_schedule');
  assert.ok(enResp.message.includes('Metformin'));

  const hiResp = await getAIResponse(ctx, 'मैंने सुबह की दवा ले ली है क्या?');
  assert.equal(hiResp.language, 'hi');
  assert.equal(hiResp.intent, 'check_dose_status');

  const hinglishResp = await getAIResponse(ctx, 'Mujhe ek nayi medicine add karwani hai');
  assert.equal(hinglishResp.language, 'hinglish');
  assert.equal(hinglishResp.intent, 'request_medicine_addition');
  assert.ok(hinglishResp.pendingConfirmation, 'Must confirm before creating request');
  const execReq = await executeConfirmedAssistantAction(ctx, hinglishResp.pendingConfirmation!, 'hinglish');
  assert.ok(execReq.didMutateData);

  const offTopic = await getAIResponse(ctx, 'Who won yesterday cricket match?');
  assert.equal(offTopic.intent, 'off_topic');
  assert.ok(offTopic.message.includes('medicine assistant'));

  const unsafeDose = await getAIResponse(ctx, 'Can I double my dose because I missed one?');
  assert.equal(unsafeDose.intent, 'unsafe_medical');
  assert.ok(unsafeDose.message.toLowerCase().includes('doctor or pharmacist'));

  // Scenario 9: Biometric non-simulation & PIN fallback verification
  const bioRes = await biometricService.verify({ userId: cg1.id });
  assert.equal(bioRes.verified, false, 'Web without native/WebAuthn must NEVER auto-pass biometrics');
  const pinHash = await biometricService.savePin('4829', cg1.id);
  assert.equal(await biometricService.verifyPin('4829', cg1.id, pinHash), true);
  assert.equal(await biometricService.verifyPin('0000', cg1.id, pinHash), false);

  console.log('ALL 10 WORKFLOW SCENARIOS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});

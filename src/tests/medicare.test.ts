import { describe, it, expect, beforeEach, vi } from 'vitest';
import { medicationService } from '@/features/medication/medicationService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { adherenceService } from '@/features/adherence/adherenceService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { aiTools, getAIResponse, approveProposal, rejectProposal } from '@/features/ai-assistant/aiService';
import { offlineService } from '@/services/offline';
import { biometricService } from '@/services/biometric';
import { notificationService } from '@/services/notifications';
import { speechService } from '@/services/speech';

const TEST_USER_ID = 'test-user-1';

describe('MediCare End-to-End Service Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('1. Medication Service: seeds defaults, creates, updates, filters low stock, and removes', async () => {
    const seeded = await medicationService.getAll(TEST_USER_ID);
    expect(seeded.length).toBe(3);
    expect(seeded.map(m => m.medicine_name)).toContain('Metformin');

    const added = await medicationService.create(TEST_USER_ID, {
      medicine_name: 'Glimepiride',
      prescribed_dosage: '2mg',
      quantity_remaining: 3,
      refill_threshold: 5,
    });
    expect(added.medicine_name).toBe('Glimepiride');

    const lowStock = await medicationService.getLowStock(TEST_USER_ID);
    expect(lowStock.some(m => m.medicine_name === 'Glimepiride')).toBe(true);
    expect(lowStock.some(m => m.medicine_name === 'Atorvastatin')).toBe(true);

    await medicationService.update(added.id, { quantity_remaining: 30 });
    const afterRefill = await medicationService.getLowStock(TEST_USER_ID);
    expect(afterRefill.some(m => m.medicine_name === 'Glimepiride')).toBe(false);

    await medicationService.remove(added.id);
    const remaining = await medicationService.getAll(TEST_USER_ID);
    expect(remaining.some(m => m.id === added.id)).toBe(false);
  });

  it('2. Schedule Service: generates today doses and handles Taken (tick) + Skipped (cross)', async () => {
    const doses = await scheduleService.getTodayDoses(TEST_USER_ID);
    expect(doses.length).toBe(3);
    expect(doses[0].schedule?.medication).toBeDefined();
    expect(doses[0].status).toBe('pending');

    const initialQty = doses[0].schedule!.medication!.quantity_remaining;
    const takenDose = await scheduleService.markDose(doses[0].id, 'taken');
    expect(takenDose?.status).toBe('taken');
    expect(takenDose?.marked_at).toBeDefined();

    const medsAfterTaken = await offlineService.getCachedMedications();
    const updatedMed = medsAfterTaken.find(m => m.id === doses[0].schedule!.medication_id);
    expect(updatedMed?.quantity_remaining).toBe(initialQty - 1);

    const skippedQty = doses[1].schedule!.medication!.quantity_remaining;
    const skippedDose = await scheduleService.markDose(doses[1].id, 'skipped');
    expect(skippedDose?.status).toBe('skipped');

    const medsAfterSkip = await offlineService.getCachedMedications();
    const unchangedMed = medsAfterSkip.find(m => m.id === doses[1].schedule!.medication_id);
    expect(unchangedMed?.quantity_remaining).toBe(skippedQty);
  });

  it('3. Adherence Service: excludes pending doses from denominator and computes rate', async () => {
    const doses = await scheduleService.getTodayDoses(TEST_USER_ID);
    await scheduleService.markDose(doses[0].id, 'taken');

    const weekly = await adherenceService.getWeeklyAdherence(TEST_USER_ID);
    expect(weekly.length).toBe(7);

    const todayEntry = weekly[weekly.length - 1];
    expect(todayEntry.taken).toBe(1);
    expect(todayEntry.total).toBe(1);
    expect(todayEntry.percent).toBe(100);

    const overall = await adherenceService.getOverallAdherence(TEST_USER_ID);
    expect(overall).toBeGreaterThan(80);
    expect(overall).toBeLessThanOrEqual(100);
  });

  it('4. Offline Service: queues sync items and marks them synced', async () => {
    await offlineService.addToSyncQueue({
      table_name: 'dose_logs',
      operation: 'update',
      record_id: 'dose-1',
      data: { status: 'taken' },
      created_at: new Date().toISOString(),
    });

    const pending = await offlineService.getPendingSyncItems();
    expect(pending.length).toBe(1);
    expect(pending[0].record_id).toBe('dose-1');

    await offlineService.markSynced(pending[0].id);
    const remaining = await offlineService.getPendingSyncItems();
    expect(remaining.length).toBe(0);
  });

  it('5. Caregiver Service: generates invite code, accepts valid code, rejects invalid code', async () => {
    const code = await caregiverService.generateInviteCode(TEST_USER_ID);
    expect(code.startsWith('CARE-')).toBe(true);

    await expect(caregiverService.acceptInvite('INVALID-9999', 'cg-2')).rejects.toThrow();

    await caregiverService.acceptInvite(code, 'cg-2');
    const links = await caregiverService.getLinks(TEST_USER_ID);
    const accepted = links.find(l => l.invite_code === code);
    expect(accepted?.permission_status).toBe('approved');
    expect(accepted?.caregiver_id).toBe('cg-2');
  });

  it('6. Bounded Agentic AI: detects drug interactions, proposes schedule, and saves only on approval', async () => {
    const meds = await medicationService.getAll(TEST_USER_ID);
    const concerns = await aiTools.check_safety_concerns(meds);
    expect(concerns.length).toBeGreaterThanOrEqual(2);

    // Simulate offline / no-key fallback for deterministic test
    localStorage.removeItem('medicare_gemini_api_key');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network disabled in test')));

    const aiRes = await getAIResponse(TEST_USER_ID, 'Make a simple schedule + precautions');
    expect(aiRes.message).toContain('Metformin');
    expect(aiRes.proposal).toBeDefined();
    expect(aiRes.proposal?.status).toBe('pending');

    // Before approval, only the 3 seeded schedules exist (proposal has not added any yet)
    const beforeApproval = await offlineService.getCachedSchedules();
    const initialCount = beforeApproval.length;

    // Rejecting should not create any new schedules
    await rejectProposal(aiRes.proposal!.id);
    expect((await offlineService.getCachedSchedules()).length).toBe(initialCount);

    // Approving should add the 3 proposed schedules
    await approveProposal(TEST_USER_ID, aiRes.proposal!);
    const afterApproval = await offlineService.getCachedSchedules();
    expect(afterApproval.length).toBe(initialCount + 3);
  });

  it('7. Native Wrappers: biometric, notification, and speech web fallbacks do not throw', async () => {
    const bioAvail = await biometricService.isAvailable();
    expect(typeof bioAvail).toBe('boolean');

    const bioRes = await biometricService.verify();
    expect(bioRes.verified).toBe(true);

    const perm = await notificationService.requestPermission();
    expect(typeof perm).toBe('boolean');

    expect(typeof speechService.isRecognitionSupported()).toBe('boolean');
    expect(typeof speechService.isSynthesisSupported()).toBe('boolean');
  });

  it('8. Extended AI Tools: adherence summary and refill status return accurate data', async () => {
    await medicationService.getAll(TEST_USER_ID);
    const adherence = await aiTools.get_adherence_summary(TEST_USER_ID);
    expect(adherence.overall_percent).toBeGreaterThan(0);
    expect(adherence.weekly.length).toBe(7);

    const refills = await aiTools.get_refill_status(TEST_USER_ID);
    expect(refills.length).toBe(3);
    const atorvastatin = refills.find(r => r.medicine_name === 'Atorvastatin');
    expect(atorvastatin?.needs_refill).toBe(true);
  });

  it('9. Emergency SOS: saves emergency contact and forwards SOS alert to caregivers', async () => {
    caregiverService.saveEmergencyContact({ name: 'Dr. Mehta', phone: '+91 99999 88888' });
    const contact = caregiverService.getEmergencyContact();
    expect(contact.name).toBe('Dr. Mehta');

    const res = await caregiverService.sendSOSAlert(TEST_USER_ID, 'Mr. Sharma', 'Feeling dizzy');
    expect(res.recipients.some(r => r.includes('Dr. Mehta'))).toBe(true);

    const history = caregiverService.getSOSHistory();
    expect(history.length).toBe(1);
    expect(history[0].message).toContain('Feeling dizzy');
  });

  it('10. AI Agent: proposes adding a new medicine directly from chat and saves on approval', async () => {
    await medicationService.getAll(TEST_USER_ID);
    localStorage.removeItem('medicare_gemini_api_key');

    const aiRes = await getAIResponse(TEST_USER_ID, 'add o2 for 6 pm after meal everyday');
    expect(aiRes.proposal).toBeDefined();
    expect((aiRes.proposal!.proposed_action as any).new_medicines[0].medicine_name).toBe('o2');
    expect((aiRes.proposal!.proposed_action as any).new_medicines[0].time).toBe('18:00');

    await approveProposal(TEST_USER_ID, aiRes.proposal!);
    const meds = await medicationService.getAll(TEST_USER_ID);
    expect(meds.some(m => m.medicine_name === 'o2')).toBe(true);
  });
});

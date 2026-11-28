import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { medicationService } from '@/features/medication/medicationService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import type { MedicineRequest, Medication, MedicationSchedule } from '@/types';

const STORAGE_KEY = 'medicare_medicine_requests_v2';

function readLocal(): MedicineRequest[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeLocal(items: MedicineRequest[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export const medicineRequestService = {
  async listForPatient(patientId: string): Promise<MedicineRequest[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('medicine_requests')
          .select('*, patient:profiles!patient_id(*)')
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false });
        if (!error && data) {
          const others = readLocal().filter((r) => r.patient_id !== patientId);
          writeLocal([...(data as MedicineRequest[]), ...others]);
          return data as MedicineRequest[];
        }
      } catch {}
    }
    return readLocal()
      .filter((r) => r.patient_id === patientId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async listForCaregiver(caregiverId: string): Promise<MedicineRequest[]> {
    const links = await caregiverService.getConnectedPatients(caregiverId);
    const patientIds = links.map((l) => l.patient_id);
    if (patientIds.length === 0) return [];

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('medicine_requests')
          .select('*, patient:profiles!patient_id(*)')
          .in('patient_id', patientIds)
          .order('created_at', { ascending: false });
        if (!error && data) {
          return data as MedicineRequest[];
        }
      } catch {}
    }

    return readLocal()
      .filter((r) => patientIds.includes(r.patient_id))
      .map((r) => ({
        ...r,
        patient: r.patient || links.find((l) => l.patient_id === r.patient_id)?.patient,
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async createRequest(input: {
    patientId: string;
    patientName?: string;
    medicine_name: string;
    dosage?: string;
    form?: Medication['form'];
    timing_preference?: string;
    notes?: string;
    requested_via: 'button' | 'voice';
  }): Promise<MedicineRequest> {
    const req: MedicineRequest = {
      id: crypto.randomUUID(),
      patient_id: input.patientId,
      medicine_name: input.medicine_name.trim(),
      dosage: input.dosage?.trim() || undefined,
      form: input.form || 'tablet',
      timing_preference: input.timing_preference?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      requested_via: input.requested_via,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('medicine_requests').insert(req);
      if (error) throw new Error(error.message);
    }

    writeLocal([req, ...readLocal()]);

    await appNotificationService.notifyAuthorizedCaregivers({
      patientId: input.patientId,
      patientName: input.patientName,
      actorId: input.patientId,
      type: 'medicine_request',
      severity: 'warning',
      title: 'New Medicine Addition Request',
      message: `${input.patientName || 'Patient'} requested to add ${req.medicine_name}${
        req.dosage ? ` (${req.dosage})` : ''
      }. Review & approve before scheduling.`,
      metadata: { request_id: req.id, medicine_name: req.medicine_name },
      sendPush: true,
    });

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return req;
  },

  async approveRequest(input: {
    requestId: string;
    caregiverId: string;
    medicationData: Partial<Medication>;
    scheduleData?: {
      scheduled_time: string;
      meal_relation?: MedicationSchedule['meal_relation'];
      frequency?: MedicationSchedule['frequency'];
    };
    reviewNotes?: string;
  }): Promise<Medication> {
    const existing = readLocal().find((r) => r.id === input.requestId);
    let patientId = existing?.patient_id;

    if (!patientId && isSupabaseConfigured) {
      const { data } = await supabase
        .from('medicine_requests')
        .select('patient_id')
        .eq('id', input.requestId)
        .single();
      patientId = data?.patient_id;
    }

    if (!patientId) throw new Error('Medicine request not found.');

    const allowed = await caregiverService.isAuthorizedForPatient(input.caregiverId, patientId, true);
    if (!allowed) {
      throw new Error('Read-only or unauthorized caregivers cannot approve medicine requests.');
    }

    const createdMed = await medicationService.create(patientId, input.medicationData, input.caregiverId);

    if (input.scheduleData?.scheduled_time) {
      await scheduleService.createSchedule(
        {
          medication_id: createdMed.id,
          scheduled_time: input.scheduleData.scheduled_time,
          meal_relation: input.scheduleData.meal_relation || 'any',
          frequency: input.scheduleData.frequency || 'daily',
        },
        input.caregiverId
      );
    }

    const reviewedAt = new Date().toISOString();
    const updates = {
      status: 'approved' as const,
      reviewed_by: input.caregiverId,
      review_notes: input.reviewNotes,
      created_medication_id: createdMed.id,
      reviewed_at: reviewedAt,
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('medicine_requests').update(updates).eq('id', input.requestId);
      if (error) throw new Error(error.message);
    }

    writeLocal(readLocal().map((r) => (r.id === input.requestId ? { ...r, ...updates } : r)));

    await appNotificationService.create({
      recipient_id: patientId,
      patient_id: patientId,
      actor_id: input.caregiverId,
      type: 'system',
      severity: 'info',
      title: 'Medicine Request Approved',
      message: `${createdMed.medicine_name} (${createdMed.prescribed_dosage}) has been approved and added to your schedule.`,
    });

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return createdMed;
  },

  async rejectRequest(requestId: string, caregiverId: string, reviewNotes?: string): Promise<void> {
    const existing = readLocal().find((r) => r.id === requestId);
    let patientId = existing?.patient_id;

    if (!patientId && isSupabaseConfigured) {
      const { data } = await supabase
        .from('medicine_requests')
        .select('patient_id')
        .eq('id', requestId)
        .single();
      patientId = data?.patient_id;
    }

    if (!patientId) throw new Error('Medicine request not found.');
    const allowed = await caregiverService.isAuthorizedForPatient(caregiverId, patientId, true);
    if (!allowed) {
      throw new Error('You do not have permission to reject this request.');
    }

    const updates = {
      status: 'rejected' as const,
      reviewed_by: caregiverId,
      review_notes: reviewNotes,
      reviewed_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase.from('medicine_requests').update(updates).eq('id', requestId);
      if (error) throw new Error(error.message);
    }

    writeLocal(readLocal().map((r) => (r.id === requestId ? { ...r, ...updates } : r)));

    await appNotificationService.create({
      recipient_id: patientId,
      patient_id: patientId,
      actor_id: caregiverId,
      type: 'system',
      severity: 'info',
      title: 'Medicine Request Reviewed',
      message: `Your caregiver declined the request for ${existing?.medicine_name || 'the medicine'}${
        reviewNotes ? `: ${reviewNotes}` : '.'
      }`,
    });

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
  },
};

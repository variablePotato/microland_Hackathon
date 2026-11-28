import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { offlineService } from '@/services/offline';
<<<<<<< HEAD
import { caregiverService } from '@/features/caregiver/caregiverService';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import { getLocalDateString } from '@/utils/id';
import type { Medication, MedicationSchedule, RefillForecast, RefillHistoryEntry } from '@/types';

const REFILL_HISTORY_KEY = 'medicare_refill_history_v2';

function readRefillLocal(): RefillHistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(REFILL_HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeRefillLocal(items: RefillHistoryEntry[]) {
  localStorage.setItem(REFILL_HISTORY_KEY, JSON.stringify(items));
}

export const medicationService = {
  async getAll(patientId: string, actorId?: string): Promise<Medication[]> {
    if (actorId && actorId !== patientId) {
      const allowed = await caregiverService.isAuthorizedForPatient(actorId, patientId, false);
      if (!allowed) {
        throw new Error('Unauthorized: you are not connected to this patient.');
      }
    }

=======
import type { Medication } from '@/types';

export const medicationService = {
  async getAll(userId: string): Promise<Medication[]> {
>>>>>>> origin/production
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('medications')
          .select('*')
<<<<<<< HEAD
          .eq('user_id', patientId)
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (data) {
          const otherMeds = (await offlineService.getCachedMedications()).filter(
            (m) => m.user_id !== patientId
          );
          await offlineService.cacheMedications([...(data as Medication[]), ...otherMeds]);
          return data as Medication[];
        }
      } catch (err) {
        console.warn('Supabase medications fetch fallback to cache:', err);
      }
    }

    const cached = await offlineService.getCachedMedications();
    return cached.filter((m) => m.user_id === patientId && m.is_active);
  },

  async create(
    patientId: string,
    medication: Partial<Medication>,
    actorId?: string
  ): Promise<Medication> {
    if (actorId && actorId !== patientId) {
      const allowed = await caregiverService.isAuthorizedForPatient(actorId, patientId, true);
      if (!allowed) {
        throw new Error('Unauthorized: only primary or secondary caregivers can add medicines.');
      }
    }

    const newMed: Medication = {
      id: crypto.randomUUID(),
      user_id: patientId,
      medicine_name: (medication.medicine_name || '').trim() || 'Medicine',
      generic_name: medication.generic_name?.trim() || undefined,
      prescribed_dosage: (medication.prescribed_dosage || '').trim() || '1 dose',
      form: medication.form || 'tablet',
      quantity_remaining: Math.max(0, Number(medication.quantity_remaining ?? 30)),
      refill_threshold: Math.max(0, Number(medication.refill_threshold ?? 5)),
      daily_dosage_units: Math.max(0.25, Number(medication.daily_dosage_units ?? 1)),
      instructions: medication.instructions?.trim() || undefined,
      prescribed_by: medication.prescribed_by?.trim() || undefined,
      color: medication.color,
      image_url: medication.image_url,
=======
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (data && data.length > 0) {
          await offlineService.cacheMedications(data);
          return data;
        }
      } catch {
        // Offline fallback
      }
    }
    const cached = await offlineService.getCachedMedications();
    if (cached.length > 0) return cached;

    // Seed initial medications for elderly patient if empty
    const defaultMeds: Medication[] = [
      {
        id: 'med-1',
        user_id: userId,
        medicine_name: 'Metformin',
        generic_name: 'Metformin Hydrochloride',
        prescribed_dosage: '500mg',
        form: 'tablet',
        quantity_remaining: 28,
        refill_threshold: 6,
        instructions: 'Take with or right after breakfast',
        prescribed_by: 'Dr. Anita Mehta (Endocrinologist)',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'med-2',
        user_id: userId,
        medicine_name: 'Amlodipine',
        generic_name: 'Amlodipine Besylate',
        prescribed_dosage: '5mg',
        form: 'tablet',
        quantity_remaining: 14,
        refill_threshold: 5,
        instructions: 'Take once daily in the morning',
        prescribed_by: 'Dr. R. K. Sharma (Cardiologist)',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'med-3',
        user_id: userId,
        medicine_name: 'Atorvastatin',
        generic_name: 'Lipitor',
        prescribed_dosage: '20mg',
        form: 'tablet',
        quantity_remaining: 4,
        refill_threshold: 5,
        instructions: 'Take at night before bed',
        prescribed_by: 'Dr. R. K. Sharma (Cardiologist)',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    ];
    await offlineService.cacheMedications(defaultMeds);
    return defaultMeds;
  },

  async create(userId: string, medication: Partial<Medication>): Promise<Medication> {
    const newMed: Medication = {
      id: crypto.randomUUID(),
      user_id: userId,
      medicine_name: medication.medicine_name || 'Medicine',
      generic_name: medication.generic_name,
      prescribed_dosage: medication.prescribed_dosage || '1 dose',
      form: medication.form || 'tablet',
      quantity_remaining: medication.quantity_remaining ?? 30,
      refill_threshold: medication.refill_threshold ?? 5,
      instructions: medication.instructions,
      prescribed_by: medication.prescribed_by,
>>>>>>> origin/production
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

<<<<<<< HEAD
    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('medications').insert(newMed);
        if (error) throw error;
      } catch (err) {
        await offlineService.addToSyncQueue({
          table_name: 'medications',
          operation: 'insert',
          record_id: newMed.id,
          data: newMed as unknown as Record<string, unknown>,
          created_at: new Date().toISOString(),
        });
      }
=======
    try {
      await supabase.from('medications').insert(newMed);
    } catch {
      await offlineService.addToSyncQueue({
        table_name: 'medications',
        operation: 'insert',
        record_id: newMed.id,
        data: newMed as any,
        created_at: new Date().toISOString(),
      });
>>>>>>> origin/production
    }

    const current = await offlineService.getCachedMedications();
    await offlineService.cacheMedications([newMed, ...current]);
<<<<<<< HEAD
    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return newMed;
  },

  async update(
    id: string,
    updates: Partial<Medication>,
    actorId?: string
  ): Promise<Medication> {
    const current = await offlineService.getCachedMedications();
    const target = current.find((m) => m.id === id);

    if (target && actorId && actorId !== target.user_id) {
      const allowed = await caregiverService.isAuthorizedForPatient(actorId, target.user_id, true);
      if (!allowed) {
        throw new Error('Unauthorized: read-only caregivers cannot modify medicines.');
      }
    }

    const cleanUpdates = { ...updates, updated_at: new Date().toISOString() };
    const updatedList = current.map((m) => (m.id === id ? { ...m, ...cleanUpdates } : m));
    await offlineService.cacheMedications(updatedList);

    if (isSupabaseConfigured) {
      try {
        const { error } = await supabase.from('medications').update(cleanUpdates).eq('id', id);
        if (error) throw error;
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medications',
          operation: 'update',
          record_id: id,
          data: cleanUpdates as Record<string, unknown>,
          created_at: new Date().toISOString(),
        });
      }
    }

    const updatedMed = updatedList.find((m) => m.id === id) || ({ id, ...cleanUpdates } as Medication);
    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
    return updatedMed;
  },

  async remove(id: string, actorId?: string): Promise<void> {
    const current = await offlineService.getCachedMedications();
    const target = current.find((m) => m.id === id);

    if (target && actorId && actorId !== target.user_id) {
      const allowed = await caregiverService.isAuthorizedForPatient(actorId, target.user_id, true);
      if (!allowed) {
        throw new Error('Unauthorized: you cannot remove this patient medicine.');
      }
    }

    const filtered = current.filter((m) => m.id !== id);
    await offlineService.cacheMedications(filtered);

    if (isSupabaseConfigured) {
      try {
        await supabase.from('medications').update({ is_active: false }).eq('id', id);
      } catch {
        await offlineService.addToSyncQueue({
          table_name: 'medications',
          operation: 'update',
          record_id: id,
          data: { is_active: false },
          created_at: new Date().toISOString(),
        });
      }
    }

    window.dispatchEvent(new CustomEvent('medicare:data-updated'));
  },

  async getLowStock(patientId: string, actorId?: string): Promise<Medication[]> {
    const meds = await this.getAll(patientId, actorId);
    return meds.filter((m) => m.quantity_remaining <= m.refill_threshold);
  },

  /**
   * Stock Calculation: Remaining Stock = Previous Stock + Added Stock - Consumed Quantity
   * Records an immutable refill_history entry and notifies the patient.
   */
  async recordRefill(input: {
    medication: Medication;
    addedStock: number;
    recordedBy: string;
    notes?: string;
  }): Promise<{ medication: Medication; historyEntry: RefillHistoryEntry }> {
    const added = Math.max(1, Math.round(input.addedStock));
    const allowed = await caregiverService.isAuthorizedForPatient(
      input.recordedBy,
      input.medication.user_id,
      true
    );
    if (!allowed) {
      throw new Error('Unauthorized: only authorized caregivers can record refills.');
    }

    const previousStock = input.medication.quantity_remaining;
    const newStock = previousStock + added;

    const updatedMed = await this.update(
      input.medication.id,
      { quantity_remaining: newStock },
      input.recordedBy
    );

    const historyEntry: RefillHistoryEntry = {
      id: crypto.randomUUID(),
      medication_id: input.medication.id,
      patient_id: input.medication.user_id,
      recorded_by: input.recordedBy,
      previous_stock: previousStock,
      added_stock: added,
      new_stock: newStock,
      notes: input.notes?.trim() || undefined,
      created_at: new Date().toISOString(),
      medication: updatedMed,
    };

    if (isSupabaseConfigured) {
      try {
        await supabase.from('refill_history').insert({
          id: historyEntry.id,
          medication_id: historyEntry.medication_id,
          patient_id: historyEntry.patient_id,
          recorded_by: historyEntry.recorded_by,
          previous_stock: historyEntry.previous_stock,
          added_stock: historyEntry.added_stock,
          new_stock: historyEntry.new_stock,
          notes: historyEntry.notes,
        });
      } catch (err) {
        console.warn('Refill history remote insert failed:', err);
      }
    }

    writeRefillLocal([historyEntry, ...readRefillLocal()]);

    await appNotificationService.create({
      recipient_id: input.medication.user_id,
      patient_id: input.medication.user_id,
      actor_id: input.recordedBy,
      type: 'system',
      severity: 'info',
      title: 'Medicine Refilled',
      message: `${input.medication.medicine_name} was refilled (+${added} units).`,
    });

    return { medication: updatedMed, historyEntry };
  },

  async getRefillHistory(patientId: string): Promise<RefillHistoryEntry[]> {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('refill_history')
          .select('*, medication:medications(*)')
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(50);
        if (!error && data) {
          return data as RefillHistoryEntry[];
        }
      } catch {}
    }

    return readRefillLocal()
      .filter((r) => r.patient_id === patientId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  calculateRefillForecasts(
    medications: Medication[],
    schedules: MedicationSchedule[]
  ): RefillForecast[] {
    return medications.map((med) => {
      const medSchedules = schedules.filter((s) => s.medication_id === med.id && s.is_active);
      // Estimate daily consumption from active schedules (or daily_dosage_units fallback)
      let dailyConsumption = 0;
      for (const s of medSchedules) {
        if (s.frequency === 'daily') dailyConsumption += 1;
        else if (s.frequency === 'weekly') dailyConsumption += 1 / 7;
        else if (s.frequency === 'monthly') dailyConsumption += 1 / 30;
      }
      if (dailyConsumption === 0) {
        dailyConsumption = med.daily_dosage_units || 1;
      }

      const daysRemaining =
        dailyConsumption > 0 ? Math.floor(med.quantity_remaining / dailyConsumption) : null;

      let expectedRefillDate: string | null = null;
      if (daysRemaining !== null) {
        const refillDate = new Date();
        // Suggest refilling when reaching threshold or running out
        const daysUntilThreshold = Math.max(
          0,
          Math.floor((med.quantity_remaining - med.refill_threshold) / dailyConsumption)
        );
        refillDate.setDate(refillDate.getDate() + daysUntilThreshold);
        expectedRefillDate = getLocalDateString(refillDate);
      }

      return {
        medication: med,
        dailyConsumption: Number(dailyConsumption.toFixed(2)),
        daysRemaining,
        expectedRefillDate,
        isLowStock: med.quantity_remaining <= med.refill_threshold,
      };
    });
=======
    return newMed;
  },

  async update(id: string, updates: Partial<Medication>): Promise<Medication> {
    const current = await offlineService.getCachedMedications();
    const updated = current.map(m => m.id === id ? { ...m, ...updates, updated_at: new Date().toISOString() } : m);
    await offlineService.cacheMedications(updated);

    try {
      await supabase.from('medications').update(updates).eq('id', id);
    } catch {
      await offlineService.addToSyncQueue({
        table_name: 'medications',
        operation: 'update',
        record_id: id,
        data: updates,
        created_at: new Date().toISOString(),
      });
    }

    return updated.find(m => m.id === id)!;
  },

  async remove(id: string): Promise<void> {
    const current = await offlineService.getCachedMedications();
    const filtered = current.filter(m => m.id !== id);
    await offlineService.cacheMedications(filtered);

    try {
      await supabase.from('medications').update({ is_active: false }).eq('id', id);
    } catch {
      await offlineService.addToSyncQueue({
        table_name: 'medications',
        operation: 'update',
        record_id: id,
        data: { is_active: false },
        created_at: new Date().toISOString(),
      });
    }
  },

  async getLowStock(userId: string): Promise<Medication[]> {
    const meds = await this.getAll(userId);
    return meds.filter(m => m.quantity_remaining <= m.refill_threshold);
>>>>>>> origin/production
  },
};

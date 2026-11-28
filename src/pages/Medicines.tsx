<<<<<<< HEAD
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from '@/features/medication/medicationService';
import { medicineRequestService } from '@/features/requests/medicineRequestService';
import { caregiverService } from '@/features/caregiver/caregiverService';
import MedicineCard from '@/components/MedicineCard';
import MedicineForm from '@/components/MedicineForm';
import type { Medication, MedicationSchedule, MedicineRequest } from '@/types';
import { Plus, Search, Check, X, ClipboardPlus } from 'lucide-react';

export default function Medicines() {
  const { user, selectedPatientId } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [requests, setRequests] = useState<MedicineRequest[]>([]);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [reviewingReq, setReviewingReq] = useState<MedicineRequest | null>(null);
  const [canWrite, setCanWrite] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Approval form fields
  const [apprDosage, setApprDosage] = useState('');
  const [apprTime, setApprTime] = useState('09:00');
  const [apprMeal, setApprMeal] = useState<MedicationSchedule['meal_relation']>('after_meal');
  const [apprStock, setApprStock] = useState(30);
  const [apprThreshold, setApprThreshold] = useState(5);

  const loadData = useCallback(async () => {
    if (!user) return;
    setErrorMsg('');
    const reqs = await medicineRequestService.listForCaregiver(user.id);
    setRequests(reqs.filter((r) => r.status === 'pending'));

    if (!selectedPatientId) {
      setMedications([]);
      return;
    }

    const [meds, writeAllowed] = await Promise.all([
      medicationService.getAll(selectedPatientId, user.id),
      caregiverService.isAuthorizedForPatient(user.id, selectedPatientId, true),
    ]);
    setMedications(meds);
    setCanWrite(writeAllowed);
  }, [user, selectedPatientId]);

  useEffect(() => {
    loadData();
    const onUpdated = () => loadData();
    window.addEventListener('medicare:data-updated', onUpdated);
    return () => window.removeEventListener('medicare:data-updated', onUpdated);
  }, [loadData]);

  const handleCreateOrUpdate = async (data: Partial<Medication>) => {
    if (!user || !selectedPatientId) return;
    setErrorMsg('');
    try {
      if (editingMed) {
        await medicationService.update(editingMed.id, data, user.id);
      } else {
        await medicationService.create(selectedPatientId, data, user.id);
      }
      setFormOpen(false);
      setEditingMed(null);
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Action not permitted.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    if (confirm('Remove this medication from the patient list?')) {
      try {
        await medicationService.remove(id, user.id);
        loadData();
      } catch (err: any) {
        setErrorMsg(err.message || 'Cannot remove medication.');
      }
    }
  };

  const openApproveModal = (req: MedicineRequest) => {
    setReviewingReq(req);
    setApprDosage(req.dosage || '1 tablet');
    setApprTime('09:00');
    setApprMeal('after_meal');
    setApprStock(30);
    setApprThreshold(5);
  };

  const handleApproveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewingReq) return;
    await medicineRequestService.approveRequest({
      requestId: reviewingReq.id,
      caregiverId: user.id,
      medicationData: {
        medicine_name: reviewingReq.medicine_name,
        prescribed_dosage: apprDosage,
        form: reviewingReq.form,
        quantity_remaining: apprStock,
        refill_threshold: apprThreshold,
        instructions: reviewingReq.notes || reviewingReq.timing_preference,
      },
      scheduleData: {
        scheduled_time: apprTime,
        meal_relation: apprMeal,
        frequency: 'daily',
      },
    });
    setReviewingReq(null);
    loadData();
  };

  const handleRejectRequest = async (reqId: string) => {
    if (!user) return;
    await medicineRequestService.rejectRequest(reqId, user.id, 'Declined by caregiver');
    loadData();
  };

  const filtered = medications.filter(
    (m) =>
      m.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
      m.generic_name?.toLowerCase().includes(search.toLowerCase())
=======
import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from '@/features/medication/medicationService';
import MedicineCard from '@/components/MedicineCard';
import MedicineForm from '@/components/MedicineForm';
import type { Medication } from '@/types';
import { Plus, Search } from 'lucide-react';

export default function Medicines() {
  const { user } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

  const loadMeds = async () => {
    if (!user) return;
    const data = await medicationService.getAll(user.id);
    setMedications(data);
  };

  useEffect(() => {
    loadMeds();
  }, [user]);

  const handleCreateOrUpdate = async (data: Partial<Medication>) => {
    if (!user) return;
    if (editingMed) {
      await medicationService.update(editingMed.id, data);
    } else {
      await medicationService.create(user.id, data);
    }
    setFormOpen(false);
    setEditingMed(null);
    loadMeds();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to remove this medication?')) {
      await medicationService.remove(id);
      loadMeds();
    }
  };

  const filtered = medications.filter(m =>
    m.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
    m.generic_name?.toLowerCase().includes(search.toLowerCase())
>>>>>>> origin/production
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
<<<<<<< HEAD
          <h1 className="page-title">Caregiver Medicine Management</h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            Manage prescriptions, dosages, stock levels, and review patient medicine addition requests.
          </p>
        </div>

        {canWrite && selectedPatientId && (
          <button
            onClick={() => {
              setEditingMed(null);
              setFormOpen(true);
            }}
            className="btn-primary flex items-center gap-2 self-start"
          >
            <Plus size={20} />
            Add Medicine
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold">
          {errorMsg}
        </div>
      )}

      {!canWrite && selectedPatientId && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-900 dark:text-amber-100 text-sm font-bold">
          You have Read-Only access for this patient. Only Primary or Secondary caregivers can edit medicines.
        </div>
      )}

      {/* Pending Medicine Requests Queue */}
      {requests.length > 0 && (
        <div className="card border-2 border-amber-400 space-y-3">
          <h2 className="section-title flex items-center gap-2 text-amber-900 dark:text-amber-200">
            <ClipboardPlus size={20} /> Pending Medicine Requests ({requests.length})
          </h2>
          <div className="space-y-2.5">
            {requests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl bg-amber-50/60 dark:bg-stone-800 border border-amber-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-extrabold text-slate-900 dark:text-white text-lg">
                    {req.medicine_name} {req.dosage ? `(${req.dosage})` : ''}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-stone-300">
                    Patient: {req.patient?.full_name || 'Patient'} · Requested via {req.requested_via}
                    {req.timing_preference ? ` · Timing: ${req.timing_preference}` : ''}
                    {req.notes ? ` · Note: ${req.notes}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openApproveModal(req)}
                    className="btn-success py-2 px-4 min-h-[42px] text-sm flex items-center gap-1.5"
                  >
                    <Check size={16} /> Review & Approve
                  </button>
                  <button
                    onClick={() => handleRejectRequest(req.id)}
                    className="btn-danger py-2 px-4 min-h-[42px] text-sm flex items-center gap-1.5"
                  >
                    <X size={16} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3.5 text-slate-400" size={20} />
        <input
          type="text"
          className="input-field pl-11"
          placeholder="Search medicines by name or generic composition..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {!selectedPatientId ? (
        <div className="card text-center py-12 text-slate-500">
          Select a connected patient to view and manage their medicines.
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">
          No medicines found for this patient.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((med) => (
            <MedicineCard
              key={med.id}
              medication={med}
              onEdit={(m) => {
                if (!canWrite) return;
                setEditingMed(m);
                setFormOpen(true);
              }}
              onDelete={handleDelete}
            />
          ))}
=======
          <h1 className="page-title">Medicine Cabinet</h1>
          <p className="text-sm text-gray-500 mt-1">Manage prescribed medications, dosage details, and inventory.</p>
        </div>
        <button
          onClick={() => { setEditingMed(null); setFormOpen(true); }}
          className="btn-primary flex items-center gap-2 self-start"
        >
          <Plus size={18} />
          Add Medicine
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3.5 text-gray-400" size={18} />
        <input
          type="text"
          className="input-field pl-11"
          placeholder="Search by medicine name or generic composition..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Grid of Medicines */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(med => (
          <MedicineCard
            key={med.id}
            medication={med}
            onEdit={m => { setEditingMed(m); setFormOpen(true); }}
            onDelete={handleDelete}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="card text-center py-12 text-gray-500">
          No medicines found matching "{search}".
>>>>>>> origin/production
        </div>
      )}

      {formOpen && (
        <MedicineForm
          medication={editingMed}
          onSubmit={handleCreateOrUpdate}
<<<<<<< HEAD
          onClose={() => {
            setFormOpen(false);
            setEditingMed(null);
          }}
        />
      )}

      {/* Approve Medicine Request Modal */}
      {reviewingReq && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-700 p-6 space-y-4">
            <h2 className="text-xl font-extrabold">Approve: {reviewingReq.medicine_name}</h2>
            <form onSubmit={handleApproveRequest} className="space-y-3">
              <div>
                <label className="block text-sm font-bold mb-1">Prescribed Dosage *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={apprDosage}
                  onChange={(e) => setApprDosage(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">Schedule Time *</label>
                  <input
                    type="time"
                    required
                    className="input-field"
                    value={apprTime}
                    onChange={(e) => setApprTime(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">Meal Rule</label>
                  <select
                    className="input-field"
                    value={apprMeal}
                    onChange={(e) => setApprMeal(e.target.value as any)}
                  >
                    <option value="before_meal">Before Food</option>
                    <option value="after_meal">After Food</option>
                    <option value="with_meal">With Meal</option>
                    <option value="any">Any</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">Initial Stock</label>
                  <input
                    type="number"
                    min={0}
                    className="input-field"
                    value={apprStock}
                    onChange={(e) => setApprStock(parseInt(e.target.value, 10) || 0)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">Refill Threshold</label>
                  <input
                    type="number"
                    min={0}
                    className="input-field"
                    value={apprThreshold}
                    onChange={(e) => setApprThreshold(parseInt(e.target.value, 10) || 5)}
                  />
                </div>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewingReq(null)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-success flex-1">
                  Approve & Activate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
=======
          onClose={() => { setFormOpen(false); setEditingMed(null); }}
        />
      )}
>>>>>>> origin/production
    </div>
  );
}

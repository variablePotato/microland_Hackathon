import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { medicationService } from '@/features/medication/medicationService';
import { scheduleService } from '@/features/scheduling/scheduleService';
import MedicineCard from '@/components/MedicineCard';
import MedicineForm, { type MedicineFormSubmitData } from '@/components/MedicineForm';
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

  const handleCreateOrUpdate = async (data: MedicineFormSubmitData) => {
    if (!user) return;
    const { scheduled_time, meal_relation, ...medData } = data;
    if (editingMed) {
      await medicationService.update(editingMed.id, medData);
    } else {
      const created = await medicationService.create(user.id, medData);
      await scheduleService.createSchedule({
        medication_id: created.id,
        scheduled_time: scheduled_time || '09:00',
        meal_relation: meal_relation || 'after_meal',
        frequency: 'daily',
      });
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
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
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
        </div>
      )}

      {formOpen && (
        <MedicineForm
          medication={editingMed}
          onSubmit={handleCreateOrUpdate}
          onClose={() => { setFormOpen(false); setEditingMed(null); }}
        />
      )}
    </div>
  );
}

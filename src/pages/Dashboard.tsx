import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { scheduleService } from '@/features/scheduling/scheduleService';
import { medicationService } from '@/features/medication/medicationService';
import { adherenceService } from '@/features/adherence/adherenceService';
import StatsCard from '@/components/StatsCard';
import DoseCard from '@/components/DoseCard';
import AdherenceChart from '@/components/AdherenceChart';
import type { DoseLog, Medication, AdherenceData } from '@/types';
import { Pill, CheckCircle2, Clock, AlertTriangle, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { user, profile } = useAuth();
  const [todayDoses, setTodayDoses] = useState<DoseLog[]>([]);
  const [lowStock, setLowStock] = useState<Medication[]>([]);
  const [adherenceData, setAdherenceData] = useState<AdherenceData[]>([]);
  const [adherenceRate, setAdherenceRate] = useState(91);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    if (!user) return;
    try {
      const [doses, low, adhChart, rate] = await Promise.all([
        scheduleService.getTodayDoses(user.id),
        medicationService.getLowStock(user.id),
        adherenceService.getWeeklyAdherence(user.id),
        adherenceService.getOverallAdherence(user.id),
      ]);
      setTodayDoses(doses);
      setLowStock(low);
      setAdherenceData(adhChart);
      setAdherenceRate(rate);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const unsubscribe = scheduleService.subscribeToDoseLogs(() => {
      loadData();
    });
    return unsubscribe;
  }, [user]);

  const handleMarkTaken = async (id: string) => {
    setTodayDoses(prev =>
      prev.map(d => d.id === id ? { ...d, status: 'taken', marked_at: new Date().toISOString() } : d)
    );
    await scheduleService.markDose(id, 'taken');
    loadData();
  };

  const handleMarkSkipped = async (id: string) => {
    setTodayDoses(prev =>
      prev.map(d => d.id === id ? { ...d, status: 'skipped', marked_at: new Date().toISOString() } : d)
    );
    await scheduleService.markDose(id, 'skipped');
    loadData();
  };

  const takenCount = todayDoses.filter(d => d.status === 'taken').length;
  const pendingCount = todayDoses.filter(d => d.status === 'pending').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-medicare border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="page-title">Good Day, {profile?.full_name || 'Mr. Sharma'} 👋</h1>
          <p className="text-sm text-gray-500 mt-1">Here is your medication plan and adherence tracking for today.</p>
        </div>
        <Link
          to="/ai-assistant"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-medium text-sm shadow-md hover:shadow-lg transition-all"
        >
          <Sparkles size={18} />
          Ask AI Assistant (Schedule & Safety)
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatsCard
          title="Today's Doses"
          value={todayDoses.length}
          subtitle={`${takenCount} taken, ${pendingCount} pending`}
          icon={Clock}
          color="blue"
        />
        <StatsCard
          title="Taken Today"
          value={takenCount}
          subtitle={pendingCount === 0 ? 'All doses complete! 🎉' : `${pendingCount} remaining`}
          icon={CheckCircle2}
          color="green"
        />
        <StatsCard
          title="Weekly Adherence"
          value={`${adherenceRate}%`}
          subtitle="Above 85% target"
          icon={Pill}
          color="purple"
        />
        <StatsCard
          title="Refill Alerts"
          value={lowStock.length}
          subtitle={lowStock.length > 0 ? 'Medicines running low' : 'All stocks sufficient'}
          icon={AlertTriangle}
          color={lowStock.length > 0 ? 'red' : 'yellow'}
        />
      </div>

      {/* Low stock warning banner if any */}
      {lowStock.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="text-amber-600" size={24} />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Low Medicine Stock Alert
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {lowStock.map(m => `${m.medicine_name} (${m.quantity_remaining} left)`).join(', ')}
              </p>
            </div>
          </div>
          <Link to="/refills" className="text-xs font-semibold text-amber-800 dark:text-amber-200 underline">
            Manage Refills →
          </Link>
        </div>
      )}

      {/* Main Grid: Today's Schedule & Adherence Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Today's Dose Schedule</h2>
            <Link to="/schedule" className="text-sm font-medium text-medicare hover:underline">
              View details →
            </Link>
          </div>

          <div className="space-y-3">
            {todayDoses.length === 0 ? (
              <div className="card text-center py-10 text-gray-500">
                No doses scheduled for today. Add medicines to generate schedules.
              </div>
            ) : (
              todayDoses.map(dose => (
                dose.schedule && dose.schedule.medication ? (
                  <DoseCard
                    key={dose.id}
                    dose={dose}
                    schedule={dose.schedule}
                    medication={dose.schedule.medication}
                    onMarkTaken={handleMarkTaken}
                    onMarkSkipped={handleMarkSkipped}
                  />
                ) : null
              ))
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="section-title">Adherence Overview</h2>
          <AdherenceChart data={adherenceData} />
        </div>
      </div>
    </div>
  );
}

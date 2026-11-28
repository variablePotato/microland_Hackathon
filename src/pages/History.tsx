import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { adherenceService } from '@/features/adherence/adherenceService';
import AdherenceChart from '@/components/AdherenceChart';
import type { AdherenceData } from '@/types';
import { Calendar, CheckCircle2, Award } from 'lucide-react';

export default function History() {
  const { user } = useAuth();
  const [weeklyData, setWeeklyData] = useState<AdherenceData[]>([]);

  useEffect(() => {
    if (!user) return;
    adherenceService.getWeeklyAdherence(user.id).then(setWeeklyData);
  }, [user]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Adherence History & Logs</h1>
        <p className="text-sm text-gray-500 mt-1">Review past compliance records and share logs with your physician.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card flex items-center gap-4">
          <div className="p-3 bg-green-50 dark:bg-green-900/30 text-green-600 rounded-xl">
            <Award size={24} />
          </div>
          <div>
            <p className="text-sm text-gray-500">Streak Record</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">14 Days Clean</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="p-3 bg-blue-50 dark:bg-blue-900/30 text-blue-600 rounded-xl">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <p className="text-sm text-gray-500">Total Doses Taken</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">88 Doses</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="p-3 bg-purple-50 dark:bg-purple-900/30 text-purple-600 rounded-xl">
            <Calendar size={24} />
          </div>
          <div>
            <p className="text-sm text-gray-500">Monthly Compliance</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">93.4%</p>
          </div>
        </div>
      </div>

      <AdherenceChart data={weeklyData} title="7-Day Medication Intake Distribution" />
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { appNotificationService } from '@/features/notifications/appNotificationService';
import type { AppNotification } from '@/types';
import { Bell, CheckCircle2, AlertTriangle, CheckCheck } from 'lucide-react';

export default function CaregiverAlerts() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<AppNotification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'critical'>('all');
  const [loading, setLoading] = useState(true);

  const loadAlerts = useCallback(async () => {
    if (!user) return;
    try {
      const list = await appNotificationService.listForUser(user.id);
      setAlerts(list);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAlerts();
    const onUpdated = () => loadAlerts();
    window.addEventListener('medicare:notifications-updated', onUpdated);
    return () => window.removeEventListener('medicare:notifications-updated', onUpdated);
  }, [loadAlerts]);

  const handleAcknowledge = async (id: string) => {
    if (!user) return;
    await appNotificationService.acknowledgeAlert(id, user.id);
    loadAlerts();
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await appNotificationService.markAllRead(user.id);
    loadAlerts();
  };

  const filtered = alerts.filter((a) => {
    if (filter === 'unread') return !a.is_read;
    if (filter === 'critical') return a.severity === 'critical';
    return true;
  });

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Bell className="text-teal-700" /> Caregiver Alerts & Activity
          </h1>
          <p className="text-base text-slate-600 dark:text-stone-400 mt-1">
            Skipped medicine alerts, missed doses, unconfirmed reminders, low stock, and requests.
          </p>
        </div>

        <button onClick={handleMarkAllRead} className="btn-secondary text-sm flex items-center gap-2 self-start">
          <CheckCheck size={18} /> Mark All Read
        </button>
      </div>

      <div className="flex gap-2">
        {(['all', 'unread', 'critical'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-bold capitalize border ${
              filter === f
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white dark:bg-stone-900 border-slate-200 dark:border-stone-700 text-slate-700 dark:text-stone-200'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card text-center py-12 text-slate-500">Loading alerts...</div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12 text-slate-500">No notifications in this view.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((alert) => {
            const isCrit = alert.severity === 'critical';
            return (
              <div
                key={alert.id}
                className={`card border-l-4 ${
                  isCrit
                    ? 'border-l-rose-700'
                    : alert.severity === 'warning'
                    ? 'border-l-amber-600'
                    : 'border-l-teal-700'
                } flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isCrit && <AlertTriangle size={18} className="text-rose-700" />}
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                      {alert.title}
                    </h3>
                    {!alert.is_read && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-stone-200">{alert.message}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(alert.created_at).toLocaleString()}
                    {alert.acknowledged_at
                      ? ` · Acknowledged at ${new Date(alert.acknowledged_at).toLocaleTimeString()}`
                      : ''}
                  </p>
                </div>

                {!alert.acknowledged_at ? (
                  <button
                    onClick={() => handleAcknowledge(alert.id)}
                    className="btn-secondary py-2 px-4 min-h-[42px] text-sm shrink-0 flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={16} className="text-emerald-700" />
                    Acknowledge
                  </button>
                ) : (
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    Acknowledged
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, User, Users, ArrowRight } from 'lucide-react';

export default function PortalLanding() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f8faf9] dark:bg-stone-950">
      <div className="max-w-3xl w-full space-y-8">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-teal-700 text-white flex items-center justify-center">
            <HeartPulse size={34} />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
            MediCare Companion
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-stone-300">
            Choose a portal below. You can open Patient and Caregiver portals simultaneously in separate tabs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            to="/patient"
            className="card-hover p-7 space-y-4 border-2 border-slate-200 dark:border-stone-800 hover:border-teal-700 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <User size={30} />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Patient Portal
              </h2>
              <p className="text-base text-slate-600 dark:text-stone-300">
                Simple daily medicine reminders, large buttons, and Hindi/English/Hinglish voice assistant.
              </p>
              <p className="text-xs font-mono font-bold text-teal-700 dark:text-teal-400">
                Endpoint: /patient
              </p>
            </div>
            <div className="inline-flex items-center gap-2 font-extrabold text-teal-700 dark:text-teal-300 pt-2">
              Open Patient Portal <ArrowRight size={18} />
            </div>
          </Link>

          <Link
            to="/caregiver"
            className="card-hover p-7 space-y-4 border-2 border-slate-200 dark:border-stone-800 hover:border-teal-700 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Users size={30} />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Caregiver Dashboard
              </h2>
              <p className="text-base text-slate-600 dark:text-stone-300">
                Manage multiple patients, prescriptions, refill forecasts, adherence graphs, and alerts.
              </p>
              <p className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                Endpoint: /caregiver
              </p>
            </div>
            <div className="inline-flex items-center gap-2 font-extrabold text-emerald-700 dark:text-emerald-300 pt-2">
              Open Caregiver Dashboard <ArrowRight size={18} />
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}

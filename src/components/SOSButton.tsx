import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { notificationService } from '@/services/notifications';
import { AlertOctagon, Phone, Send, CheckCircle2, X } from 'lucide-react';

export default function SOSButton() {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sentInfo, setSentInfo] = useState<{ recipients: string[]; sent_at: string } | null>(null);

  const contact = caregiverService.getEmergencyContact();

  const handleSendSOS = async () => {
    if (!user) return;
    setSending(true);
    try {
      const res = await caregiverService.sendSOSAlert(
        user.id,
        profile?.full_name || 'Patient',
        note
      );
      await notificationService.triggerInstantPing(
        '🚨 Emergency SOS Sent',
        `Alert forwarded to ${res.recipients.join(', ')}`
      );
      setSentInfo({ recipients: res.recipients, sent_at: res.sent_at });
      setNote('');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSentInfo(null);
          setOpen(true);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-red-600/30 active:scale-95 transition-all"
        title="Emergency SOS — Alert Caregiver"
      >
        <AlertOctagon size={16} />
        <span>SOS</span>
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md border-2 border-red-500 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600">
                <AlertOctagon size={26} />
                <h2 className="text-xl font-bold">Emergency SOS</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X size={20} />
              </button>
            </div>

            {sentInfo ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 space-y-2">
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-300 font-semibold">
                    <CheckCircle2 size={20} />
                    SOS Alert Forwarded!
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    Notified: {sentInfo.recipients.join(', ')}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Sent at {new Date(sentInfo.sent_at).toLocaleTimeString()}
                  </p>
                </div>

                <a
                  href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold flex items-center justify-center gap-2"
                >
                  <Phone size={18} />
                  Call {contact.name} ({contact.phone})
                </a>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  This will immediately forward an emergency alert to your linked caregiver and emergency contact (<strong>{contact.name}</strong>).
                </p>

                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Optional message (e.g., "Feeling dizzy", "Need help")
                  </label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Describe what's wrong (optional)..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleSendSOS}
                    className="w-full py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-base flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Send size={18} />
                    {sending ? 'Sending SOS...' : 'Send Emergency SOS Now'}
                  </button>

                  <a
                    href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                    className="btn-secondary w-full py-2.5 flex items-center justify-center gap-2 text-sm"
                  >
                    <Phone size={16} />
                    Call {contact.phone}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

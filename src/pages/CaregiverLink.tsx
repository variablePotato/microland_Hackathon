import React, { useState } from 'react';
import { useCaregiverLinks } from '@/features/caregiver/useCaregiverLinks';
import { caregiverService } from '@/features/caregiver/caregiverService';
import { useAuth } from '@/contexts/AuthContext';
import { Users, ShieldCheck, KeyRound, Trash2, CheckCircle2, Phone, AlertOctagon } from 'lucide-react';

export default function CaregiverLink() {
  const { profile } = useAuth();
  const { links, loading, generateInvite, acceptInvite, removeLink } = useCaregiverLinks();
  const [inviteCode, setInviteCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const savedContact = caregiverService.getEmergencyContact();
  const [emergencyName, setEmergencyName] = useState(savedContact.name);
  const [emergencyPhone, setEmergencyPhone] = useState(savedContact.phone);
  const sosHistory = caregiverService.getSOSHistory();

  const handleSaveEmergencyContact = (e: React.FormEvent) => {
    e.preventDefault();
    caregiverService.saveEmergencyContact({ name: emergencyName, phone: emergencyPhone });
    setStatusMsg('Emergency contact saved for SOS alerts.');
  };

  const handleGenerate = async () => {
    const code = await generateInvite();
    setInviteCode(code);
    setStatusMsg('Share this invite code with your caregiver.');
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    try {
      await acceptInvite(joinCode.trim().toUpperCase());
      setJoinCode('');
      setStatusMsg('Caregiver link approved!');
    } catch (err: any) {
      setStatusMsg(err.message || 'Could not accept invite code.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="page-title flex items-center gap-2">
          <Users className="text-medicare" /> Caregiver Access & Alerts
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Patients can generate an invite code; caregivers can enter a code to monitor missed-dose alerts.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-medicare/10 text-medicare text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} />
          {statusMsg}
        </div>
      )}

      {/* Generate Invite (Patient) */}
      <div className="card space-y-4">
        <h2 className="section-title flex items-center gap-2">
          <ShieldCheck className="text-medicare" size={20} /> Link a Caregiver (Patient)
        </h2>
        <p className="text-sm text-gray-500">
          Generate a one-time code so a family member or caregiver can receive missed-dose push alerts.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={handleGenerate} className="btn-primary text-sm">
            Generate Invite Code
          </button>
          {inviteCode && (
            <div className="px-4 py-2 rounded-xl bg-medicare/10 border border-medicare/30 font-mono font-bold text-medicare text-lg">
              {inviteCode}
            </div>
          )}
        </div>
      </div>

      {/* Accept Invite (Caregiver) */}
      <div className="card space-y-4">
        <h2 className="section-title flex items-center gap-2">
          <KeyRound className="text-medicare" size={20} /> Enter Patient Invite Code (Caregiver)
        </h2>
        <form onSubmit={handleJoin} className="flex gap-3">
          <input
            type="text"
            className="input-field flex-1 uppercase"
            placeholder="e.g., CARE-4821"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
          />
          <button type="submit" className="btn-secondary">
            Connect
          </button>
        </form>
      </div>

      {/* Active Links */}
      <div className="card space-y-3">
        <h2 className="section-title">Linked Caregivers & Patients</h2>
        {loading ? (
          <p className="text-sm text-gray-500">Loading links...</p>
        ) : links.length === 0 ? (
          <p className="text-sm text-gray-500">No caregiver links yet.</p>
        ) : (
          <div className="space-y-2">
            {links.map((link) => (
              <div
                key={link.id}
                className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-700/50"
              >
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {link.caregiver?.full_name || link.patient?.full_name || `Link (${profile?.role || 'patient'})`}
                  </p>
                  <p className="text-xs text-gray-400 capitalize">
                    Status: {link.permission_status}
                    {link.invite_code ? ` · Code: ${link.invite_code}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => removeLink(link.id)}
                  className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                  title="Remove link"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Emergency SOS Contact */}
      <div className="card space-y-4">
        <h2 className="section-title flex items-center gap-2">
          <Phone className="text-red-500" size={20} /> Emergency SOS Contact
        </h2>
        <form onSubmit={handleSaveEmergencyContact} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            className="input-field"
            placeholder="Contact Name"
            value={emergencyName}
            onChange={(e) => setEmergencyName(e.target.value)}
          />
          <input
            type="tel"
            required
            className="input-field"
            placeholder="Phone Number"
            value={emergencyPhone}
            onChange={(e) => setEmergencyPhone(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            Save Contact
          </button>
        </form>

        {sosHistory.length > 0 && (
          <div className="pt-3 border-t border-gray-100 dark:border-gray-700 space-y-2">
            <p className="text-xs font-semibold text-red-600 flex items-center gap-1">
              <AlertOctagon size={14} /> Recent SOS Alerts
            </p>
            {sosHistory.map((item) => (
              <div key={item.id} className="text-xs p-2.5 rounded-xl bg-red-50 dark:bg-red-900/20 text-gray-700 dark:text-gray-200">
                <p className="font-medium">{item.message}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Sent to {item.recipients.join(', ')} · {new Date(item.sent_at).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

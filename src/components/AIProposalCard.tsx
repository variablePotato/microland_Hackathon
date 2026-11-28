import React from 'react';
import { Check, X, Bot } from 'lucide-react';
import type { AIActionProposal } from '@/types';

interface AIProposalCardProps {
  proposal: AIActionProposal;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export default function AIProposalCard({ proposal, onApprove, onReject }: AIProposalCardProps) {
  const isPending = proposal.status === 'pending';

  return (
    <div className="card border-l-4 border-l-purple-400 mt-2">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/30 text-purple-600">
          <Bot size={20} />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">
              AI Recommendation & Proposal
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-600 uppercase tracking-wider">
              {proposal.action_type.replace(/_/g, ' ')}
            </span>
          </div>

          <p className="text-sm text-gray-700 dark:text-gray-300 mb-3 whitespace-pre-line leading-relaxed">
            {proposal.explanation}
          </p>

          {isPending ? (
            <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              <button
                onClick={() => onApprove(proposal.id)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-600 text-white text-sm font-medium shadow-sm transition-all"
              >
                <Check size={16} />
                Approve & Set Reminders
              </button>
              <button
                onClick={() => onReject(proposal.id)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-sm font-medium transition-all"
              >
                <X size={16} />
                Reject
              </button>
            </div>
          ) : (
            <div className={`flex items-center gap-1.5 text-sm font-medium pt-2 border-t border-gray-100 dark:border-gray-700 ${
              proposal.status === 'approved' || proposal.status === 'executed'
                ? 'text-green-600' : 'text-red-500'
            }`}>
              {proposal.status === 'approved' || proposal.status === 'executed' ? (
                <><Check size={16} /> Approved & reminders scheduled</>
              ) : (
                <><X size={16} /> Rejected</>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

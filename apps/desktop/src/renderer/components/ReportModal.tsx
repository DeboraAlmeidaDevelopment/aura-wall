import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import type { CommunityWallpaperDto } from '@aurawall/shared';
import { reportCommunityWallpaper } from '../services/communityApi.js';

interface ReportModalProps {
  item: CommunityWallpaperDto | null;
  apiBaseUrl: string;
  onClose: () => void;
}

const REASONS = [
  'Violação de direitos autorais (DMCA)',
  'Conteúdo impróprio / NSFW',
  'Spam ou mídia corrompida',
  'Outro motivo',
];

export const ReportModal: React.FC<ReportModalProps> = ({ item, apiBaseUrl, onClose }) => {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await reportCommunityWallpaper(apiBaseUrl, item.id, reason, details, contact);
      setDone(true);
      setTimeout(() => {
        setDone(false);
        setDetails('');
        onClose();
      }, 1100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar denúncia.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-800 bg-surface-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Flag className="h-4 w-4 text-rose-400" />
            <span>Denunciar “{item.name}”</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-surface-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Motivo</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-slate-100 outline-none"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Detalhes ou link do conteúdo original (opcional)
            </label>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Descreva a violação ou informe a obra original..."
              className="w-full resize-none rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              E-mail para contato (opcional)
            </label>
            <input
              type="email"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="voce@exemplo.com"
              className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none"
            />
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}
          {done && (
            <p className="text-xs text-emerald-400">
              Denúncia enviada! Obrigado por ajudar a manter a comunidade segura.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-surface-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {submitting ? 'Enviando...' : 'Enviar Denúncia'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

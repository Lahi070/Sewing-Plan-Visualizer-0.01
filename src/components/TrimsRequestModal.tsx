'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Send, Package, AlertCircle, CheckCircle2, CheckSquare, Square, Layers, Sparkles } from 'lucide-react';
import { MatchedReadinessItem, TrimsRequestRecord, TrimsMaterialRecord } from '@/lib/types';

interface TrimsRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSoLi?: string;
  initialModule?: string;
  availableItems?: MatchedReadinessItem[];
  trimsMaterials?: TrimsMaterialRecord[];
  onSuccess?: (newReq: TrimsRequestRecord) => void;
}

export function TrimsRequestModal({
  isOpen,
  onClose,
  initialSoLi = '',
  initialModule = '',
  availableItems = [],
  trimsMaterials = [],
  onSuccess,
}: TrimsRequestModalProps) {
  const [selectedModule, setSelectedModule] = useState(initialModule);
  const [soLiInput, setSoLiInput] = useState(initialSoLi);
  const [neededQty, setNeededQty] = useState<number | ''>('');
  const [leaderName, setLeaderName] = useState('');
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [customItem, setCustomItem] = useState('');
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // When props change or modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedModule(initialModule || (availableItems[0]?.module ?? 'M01'));
      setSoLiInput(initialSoLi);
      setSelectedMaterials([]);
      setCustomItem('');
      setErrorMsg('');
      setSuccessMsg('');

      // Auto-suggest needed qty if an item matches
      if (initialSoLi) {
        const found = availableItems.find(i => i.so_li === initialSoLi);
        if (found) {
          setNeededQty(found.qtyNeeded || '');
        }
      }
    }
  }, [isOpen, initialSoLi, initialModule, availableItems]);

  // Unique list of modules
  const moduleOptions = useMemo(() => {
    const set = new Set(availableItems.map(i => i.module));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [availableItems]);

  // Filtered SO_LIs for selected module
  const moduleSoLis = useMemo(() => {
    if (!selectedModule) return availableItems;
    return availableItems.filter(i => i.module === selectedModule);
  }, [availableItems, selectedModule]);

  // When user picks an SO_LI from the list
  const matchedItem = useMemo(() => {
    return availableItems.find(i => i.so_li === soLiInput);
  }, [availableItems, soLiInput]);

  // Dynamically find SAP materials for the selected SO_LI
  const availableMaterials = useMemo(() => {
    if (!soLiInput || !trimsMaterials || trimsMaterials.length === 0) return [];
    const target = soLiInput.trim().toLowerCase();
    const targetClean = target.replace(/^0+/, '');
    return trimsMaterials.filter((m) => {
      const mSoli = m.so_li.trim().toLowerCase();
      return mSoli === target || mSoli.replace(/^0+/, '') === targetClean;
    });
  }, [soLiInput, trimsMaterials]);

  const toggleMaterial = (matLabel: string) => {
    setSelectedMaterials((prev) =>
      prev.includes(matLabel) ? prev.filter((m) => m !== matLabel) : [...prev, matLabel]
    );
  };

  const handleSelectAllMaterials = () => {
    if (selectedMaterials.length === availableMaterials.length) {
      setSelectedMaterials([]);
    } else {
      setSelectedMaterials(availableMaterials.map((m) => `[${m.material}] - ${m.description}`));
    }
  };

  const handleSelectSoLi = (soli: string) => {
    setSoLiInput(soli);
    setSelectedMaterials([]);
    const item = availableItems.find(i => i.so_li === soli);
    if (item) {
      setSelectedModule(item.module);
      if (!neededQty) setNeededQty(item.qtyNeeded || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!selectedModule.trim()) {
      setErrorMsg('Please select or specify a Module.');
      return;
    }
    if (!soLiInput.trim()) {
      setErrorMsg('Please select or enter the SO_LI.');
      return;
    }
    if (!neededQty || Number(neededQty) <= 0) {
      setErrorMsg('Please enter a valid Needed Quantity (greater than 0).');
      return;
    }
    if (!leaderName.trim()) {
      setErrorMsg('Please enter Team Leader name.');
      return;
    }

    const finalItems = [
      ...selectedMaterials,
      ...(customItem.trim() ? [customItem.trim()] : []),
    ];

    if (finalItems.length === 0) {
      setErrorMsg('Please select at least one Material Code or enter the trim item.');
      return;
    }

    const trimsVariety = finalItems.join('; ');

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/trims-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module: selectedModule.trim(),
          so_li: soLiInput.trim(),
          customer: matchedItem?.customer || '',
          style: matchedItem?.style || '',
          requestedQty: Number(neededQty),
          leaderName: leaderName.trim(),
          trimsVariety,
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit request');
      }

      setSuccessMsg('Trims Request submitted successfully! Sourcing/RMW team can now view and allocate it.');
      if (onSuccess && data.request) {
        onSuccess(data.request);
      }

      // Auto close after 1.5s
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/80 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-navy-900 border border-navy-700 rounded-3xl shadow-2xl shadow-navy-950/80 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-navy-700/80 bg-navy-850 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">Request Trims Allocation</h2>
              <p className="text-xs text-slate-400">Floor Team Leader Request to Sourcing & Stores</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-750 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[80vh]">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-300 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Module & SO_LI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Module <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <select
                  value={selectedModule}
                  onChange={(e) => {
                    setSelectedModule(e.target.value);
                  }}
                  className="w-full bg-navy-950 border border-navy-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-cyan-500"
                >
                  <option value="">-- Select Module --</option>
                  {moduleOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                SO_LI (Sales Order / Item) <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                list="soli-list"
                placeholder="e.g. 80005129/120"
                value={soLiInput}
                onChange={(e) => setSoLiInput(e.target.value)}
                className="w-full bg-navy-950 border border-navy-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
              />
              <datalist id="soli-list">
                {moduleSoLis.map((i) => (
                  <option key={i.so_li} value={i.so_li}>
                    {i.so_li} ({i.style} - {i.customer})
                  </option>
                ))}
              </datalist>
            </div>
          </div>

          {/* Matched Details preview */}
          {matchedItem && (
            <div className="p-3 rounded-xl bg-navy-950/70 border border-navy-800 text-[11px] text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
              <div><span className="text-slate-500">Style:</span> <span className="font-semibold text-white">{matchedItem.style || '-'}</span></div>
              <div><span className="text-slate-500">Customer:</span> <span className="font-semibold text-white">{matchedItem.customer || '-'}</span></div>
              <div><span className="text-slate-500">Planned Qty:</span> <span className="font-semibold text-cyan-400">{matchedItem.qtyNeeded} pcs</span></div>
              <div><span className="text-slate-500">Trims Status:</span> <span className="font-bold text-amber-300">{matchedItem.trimsStatus || 'NOT READY'}</span></div>
            </div>
          )}

          {/* Needed Quantity & Team Leader Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Needed Quantity (pcs) <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 500"
                  value={neededQty}
                  onChange={(e) => setNeededQty(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-navy-950 border border-navy-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Team Leader Name <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. W.A. Lahiru / TL Kamal"
                  value={leaderName}
                  onChange={(e) => setLeaderName(e.target.value)}
                  className="w-full bg-navy-950 border border-navy-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Trims Material Numbers & Descriptions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-300">
                Material Code & Description <span className="text-rose-400">*</span>
              </label>
              {availableMaterials.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllMaterials}
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
                >
                  {selectedMaterials.length === availableMaterials.length ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            {availableMaterials.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 bg-navy-950/70 p-2.5 rounded-xl border border-navy-700/80 divide-y divide-navy-800/60">
                {availableMaterials.map((m) => {
                  const label = `[${m.material}] - ${m.description}`;
                  const isChecked = selectedMaterials.includes(label);
                  return (
                    <div
                      key={m.material + m.description}
                      onClick={() => toggleMaterial(label)}
                      className={`flex items-start space-x-2.5 p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                        isChecked
                          ? 'bg-cyan-950/50 text-cyan-200 border border-cyan-500/30'
                          : 'hover:bg-navy-800/50 text-slate-300 border border-transparent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}} // Handled by div onClick
                        className="mt-0.5 rounded border-navy-600 bg-navy-900 text-cyan-500 focus:ring-0 shrink-0"
                      />
                      <div className="leading-snug break-words">
                        <span className="font-mono font-bold text-cyan-300">[{m.material}]</span>{' '}
                        <span className="text-slate-200">{m.description}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 bg-navy-950/50 border border-navy-800 rounded-xl text-xs text-slate-400">
                {soLiInput ? (
                  <p>
                    No SAP Material codes found for <span className="font-mono text-cyan-400">{soLiInput}</span> in current database.
                    Please type the specific trim item below:
                  </p>
                ) : (
                  <p>Please select or enter an SO_LI above to load its trim materials.</p>
                )}
              </div>
            )}

            {/* Optional Custom or Additional Material Input */}
            <div>
              <input
                type="text"
                placeholder={availableMaterials.length > 0 ? "+ Add other trim if needed (optional)..." : "e.g. [30012896] - Sewing Thread / Elastic / Buttons"}
                value={customItem}
                onChange={(e) => setCustomItem(e.target.value)}
                className="w-full bg-navy-950 border border-navy-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>

            {selectedMaterials.length > 0 && (
              <div className="text-[11px] text-cyan-400 font-medium">
                ✓ {selectedMaterials.length} material{selectedMaterials.length > 1 ? 's' : ''} selected
              </div>
            )}
          </div>

          {/* Additional Notes / Urgency */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Remarks / Urgency (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Required urgently for shift 1 loading / Partial balance needed..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-navy-950 border border-navy-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end space-x-3 border-t border-navy-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center space-x-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Sending Request...' : 'Submit Request'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

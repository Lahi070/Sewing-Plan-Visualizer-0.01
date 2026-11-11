'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Search,
  Lock,
  PackageCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Plus,
  ArrowRight,
  TrendingUp,
  Layers,
  Edit2,
  Trash2,
  Filter,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { TrimsRequestRecord, MatchedReadinessItem } from '@/lib/types';
import { formatNumber } from '@/lib/utils';

interface TrimsPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableItems?: MatchedReadinessItem[];
  onOpenNewRequest: () => void;
  onReadinessUpdated?: () => void;
}

export function TrimsPortalModal({
  isOpen,
  onClose,
  availableItems = [],
  onOpenNewRequest,
  onReadinessUpdated,
}: TrimsPortalModalProps) {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  // Data State
  const [requests, setRequests] = useState<TrimsRequestRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'READY_FOR_ISSUE' | 'ISSUED'>('ALL');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editIssuedQty, setEditIssuedQty] = useState<number>(0);
  const [isSavingAction, setIsSavingAction] = useState<number | null>(null);

  // Check saved session auth
  useEffect(() => {
    if (isOpen) {
      const saved = sessionStorage.getItem('sourcing_handler_authenticated');
      const adminSaved = sessionStorage.getItem('sewing_admin_authenticated');
      if (saved === 'true' || adminSaved === 'true') {
        setIsAuthenticated(true);
      }
    }
  }, [isOpen]);

  // Load requests when authenticated & opened
  const loadRequests = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/trims-requests');
      const data = await res.json();
      if (res.ok && data.requests) {
        setRequests(data.requests);
      } else {
        throw new Error(data.error || 'Failed to fetch requests');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error loading requests');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      loadRequests();
    }
  }, [isOpen, isAuthenticated]);

  // Handle password submit
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsVerifying(true);

    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsAuthenticated(true);
        sessionStorage.setItem('sourcing_handler_authenticated', 'true');
        setPasswordInput('');
      } else {
        setAuthError(data.error || 'Incorrect access password');
      }
    } catch (err) {
      setAuthError('Connection error verifying password');
    } finally {
      setIsVerifying(false);
    }
  };

  // Actions for Sourcing Handlers
  const handleAction = async (id: number, action: 'MARK_OK' | 'MARK_READY_FOR_ISSUE' | 'UPDATE_QTY', customQty?: number) => {
    setIsSavingAction(id);
    setErrorMsg('');
    try {
      const payload: any = { id, action };
      if (customQty !== undefined) {
        payload.issuedQty = customQty;
      }

      const res = await fetch('/api/trims-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');

      // Update local state
      setRequests((prev) => prev.map((r) => (r.id === id ? data.request : r)));
      setEditingId(null);

      if (action === 'MARK_OK') {
        setSuccessToast(`Collection confirmed for ${data.request.so_li}! Main Floor Dashboard updated to READY.`);
        if (onReadinessUpdated) onReadinessUpdated();
      } else if (action === 'MARK_READY_FOR_ISSUE') {
        setSuccessToast(`Marked ${data.request.so_li} as Ready for Collection in store.`);
      } else {
        setSuccessToast(`Updated issued quantity for ${data.request.so_li}.`);
        if (data.request.status === 'ISSUED' && onReadinessUpdated) {
          onReadinessUpdated();
        }
      }

      setTimeout(() => setSuccessToast(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update request');
    } finally {
      setIsSavingAction(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to cancel and remove this trims request?')) return;
    try {
      const res = await fetch(`/api/trims-requests?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setRequests((prev) => prev.filter((r) => r.id !== id));
        setSuccessToast('Request removed successfully.');
        setTimeout(() => setSuccessToast(''), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // KPI Metrics
  const metrics = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const readyForIssue = requests.filter((r) => r.status === 'READY_FOR_ISSUE').length;
    const issued = requests.filter((r) => r.status === 'ISSUED').length;
    return { total, pending, readyForIssue, issued };
  }, [requests]);

  // Filtered list
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          r.so_li.toLowerCase().includes(q) ||
          r.module.toLowerCase().includes(q) ||
          r.leaderName.toLowerCase().includes(q) ||
          r.trimsVariety.toLowerCase().includes(q) ||
          (r.style && r.style.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [requests, statusFilter, searchTerm]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-navy-950/85 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-6xl max-h-[92vh] bg-navy-900 border border-navy-700 rounded-3xl shadow-2xl shadow-navy-950/90 flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-navy-700/80 bg-navy-850 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
              <PackageCheck className="w-5 h-5 text-cyan-200" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Sourcing & RMW Trims Allocation Portal
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Floor-to-Store Sync
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Team Leader Requests, Allocation Deductions & Live Floor Readiness Synchronization
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {isAuthenticated && (
              <button
                onClick={loadRequests}
                disabled={isLoading}
                title="Refresh requests"
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-navy-750 transition-colors"
              >
                <RotateCcw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-navy-750 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        {!isAuthenticated ? (
          // Password Lock Screen
          <div className="p-8 sm:p-12 flex flex-col items-center justify-center text-center space-y-4 my-auto">
            <div className="w-14 h-14 rounded-2xl bg-navy-800 border border-navy-700 flex items-center justify-center text-cyan-400 shadow-xl shadow-navy-950/50">
              <Lock className="w-7 h-7" />
            </div>
            <div className="max-w-sm">
              <h3 className="text-base font-bold text-white">Sourcing & Store Handlers Access</h3>
              <p className="text-xs text-slate-400 mt-1">
                Enter your authorized admin / sourcing handler password to access and edit trims allocations.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit} className="w-full max-w-xs space-y-3 pt-2">
              <input
                type="password"
                placeholder="Enter access password..."
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full bg-navy-950 border border-navy-700 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                autoFocus
              />
              {authError && <p className="text-xs text-rose-400 font-semibold">{authError}</p>}
              <button
                type="submit"
                disabled={isVerifying || !passwordInput}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
              >
                {isVerifying ? 'Verifying...' : 'Unlock Portal'}
              </button>
            </form>
          </div>
        ) : (
          // Main Management Portal
          <div className="flex-1 flex flex-col p-4 sm:p-6 overflow-hidden space-y-4">
            {/* Success Toast */}
            {successToast && (
              <div className="p-3 rounded-2xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center space-x-2 animate-fade-in shadow-emerald-glow shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{successToast}</span>
              </div>
            )}

            {/* Error Message */}
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center space-x-2 shrink-0">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
              <div className="bg-navy-950/70 border border-navy-800 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">Total Requests</p>
                  <p className="text-xl font-extrabold text-white mt-0.5">{metrics.total}</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold">
                  {metrics.total}
                </div>
              </div>

              <div className="bg-navy-950/70 border border-amber-500/20 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-amber-400">Pending Allocation</p>
                  <p className="text-xl font-extrabold text-amber-300 mt-0.5">{metrics.pending}</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                  {metrics.pending}
                </div>
              </div>

              <div className="bg-navy-950/70 border border-cyan-500/20 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-cyan-400">Ready in Store</p>
                  <p className="text-xl font-extrabold text-cyan-300 mt-0.5">{metrics.readyForIssue}</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold">
                  {metrics.readyForIssue}
                </div>
              </div>

              <div className="bg-navy-950/70 border border-emerald-500/20 rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold text-emerald-400">Issued & Collected</p>
                  <p className="text-xl font-extrabold text-emerald-300 mt-0.5">{metrics.issued}</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                  {metrics.issued}
                </div>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-2">
                {(['ALL', 'PENDING', 'READY_FOR_ISSUE', 'ISSUED'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      statusFilter === st
                        ? 'bg-cyan-500 text-white shadow-cyan-glow'
                        : 'bg-navy-950 text-slate-400 hover:text-white border border-navy-800'
                    }`}
                  >
                    {st === 'ALL' && 'All Requests'}
                    {st === 'PENDING' && 'Pending'}
                    {st === 'READY_FOR_ISSUE' && 'Ready to Collect'}
                    {st === 'ISSUED' && 'Collected / OK'}
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-2">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search Module, SO_LI, Leader..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-navy-950 border border-navy-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>

                <button
                  onClick={onOpenNewRequest}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Request</span>
                </button>
              </div>
            </div>

            {/* Requests Table */}
            <div className="flex-1 overflow-y-auto rounded-2xl border border-navy-800 bg-navy-950/60">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-navy-900/90 sticky top-0 z-10 border-b border-navy-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Module & SO_LI</th>
                    <th className="py-3 px-4">Leader / Trims Type</th>
                    <th className="py-3 px-4 text-right">Requested</th>
                    <th className="py-3 px-4 text-right">Issued (Taken)</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Allocation Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-800/80">
                  {filteredRequests.map((req) => {
                    const balance = Math.max(0, req.requestedQty - req.issuedQty);
                    const isFullyIssued = req.issuedQty >= req.requestedQty && req.requestedQty > 0;
                    const isEditingThis = editingId === req.id;
                    const isSavingThis = isSavingAction === req.id;

                    return (
                      <tr key={req.id} className="hover:bg-navy-850/40 transition-colors">
                        {/* Module & SO_LI */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <span className="px-2 py-0.5 rounded-md font-mono font-bold text-xs bg-navy-800 border border-navy-700 text-cyan-300">
                              {req.module}
                            </span>
                            <div>
                              <div className="font-mono font-semibold text-white">{req.so_li}</div>
                              <div className="text-[10px] text-slate-400">
                                {req.style || req.customer || new Date(req.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Leader & Variety */}
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-200">{req.leaderName}</div>
                          <div className="text-[10px] text-cyan-400 font-medium">{req.trimsVariety}</div>
                          {req.notes && (
                            <div className="text-[10px] text-slate-500 italic truncate max-w-xs">{req.notes}</div>
                          )}
                        </td>

                        {/* Requested Qty */}
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-300">
                          {formatNumber(req.requestedQty)}
                        </td>

                        {/* Issued Qty (Editable) */}
                        <td className="py-3 px-4 text-right">
                          {isEditingThis ? (
                            <div className="flex items-center justify-end space-x-1">
                              <input
                                type="number"
                                min="0"
                                max={req.requestedQty}
                                value={editIssuedQty}
                                onChange={(e) => setEditIssuedQty(Number(e.target.value))}
                                className="w-16 bg-navy-900 border border-cyan-500 rounded px-1.5 py-0.5 text-xs text-white text-right font-mono focus:outline-none"
                                autoFocus
                              />
                              <button
                                onClick={() => handleAction(req.id, 'UPDATE_QTY', editIssuedQty)}
                                className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-500"
                                title="Save"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-1 rounded bg-navy-800 text-slate-400 hover:text-white"
                                title="Cancel"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end space-x-1 font-mono font-bold text-emerald-400">
                              <span>{formatNumber(req.issuedQty)}</span>
                              <button
                                onClick={() => {
                                  setEditingId(req.id);
                                  setEditIssuedQty(req.issuedQty);
                                }}
                                className="p-0.5 rounded text-slate-500 hover:text-cyan-400"
                                title="Edit quantity"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </td>

                        {/* Balance */}
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          <span
                            className={balance > 0 ? 'text-amber-400' : 'text-slate-500'}
                          >
                            {formatNumber(balance)}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {req.status === 'ISSUED' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Collected / OK
                            </span>
                          ) : req.status === 'READY_FOR_ISSUE' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                              <Clock className="w-3 h-3 mr-1" />
                              Ready in Store
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Requested
                            </span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-1.5">
                            {/* Step 1: Set Ready to Collect */}
                            {req.status === 'PENDING' && (
                              <button
                                onClick={() => handleAction(req.id, 'MARK_READY_FOR_ISSUE')}
                                disabled={isSavingThis}
                                className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30 transition-colors"
                              >
                                Set Ready
                              </button>
                            )}

                            {/* Step 2: Confirm Collection / Issue OK */}
                            {req.status !== 'ISSUED' ? (
                              <button
                                onClick={() => handleAction(req.id, 'MARK_OK')}
                                disabled={isSavingThis}
                                className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-glow transition-all"
                                title="Deduct balance and sync Main Dashboard to READY"
                              >
                                {isSavingThis ? 'Syncing...' : 'Issue / OK'}
                              </button>
                            ) : (
                              <span className="text-[10px] text-emerald-400 font-semibold px-2 py-1">
                                ✓ Synced Floor
                              </span>
                            )}

                            {/* Delete Button */}
                            <button
                              onClick={() => handleDelete(req.id)}
                              className="p-1 rounded text-slate-500 hover:text-rose-400"
                              title="Delete request"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredRequests.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        <PackageCheck className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                        <p className="text-xs font-semibold">No trims requests found.</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Team Leaders can submit requests directly from the floor dashboard.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

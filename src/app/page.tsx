'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Navbar } from '@/components/Navbar';
import { UrgentAlerts } from '@/components/UrgentAlerts';
import { MetricsOverview } from '@/components/MetricsOverview';
import { StatusPieChart } from '@/components/StatusPieChart';
import { ModuleRiskChart } from '@/components/ModuleRiskChart';
import { ReadinessTable } from '@/components/ReadinessTable';
import { ModuleDetailModal } from '@/components/ModuleDetailModal';
import { TrimsRequestModal } from '@/components/TrimsRequestModal';
import { TrimsPortalModal } from '@/components/TrimsPortalModal';
import { evaluateReadiness } from '@/lib/matcherEngine';
import { getActiveDataset } from '@/lib/supabase';
import { INITIAL_DATASET } from '@/lib/sampleData';
import { AppDataset, ReadinessStatus, ModuleSummary, MatchedReadinessItem } from '@/lib/types';
import { RefreshCw, Layers, PackageCheck, Plus, Lock, ArrowRight } from 'lucide-react';

export default function DashboardPage() {
  const [dataset, setDataset] = useState<AppDataset>(INITIAL_DATASET);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<ReadinessStatus | 'ALL'>('ALL');
  const [selectedModuleName, setSelectedModuleName] = useState<string | null>(null);

  // Trims Request & Sourcing Portal State
  const [isPortalOpen, setIsPortalOpen] = useState<boolean>(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState<boolean>(false);
  const [selectedRequestItem, setSelectedRequestItem] = useState<MatchedReadinessItem | undefined>(undefined);
  const [pendingRequestsCount, setPendingRequestsCount] = useState<number>(0);

  // Fetch pending requests count
  const refreshRequestsCount = useCallback(async () => {
    try {
      const res = await fetch('/api/trims-requests');
      const data = await res.json();
      if (res.ok && data.requests) {
        const pending = data.requests.filter((r: any) => r.status === 'PENDING').length;
        setPendingRequestsCount(pending);
      }
    } catch (e) {
      // Ignore background counter errors
    }
  }, []);

  useEffect(() => {
    refreshRequestsCount();
  }, [refreshRequestsCount]);

  // Load dataset
  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await getActiveDataset();
      setDataset(data);
    } catch (e) {
      console.error('Error loading dataset:', e);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Run the core matching engine across sewing, knitting and trims records
  const { items, metrics, moduleSummaries } = useMemo(() => {
    console.log('[Dashboard] Dataset sizes → sewingPlan:', dataset.sewingPlan?.length, 'knittingPlan:', dataset.knittingPlan?.length, 'trimsPlan:', dataset.trimsPlan?.length);
    if (dataset.knittingPlan?.length > 0) {
      console.log('[Dashboard] First knitting row:', JSON.stringify(dataset.knittingPlan[0]).substring(0, 200));
    }
    return evaluateReadiness(
      dataset.sewingPlan,
      dataset.knittingPlan,
      dataset.trimsPlan,
      dataset.overrides
    );
  }, [dataset]);

  // Selected module drill-down object
  const activeModuleSummary: ModuleSummary | null = useMemo(() => {
    if (!selectedModuleName) return null;
    return moduleSummaries.find((m) => m.module === selectedModuleName) || null;
  }, [selectedModuleName, moduleSummaries]);

  // Filter urgent lines (At Risk + Not Ready)
  const handleFilterUrgent = () => {
    if (selectedStatusFilter === 'AT_RISK') {
      setSelectedStatusFilter('ALL');
    } else {
      setSelectedStatusFilter('AT_RISK');
    }
  };

  const handleOpenRequestModal = (item?: MatchedReadinessItem) => {
    setSelectedRequestItem(item);
    setIsRequestModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-navy-950 flex flex-col text-slate-100 selection:bg-cyan-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        lastUpdated={dataset.metadata.lastUpdated}
        onRefresh={loadData}
        isRefreshing={isRefreshing}
      />

      {/* Main Floor Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Floor Status Title & Subtitle */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-navy-700/60 pb-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-cyan-glow" />
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Sewing Module Readiness Floor Tracker
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Automated 3-day prerequisite verification: Knitting WIP completion vs Raw Material Warehouse (Trims) allocation.
            </p>
          </div>

          {dataset.metadata.lastUpdated && (
            <div suppressHydrationWarning className="text-[11px] text-slate-400 font-mono bg-navy-900 px-3 py-1.5 rounded-xl border border-navy-700/80 shadow-md self-start sm:self-auto">
              Last Sync: {new Date(dataset.metadata.lastUpdated).toLocaleDateString()} {new Date(dataset.metadata.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </div>

        {/* 1. 3-Day Risk Alert Banner */}
        <UrgentAlerts
          items={items}
          onFilterUrgent={handleFilterUrgent}
          isFilteredUrgent={selectedStatusFilter === 'AT_RISK'}
        />

        {/* 2. Top Summary KPI Cards */}
        <MetricsOverview
          metrics={metrics}
          selectedStatus={selectedStatusFilter}
          onSelectStatus={setSelectedStatusFilter}
        />

        {/* Sourcing & RMW Trims Allocation Banner (Above Analytics Charts) */}
        <div className="rounded-3xl border border-navy-700/80 bg-gradient-to-r from-navy-850 via-navy-900 to-navy-850 p-4 sm:p-5 shadow-xl shadow-navy-950/40 backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 border border-blue-400/30 flex items-center justify-center text-white shadow-lg shadow-blue-500/20 shrink-0">
              <PackageCheck className="w-6 h-6 text-cyan-200" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
                  Sourcing & Raw Material Handlers (RMW) Portal
                </h2>
                {pendingRequestsCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                    {pendingRequestsCount} Pending
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                    Synced
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Floor Team Leader Trims Requests, Stock Allocation Deductions & Auto-Sync to Floor Readiness
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0 self-start md:self-auto">
            <button
              onClick={() => handleOpenRequestModal()}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-navy-950 hover:bg-navy-800 text-slate-200 border border-navy-700 text-xs font-bold transition-all hover:text-white"
            >
              <Plus className="w-3.5 h-3.5 text-cyan-400" />
              <span>New TL Request</span>
            </button>

            <button
              onClick={() => setIsPortalOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Lock className="w-3.5 h-3.5 text-cyan-100" />
              <span>Open Handlers Portal</span>
              <ArrowRight className="w-3.5 h-3.5 text-cyan-200" />
            </button>
          </div>
        </div>

        {/* 3. Analytics Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <StatusPieChart metrics={metrics} />
          <ModuleRiskChart
            moduleSummaries={moduleSummaries}
            onSelectModule={setSelectedModuleName}
          />
        </div>

        {/* 4. Detailed Readiness Table */}
        <ReadinessTable
          items={items}
          selectedStatusFilter={selectedStatusFilter}
          onStatusFilterChange={setSelectedStatusFilter}
          onSelectModule={setSelectedModuleName}
          onRequestTrims={handleOpenRequestModal}
        />
      </main>

      {/* Module Drilldown Modal with Dual Pie Charts */}
      <ModuleDetailModal
        moduleSummary={activeModuleSummary}
        onClose={() => setSelectedModuleName(null)}
      />

      {/* Team Leader Trims Request Modal */}
      <TrimsRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        initialSoLi={selectedRequestItem?.so_li}
        initialModule={selectedRequestItem?.module}
        availableItems={items}
        trimsMaterials={dataset.trimsMaterials}
        onSuccess={() => {
          refreshRequestsCount();
        }}
      />

      {/* Sourcing & RMW Handlers Portal Modal */}
      <TrimsPortalModal
        isOpen={isPortalOpen}
        onClose={() => setIsPortalOpen(false)}
        availableItems={items}
        onOpenNewRequest={() => {
          setIsRequestModalOpen(true);
        }}
        onReadinessUpdated={() => {
          loadData();
          refreshRequestsCount();
        }}
      />

      {/* Floor Footer */}
      <footer className="border-t border-navy-800 bg-navy-950/90 py-5 text-center text-xs text-slate-400 no-print mt-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-6">
            <span>Sewing Floor Operations • Garment Manufacturing</span>
            <span className="hidden sm:inline text-navy-700">|</span>
            <span className="flex items-center gap-1.5">
              Developer: W.A. Lahiru S. Dissanayake • Contact: 070 2416664
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Deployed on Vercel Hobby Free Tier • Backed by Supabase Postgres
          </span>
        </div>
      </footer>
    </div>
  );
}

'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  Download,
  Calendar,
  Layers,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Loader2,
  Package,
  Tag,
  X,
} from 'lucide-react';
import { MatchedReadinessItem, ReadinessStatus } from '@/lib/types';
import { formatNumber, formatDate, getStatusConfig } from '@/lib/utils';

interface ReadinessTableProps {
  items: MatchedReadinessItem[];
  selectedStatusFilter: ReadinessStatus | 'ALL';
  onStatusFilterChange: (status: ReadinessStatus | 'ALL') => void;
  onSelectModule: (moduleName: string) => void;
  onRequestTrims?: (item?: MatchedReadinessItem) => void;
}

type SortField = 'date' | 'module' | 'status' | 'qty' | 'soli' | 'smwip' | 'knitwip';
type SortOrder = 'asc' | 'desc';

export function ReadinessTable({
  items,
  selectedStatusFilter,
  onStatusFilterChange,
  onSelectModule,
  onRequestTrims,
}: ReadinessTableProps) {
  // Search & Filter state
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  
  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [selectedCustomer, setSelectedCustomer] = useState<string>('ALL');
  const [selectedStyle, setSelectedStyle] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | '3DAYS' | '7DAYS' | 'OVERDUE'>('ALL');
  const [plannedDateFrom, setPlannedDateFrom] = useState<string>('');
  const [plannedDateTo, setPlannedDateTo] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('status');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Extract unique module list, customers & styles
  const availableModules = useMemo(() => {
    const set = new Set(items.map((i) => i.module));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [items]);

  const availableCustomers = useMemo(() => {
    const set = new Set(items.map((i) => i.customer).filter(Boolean));
    return Array.from(set).sort();
  }, [items]);

  // Styles filtered by currently selected module & customer for relevance
  const availableStyles = useMemo(() => {
    const filtered = items.filter((i) => {
      if (selectedModule !== 'ALL' && i.module !== selectedModule) return false;
      if (selectedCustomer !== 'ALL' && i.customer !== selectedCustomer) return false;
      return true;
    });
    const set = new Set(filtered.map((i) => i.style).filter(Boolean));
    return Array.from(set).sort();
  }, [items, selectedModule, selectedCustomer]);

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // 1. Status Filter
      if (selectedStatusFilter !== 'ALL' && item.overallStatus !== selectedStatusFilter) {
        return false;
      }

      // 2. Module Filter
      if (selectedModule !== 'ALL' && item.module !== selectedModule) {
        return false;
      }

      // 3. Customer Filter
      if (selectedCustomer !== 'ALL' && item.customer !== selectedCustomer) {
        return false;
      }

      // 4. Style Filter (NEW)
      if (selectedStyle !== 'ALL' && item.style !== selectedStyle) {
        return false;
      }

      // 5. Date Window Filter
      if (dateFilter === '3DAYS') {
        if (item.diffDays < 0 || item.diffDays > 3) return false;
      } else if (dateFilter === '7DAYS') {
        if (item.diffDays < 0 || item.diffDays > 7) return false;
      } else if (dateFilter === 'OVERDUE') {
        if (item.diffDays > 0) return false;
      }

      // 6. Planned Date Range Filter (NEW)
      if (plannedDateFrom && item.plannedDate) {
        if (item.plannedDate < plannedDateFrom) return false;
      }
      if (plannedDateTo && item.plannedDate) {
        if (item.plannedDate > plannedDateTo) return false;
      }

      // 7. Search Text Filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const matches =
          item.so_li.toLowerCase().includes(query) ||
          item.module.toLowerCase().includes(query) ||
          item.style.toLowerCase().includes(query) ||
          item.customer.toLowerCase().includes(query) ||
          item.productType.toLowerCase().includes(query) ||
          item.cw.toLowerCase().includes(query);
        if (!matches) return false;
      }

      return true;
    });
  }, [items, selectedStatusFilter, selectedModule, selectedCustomer, selectedStyle, dateFilter, plannedDateFrom, plannedDateTo, searchTerm]);

  // Sort items
  const sortedItems = useMemo(() => {
    const list = [...filteredItems];
    const statusPriority: Record<ReadinessStatus, number> = {
      NOT_READY: 0,
      AT_RISK: 1,
      UPCOMING: 2,
      NO_DATA: 3,
      READY: 4,
    };

    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'status') {
        comparison = statusPriority[a.overallStatus] - statusPriority[b.overallStatus];
      } else if (sortField === 'date') {
        const dateA = a.plannedDate ? new Date(a.plannedDate).getTime() : 0;
        const dateB = b.plannedDate ? new Date(b.plannedDate).getTime() : 0;
        comparison = dateA - dateB;
      } else if (sortField === 'qty') {
        comparison = a.qtyNeeded - b.qtyNeeded;
      } else if (sortField === 'smwip') {
        comparison = a.knitSmWip - b.knitSmWip;
      } else if (sortField === 'knitwip') {
        const knitA = (a.knitQty && a.knitQty > 0) ? a.knitQty : a.knitSmWip;
        const knitB = (b.knitQty && b.knitQty > 0) ? b.knitQty : b.knitSmWip;
        comparison = knitA - knitB;
      } else if (sortField === 'module') {
        comparison = a.module.localeCompare(b.module, undefined, { numeric: true });
      } else if (sortField === 'soli') {
        comparison = a.so_li.localeCompare(b.so_li);
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return list;
  }, [filteredItems, sortField, sortOrder]);

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedItems.slice(start, start + pageSize);
  }, [sortedItems, currentPage, pageSize]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Active advanced filter count badge
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedStyle !== 'ALL') count++;
    if (plannedDateFrom) count++;
    if (plannedDateTo) count++;
    return count;
  }, [selectedStyle, plannedDateFrom, plannedDateTo]);

  const clearAdvancedFilters = () => {
    setSelectedStyle('ALL');
    setPlannedDateFrom('');
    setPlannedDateTo('');
    setCurrentPage(1);
  };

  // Export to CSV helper
  const exportToCSV = () => {
    const headers = [
      'Module', 'SO_LI', 'Customer', 'Style', 'Product Type', 'CW',
      'Planned Date', 'Days to Sew', 'Planned Qty', 'Knitting WIP', 'Bal to QC', 'SM WIP (Supermarket)',
      'Knitting Ready', 'Trims Status', 'Trims PED', 'Trims Ready',
      'Overall Status', 'Status Reason',
    ];
    const rows = sortedItems.map((item) => [
      item.module, item.so_li, item.customer, item.style, item.productType, item.cw,
      item.plannedDate || '', item.diffDays, item.qtyNeeded,
      (item.knitQty && item.knitQty > 0 ? item.knitQty : item.knitSmWip), item.knitBalToQc || 0, item.knitSmWip,
      item.knitReady ? 'YES' : 'NO', item.trimsStatus, item.trimsPed || '',
      item.trimsReady ? 'YES' : 'NO', item.overallStatus,
      `"${(item.statusReason || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `sewing_readiness_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleSearchTrigger = () => {
    setIsSearching(true);
    setTimeout(() => {
      setSearchTerm(searchInput);
      setCurrentPage(1);
      setIsSearching(false);
    }, 400);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSearchTrigger();
  };

  return (
    <div className="bg-gradient-to-br from-navy-850 to-navy-900 rounded-3xl border border-navy-700/80 shadow-xl shadow-navy-950/50 overflow-hidden backdrop-blur-md">
      {/* Header Controls Bar */}
      <div className="p-4 sm:p-5 border-b border-navy-700/70 bg-navy-900/60 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* Search Box */}
          <div className="flex flex-1 max-w-md gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-cyan-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search SO_LI, Style, Module, Customer..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={handleKeyDown}
                className="w-full pl-10 pr-4 py-2.5 bg-navy-950/80 border border-navy-700/80 rounded-xl text-xs font-medium text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all"
              />
              {searchInput && (
                <button
                  onClick={() => { setSearchInput(''); setSearchTerm(''); setCurrentPage(1); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>
            <button
              onClick={handleSearchTrigger}
              disabled={isSearching}
              className="flex items-center justify-center gap-1.5 px-4 bg-cyan-600 hover:bg-cyan-500 active:scale-95 transition-all text-white rounded-xl text-xs font-bold border border-cyan-500/50 shadow-lg shadow-cyan-500/20 disabled:opacity-50 disabled:pointer-events-none"
            >
              {isSearching ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span>Wait...</span></>
              ) : (
                <span>Search</span>
              )}
            </button>
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Status Filter */}
            <select
              value={selectedStatusFilter}
              onChange={(e) => { onStatusFilterChange(e.target.value as any); setCurrentPage(1); }}
              className="px-3 py-2 bg-navy-950/80 border border-navy-700/80 rounded-xl text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="READY">Ready (🟢)</option>
              <option value="AT_RISK">At Risk (🟡)</option>
              <option value="NOT_READY">Not Ready / Delayed (🔴)</option>
              <option value="UPCOMING">Upcoming (🔵)</option>
              <option value="NO_DATA">Missing Data (⬛)</option>
            </select>

            {/* Module Filter */}
            <select
              value={selectedModule}
              onChange={(e) => { setSelectedModule(e.target.value); setSelectedStyle('ALL'); setCurrentPage(1); }}
              className="px-3 py-2 bg-navy-950/80 border border-navy-700/80 rounded-xl text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="ALL">All Modules ({availableModules.length})</option>
              {availableModules.map((m) => (
                <option key={m} value={m}>Module {m}</option>
              ))}
            </select>

            {/* Date Window Filter */}
            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as any);
                if (e.target.value !== 'ALL') { setPlannedDateFrom(''); setPlannedDateTo(''); }
                setCurrentPage(1);
              }}
              className="px-3 py-2 bg-navy-950/80 border border-navy-700/80 rounded-xl text-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="ALL">All Dates</option>
              <option value="3DAYS">Next 3 Days (Critical)</option>
              <option value="7DAYS">Next 7 Days</option>
              <option value="OVERDUE">Overdue / Today</option>
            </select>

            {/* ── NEW: Advanced Filters Toggle ── */}
            <button
              onClick={() => setShowAdvancedFilters((v) => !v)}
              className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border font-semibold transition-all ${
                showAdvancedFilters || activeFilterCount > 0
                  ? 'bg-violet-600/30 border-violet-500/60 text-violet-200 hover:bg-violet-600/40'
                  : 'bg-navy-800 border-navy-700/80 text-slate-300 hover:bg-navy-700 hover:text-white'
              }`}
              title="Filter by Style & Planned Date range"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Style &amp; Date</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-violet-500 text-white text-[10px] font-extrabold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Request Trims Button */}
            {onRequestTrims && (
              <button
                onClick={() => onRequestTrims()}
                className="no-print inline-flex items-center space-x-1.5 px-3.5 py-2 bg-gradient-to-r from-cyan-600/30 to-blue-600/30 hover:from-cyan-600/40 hover:to-blue-600/40 text-cyan-200 border border-cyan-500/50 rounded-xl font-bold transition-all shadow-sm shadow-cyan-500/10"
                title="Create a new trims allocation request"
              >
                <Package className="w-3.5 h-3.5 text-cyan-300" />
                <span>Request Trims</span>
              </button>
            )}

            {/* Export Button */}
            <button
              onClick={exportToCSV}
              className="no-print inline-flex items-center space-x-1.5 px-3.5 py-2 bg-navy-800 hover:bg-navy-700 text-slate-200 border border-navy-700/80 rounded-xl font-semibold transition-all hover:text-white"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* ── NEW: Advanced Filters Panel ── */}
        {showAdvancedFilters && (
          <div className="p-4 bg-navy-950/70 border border-violet-500/30 rounded-2xl space-y-3">
            {/* Panel Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Tag className="w-3.5 h-3.5 text-violet-400" />
                <span className="text-xs font-bold text-violet-300 uppercase tracking-wider">Style &amp; Planned Date Filters</span>
              </div>
              {activeFilterCount > 0 && (
                <button
                  onClick={clearAdvancedFilters}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-300 bg-rose-950/50 border border-rose-500/30 hover:bg-rose-900/50 transition-colors"
                >
                  <X className="w-3 h-3" />
                  <span>Clear All ({activeFilterCount})</span>
                </button>
              )}
            </div>

            {/* Filter Controls Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Style Dropdown */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Style</label>
                <div className="relative">
                  <Tag className="w-3.5 h-3.5 text-violet-400/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={selectedStyle}
                    onChange={(e) => { setSelectedStyle(e.target.value); setCurrentPage(1); }}
                    className="w-full pl-9 pr-3 py-2.5 bg-navy-900/80 border border-navy-600/80 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all appearance-none"
                  >
                    <option value="ALL">All Styles ({availableStyles.length})</option>
                    {availableStyles.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                {selectedStyle !== 'ALL' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-violet-300 font-medium truncate max-w-[180px]">✓ {selectedStyle}</span>
                    <button onClick={() => { setSelectedStyle('ALL'); setCurrentPage(1); }} className="text-[10px] text-slate-400 hover:text-rose-300 transition-colors ml-1">Clear</button>
                  </div>
                )}
              </div>

              {/* Planned Date From */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Planned Date — From</label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={plannedDateFrom}
                    onChange={(e) => {
                      setPlannedDateFrom(e.target.value);
                      if (e.target.value) setDateFilter('ALL');
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-2.5 bg-navy-900/80 border border-navy-600/80 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all [color-scheme:dark]"
                  />
                </div>
                {plannedDateFrom && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-cyan-300 font-medium">From: {plannedDateFrom}</span>
                    <button onClick={() => { setPlannedDateFrom(''); setCurrentPage(1); }} className="text-[10px] text-slate-400 hover:text-rose-300 transition-colors">Clear</button>
                  </div>
                )}
              </div>

              {/* Planned Date To */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Planned Date — To</label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={plannedDateTo}
                    min={plannedDateFrom || undefined}
                    onChange={(e) => {
                      setPlannedDateTo(e.target.value);
                      if (e.target.value) setDateFilter('ALL');
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-3 py-2.5 bg-navy-900/80 border border-navy-600/80 rounded-xl text-xs font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-all [color-scheme:dark]"
                  />
                </div>
                {plannedDateTo && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-cyan-300 font-medium">To: {plannedDateTo}</span>
                    <button onClick={() => { setPlannedDateTo(''); setCurrentPage(1); }} className="text-[10px] text-slate-400 hover:text-rose-300 transition-colors">Clear</button>
                  </div>
                )}
              </div>
            </div>

            {/* Active filter badges */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-navy-700/50">
                {selectedStyle !== 'ALL' && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-violet-900/50 border border-violet-500/40 text-violet-200 text-[11px] font-medium">
                    <Tag className="w-3 h-3" />
                    <span>Style: {selectedStyle}</span>
                    <button onClick={() => { setSelectedStyle('ALL'); setCurrentPage(1); }} className="ml-0.5 hover:text-rose-300">×</button>
                  </span>
                )}
                {plannedDateFrom && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-cyan-900/40 border border-cyan-500/40 text-cyan-200 text-[11px] font-medium">
                    <Calendar className="w-3 h-3" />
                    <span>From: {plannedDateFrom}</span>
                    <button onClick={() => { setPlannedDateFrom(''); setCurrentPage(1); }} className="ml-0.5 hover:text-rose-300">×</button>
                  </span>
                )}
                {plannedDateTo && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-cyan-900/40 border border-cyan-500/40 text-cyan-200 text-[11px] font-medium">
                    <Calendar className="w-3 h-3" />
                    <span>To: {plannedDateTo}</span>
                    <button onClick={() => { setPlannedDateTo(''); setCurrentPage(1); }} className="ml-0.5 hover:text-rose-300">×</button>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Filter Summary & Total Counter */}
        <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
          <div>
            Showing <span className="font-bold text-white font-mono">{sortedItems.length}</span> matching lines
            {selectedStatusFilter !== 'ALL' && ` (Filtered: ${selectedStatusFilter})`}
            {selectedModule !== 'ALL' && ` (Module: ${selectedModule})`}
            {selectedStyle !== 'ALL' && ` (Style: ${selectedStyle})`}
            {dateFilter !== 'ALL' && ` (${dateFilter})`}
            {plannedDateFrom && ` (From: ${plannedDateFrom})`}
            {plannedDateTo && ` (To: ${plannedDateTo})`}
          </div>
          <div className="text-[11px] text-slate-400">
            Sorted by <span className="font-semibold text-cyan-300 uppercase">{sortField}</span> ({sortOrder})
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-navy-700/60 text-xs">
          <thead className="bg-navy-950/90 font-bold text-slate-300 uppercase tracking-wider text-[11px]">
            <tr>
              <th onClick={() => toggleSort('module')} className="py-3 px-4 text-left cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center space-x-1"><span>Module</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th onClick={() => toggleSort('soli')} className="py-3 px-4 text-left cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center space-x-1"><span>SO_LI Key</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th className="py-3 px-4 text-left">Customer / Style</th>
              <th onClick={() => toggleSort('date')} className="py-3 px-4 text-left cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center space-x-1"><span>Planned Date</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th onClick={() => toggleSort('qty')} className="py-3 px-4 text-right cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center justify-end space-x-1"><span>Sew Qty</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th onClick={() => toggleSort('knitwip')} className="py-3 px-4 text-center cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center justify-center space-x-1"><span>Knitting WIP Status</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th onClick={() => toggleSort('smwip')} className="py-3 px-4 text-center cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center justify-center space-x-1"><span>SM WIP (Supermarket)</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th className="py-3 px-4 text-center">Trims (RMW) Status</th>
              <th onClick={() => toggleSort('status')} className="py-3 px-4 text-center cursor-pointer hover:bg-navy-800/80 transition-colors">
                <div className="flex items-center justify-center space-x-1"><span>Overall Status</span><ArrowUpDown className="w-3 h-3 text-cyan-400/80" /></div>
              </th>
              <th className="py-3 px-4 text-right no-print">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-700/50 bg-navy-900/40">
            {paginatedItems.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-500">
                  No matching sewing requirements found for the selected filters.
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                const statusCfg = getStatusConfig(item.overallStatus);
                const isOverdue = item.diffDays <= 0;
                const isUrgentWindow = item.diffDays > 0 && item.diffDays <= 3;

                return (
                  <tr key={item.id} className="hover:bg-navy-800/60 transition-colors group">
                    {/* Module */}
                    <td className="py-3.5 px-4 font-bold text-white">
                      <button
                        onClick={() => onSelectModule(item.module)}
                        className="inline-flex items-center space-x-1 font-mono font-bold text-cyan-300 bg-navy-950/80 hover:bg-navy-800 border border-navy-700/80 px-2.5 py-1 rounded-lg transition-colors"
                      >
                        <span>{item.module}</span>
                      </button>
                    </td>

                    {/* SO_LI Key */}
                    <td className="py-3.5 px-4 font-mono font-bold text-white whitespace-nowrap">{item.so_li}</td>

                    {/* Customer / Style */}
                    <td className="py-3.5 px-4 text-slate-300">
                      <div className="font-semibold text-white truncate max-w-[180px]">{item.style || item.productType || '-'}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                        {item.customer && <span className="font-medium text-slate-300">{item.customer} · </span>}
                        {item.cw || item.productType || ''}
                      </div>
                    </td>

                    {/* Planned Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-white">{formatDate(item.plannedDate)}</div>
                      <div className="text-[11px]">
                        {isOverdue ? (
                          <span className="text-rose-400 font-bold">Today / Overdue</span>
                        ) : isUrgentWindow ? (
                          <span className="text-amber-400 font-bold">in {item.diffDays} day{item.diffDays === 1 ? '' : 's'}</span>
                        ) : (
                          <span className="text-slate-400">in {item.diffDays} days</span>
                        )}
                      </div>
                    </td>

                    {/* Sew Qty */}
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-white whitespace-nowrap">
                      {formatNumber(item.qtyNeeded)} pcs
                    </td>

                    {/* Knit WIP Status (Original Knitting WIP) */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {item.knitFound ? (
                        <div>
                          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                            item.knitReady ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40' : 'bg-rose-950/80 text-rose-300 border-rose-500/40'
                          }`}>
                            <span>{formatNumber(item.qtyNeeded)} / {formatNumber((item.knitQty && item.knitQty > 0) ? item.knitQty : (item.knitDetails?.knitQty && item.knitDetails.knitQty > 0) ? item.knitDetails.knitQty : (item.knitSmWip || 0))}</span>
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5">
                            {item.knitReady ? 'Knit Ready' : 'Fabric Shortage'}
                            {item.knitBalToQc !== undefined && item.knitBalToQc > 0 && (
                              <span className="text-cyan-400/90 ml-1.5 font-medium">• Bal QC: {formatNumber(item.knitBalToQc)}</span>
                            )}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-900 text-slate-500 border border-slate-800">Not in Knit WIP</span>
                      )}
                    </td>

                    {/* SM WIP (Supermarket) - Dedicated Column */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {item.knitFound ? (
                        <div>
                          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                            item.knitSmWip >= item.qtyNeeded
                              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 shadow-xs'
                              : item.knitSmWip > 0
                              ? 'bg-amber-950/80 text-amber-300 border-amber-500/40 shadow-xs'
                              : 'bg-rose-950/80 text-rose-300 border-rose-500/40 shadow-xs'
                          }`}>
                            <span>{formatNumber(item.knitSmWip)} pcs</span>
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5 font-medium">
                            {item.knitSmWip >= item.qtyNeeded ? (
                              <span className="text-emerald-400">✓ In Supermarket</span>
                            ) : item.knitSmWip > 0 ? (
                              <span className="text-amber-400">Short by {formatNumber(item.qtyNeeded - item.knitSmWip)}</span>
                            ) : (
                              <span className="text-rose-400">0 WIP Available</span>
                            )}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-900 text-slate-500 border border-slate-800">No SM WIP</span>
                      )}
                    </td>

                    {/* Trims Status */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {item.trimsFound ? (
                        <div>
                          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                            item.trimsReady ? 'bg-sky-950/80 text-sky-300 border-sky-500/40'
                              : item.trimsStatus === 'OK' && item.trimsPedDelayed ? 'bg-amber-950/80 text-amber-300 border-amber-500/40'
                              : 'bg-rose-950/80 text-rose-300 border-rose-500/40'
                          }`}>
                            <span>{item.trimsStatus || 'NO'}</span>
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5">
                            {item.trimsPed ? `PED: ${formatDate(item.trimsPed)}` : 'Trims Verified'}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-900 text-slate-500 border border-slate-800">No Trims Record</span>
                      )}
                    </td>

                    {/* Overall Status Badge */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-bold border shadow-xs ${statusCfg.badgeClass}`}>
                        <span>{statusCfg.label}</span>
                      </span>
                      {item.statusReason && (
                        <div title={item.statusReason} className="text-[10px] text-slate-400 truncate max-w-[150px] mx-auto mt-0.5">
                          {item.statusReason}
                        </div>
                      )}
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                      <div className="flex items-center justify-end space-x-1.5">
                        {onRequestTrims && (
                          <button
                            onClick={() => onRequestTrims(item)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-500/40 hover:border-cyan-400 transition-colors shadow-xs"
                            title={`Request Trims for ${item.so_li} (${item.module})`}
                          >
                            <Package className="w-3 h-3 text-cyan-400" />
                            <span>Req Trims</span>
                          </button>
                        )}
                        <button
                          onClick={() => onSelectModule(item.module)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
                          title="View module summary & pie charts"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-4 border-t border-navy-700/60 bg-navy-950/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
        <div>
          Showing page <span className="font-bold text-white font-mono">{currentPage}</span> of{' '}
          <span className="font-bold text-white font-mono">{totalPages}</span> ({sortedItems.length} total rows)
        </div>
        <div className="flex items-center space-x-1.5">
          <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="px-2.5 py-1.5 rounded-lg border border-navy-700/80 bg-navy-900 text-slate-300 hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors">First</button>
          <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-1.5 rounded-lg border border-navy-700/80 bg-navy-900 text-slate-300 hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 py-1 font-mono font-bold text-cyan-300">{currentPage} / {totalPages}</span>
          <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-1.5 rounded-lg border border-navy-700/80 bg-navy-900 text-slate-300 hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="px-2.5 py-1.5 rounded-lg border border-navy-700/80 bg-navy-900 text-slate-300 hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition-colors">Last</button>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { UploadCloud, RefreshCw, Database, Clock, Printer } from 'lucide-react';
import { isSupabaseConfigured, clearLocalDataset } from '@/lib/supabase';
import { formatDate } from '@/lib/utils';

interface NavbarProps {
  lastUpdated?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function Navbar({ lastUpdated, onRefresh, isRefreshing }: NavbarProps) {
  const [timeStr, setTimeStr] = useState<string>('');
  const [isDbOnline, setIsDbOnline] = useState<boolean>(false);

  useEffect(() => {
    setIsDbOnline(isSupabaseConfigured());
    const updateTime = () => {
      const now = new Date();
      setTimeStr(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleHardRefresh = () => {
    if (typeof window !== 'undefined') {
      clearLocalDataset();
      window.location.reload();
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-navy-700/80 bg-navy-950/90 backdrop-blur-md shadow-lg shadow-navy-950/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3">
            <Link href="/" className="flex items-center space-x-3 group">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" className="w-10 h-10">
                  <defs>
                    <linearGradient id="navBgGrad" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#0F2347" />
                      <stop offset="55%" stopColor="#0A1428" />
                      <stop offset="100%" stopColor="#050914" />
                    </linearGradient>
                    <linearGradient id="navLayerTop" x1="14" y1="13" x2="50" y2="30" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#67E8F9" />
                      <stop offset="100%" stopColor="#06B6D4" />
                    </linearGradient>
                    <linearGradient id="navLayerMid" x1="14" y1="26" x2="50" y2="42" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#2563EB" />
                    </linearGradient>
                    <linearGradient id="navBadgeGreen" x1="38" y1="36" x2="58" y2="56" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#34D399" />
                      <stop offset="100%" stopColor="#059669" />
                    </linearGradient>
                  </defs>
                  <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#navBgGrad)" stroke="#22D3EE" strokeOpacity="0.75" strokeWidth="2.5" />
                  <path d="M32 12L52 21.5L32 31L12 21.5L32 12Z" fill="url(#navLayerTop)" />
                  <path d="M12 31L32 40.5L52 31" stroke="url(#navLayerMid)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M12 41.5L32 51L37.5 48.3" stroke="#1D4ED8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="47" cy="46" r="12" fill="url(#navBadgeGreen)" stroke="#050914" strokeWidth="2.5" />
                  <path d="M41.8 46.2L45.3 49.7L52.6 42.3" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-extrabold text-white text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                    Sewing Readiness
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-950/80 text-cyan-300 border border-cyan-500/30">
                    Navy Edition
                  </span>
                </div>
                <p className="text-xs text-slate-400 hidden sm:block">
                  Knitting & Raw Material Warehouse (Trims) Tracker
                </p>
              </div>
            </Link>
          </div>

          {/* Right Status & Actions */}
          <div className="flex items-center space-x-3">
            {/* Live Clock */}
            <div className="hidden md:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-700/70 text-slate-300 text-xs font-mono">
              <Clock className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>{timeStr || '00:00:00 AM'}</span>
            </div>

            {/* Sync / Database Badge */}
            <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-700/70 text-slate-300 text-xs font-medium">
              <Database className={`w-3.5 h-3.5 ${isDbOnline ? 'text-emerald-400' : 'text-cyan-400'}`} />
              <span>{isDbOnline ? 'Database Connected' : 'Standalone Mode'}</span>
              <span className={`w-2 h-2 rounded-full ${isDbOnline ? 'bg-emerald-400 animate-ping' : 'bg-cyan-400'}`} />
            </div>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              title="Print Floor Readiness Summary"
              className="p-2 rounded-lg text-slate-300 hover:text-white bg-navy-900 hover:bg-navy-800 border border-navy-700/70 transition-colors no-print"
            >
              <Printer className="w-4 h-4 text-slate-400 hover:text-white" />
            </button>

            {/* Refresh / Re-Sync Button */}
            <button
              onClick={handleHardRefresh}
              title="Reset Cache & Refresh Data"
              className="p-2 rounded-lg text-slate-300 hover:text-white bg-navy-900 hover:bg-navy-800 border border-navy-700/70 transition-colors no-print group"
            >
              <RefreshCw className="w-4 h-4 text-cyan-400 group-hover:rotate-180 transition-transform duration-500" />
            </button>

            {/* Admin Upload Button */}
            <Link
              href="/upload"
              className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-600/30 transition-all border border-blue-400/30 hover:scale-[1.02] active:scale-[0.98] no-print"
            >
              <UploadCloud className="w-4 h-4 text-cyan-200" />
              <span>Admin Upload</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

'use client';

import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { ModuleSummary } from '@/lib/types';

interface ModuleRiskChartProps {
  moduleSummaries: ModuleSummary[];
  onSelectModule: (moduleName: string) => void;
}

function ModuleRiskTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl border border-navy-700 bg-navy-900/95 backdrop-blur-md p-3 shadow-xl text-xs min-w-[150px] text-slate-200">
        <div className="font-bold text-white border-b border-navy-700 pb-1 mb-1.5 flex justify-between">
          <span>Module {label}</span>
          <span className="text-cyan-300 font-mono">
            {payload.reduce((sum: number, p: any) => sum + (p.value || 0), 0)} plans
          </span>
        </div>
        <div className="space-y-1">
          {payload.map((entry: any) => (
            <div key={entry.name} className="flex items-center justify-between text-slate-300">
              <div className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                <span>{entry.name}:</span>
              </div>
              <span className="font-mono font-bold text-white">{entry.value}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 pt-1.5 border-t border-navy-700 text-[10px] text-cyan-400 font-bold text-center">
          Click bar to open module details
        </div>
      </div>
    );
  }
  return null;
}

export function ModuleRiskChart({ moduleSummaries, onSelectModule }: ModuleRiskChartProps) {
  // Include all modules
  const chartData = useMemo(
    () =>
      moduleSummaries.map((m) => ({
        name: m.module,
        Ready: m.readyCount,
        'At Risk': m.atRiskCount,
        'Not Ready': m.notReadyCount,
        Upcoming: m.upcomingCount,
        'No Data': m.noDataCount,
        total: m.totalItems,
      })),
    [moduleSummaries]
  );

  // Calculate dynamic width to prevent squishing bars (e.g., 40px per module, min 100%)
  const minChartWidth = Math.max(600, chartData.length * 40);

  return (
    <div className="bg-gradient-to-br from-navy-850 to-navy-900 rounded-3xl border border-navy-700/80 p-5 shadow-lg shadow-navy-950/40 flex flex-col justify-between backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-navy-700/60 pb-3">
        <div>
          <h3 className="text-sm font-bold text-white">Module Status Distribution</h3>
          <p className="text-xs text-slate-400">Readiness state per active sewing module</p>
        </div>
        <span className="text-xs text-cyan-400/80 font-medium">Click module to drill down</span>
      </div>

      <div className="h-64 mt-2 overflow-x-auto w-full custom-scrollbar">
        <div style={{ minWidth: `${minChartWidth}px`, height: '100%' }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} debounce={50}>
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              onClick={(e: any) => {
                if (e && e.activeLabel) {
                  onSelectModule(e.activeLabel);
                }
              }}
              className="cursor-pointer"
            >
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={{ stroke: '#1C2C5E' }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#1C2C5E' }} tickLine={false} />
              <Tooltip content={<ModuleRiskTooltip />} />
              <Legend
                verticalAlign="bottom"
                height={36}
                iconType="circle"
                iconSize={8}
                formatter={(value) => <span className="text-xs text-slate-300 font-medium mr-2">{value}</span>}
              />
              <Bar dataKey="Not Ready" stackId="a" fill="#f43f5e" radius={[0, 0, 0, 0]} />
              <Bar dataKey="At Risk" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Upcoming" stackId="a" fill="#38bdf8" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Ready" stackId="a" fill="#10b981" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeStats, computeLeagueStats, buildBankrollCurve,
  buildDrawdownCurve, THEORETICAL_CURVE,
} from '../utils/stats';
import type { LeagueStat } from '../types';

function fmtDollar(n: number) {
  if (!isFinite(n)) return '$0.00';
  return (n >= 0 ? '$' : '-$') + Math.abs(n).toFixed(2);
}
function fmtPct(n: number) {
  if (!isFinite(n)) return '0.0%';
  return (n * 100).toFixed(1) + '%';
}

const COLORS = ['#3b82f6', '#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6'];
const PIE_COLORS = { Won: '#10b981', Lost: '#ef4444', Pending: '#f59e0b', Skipped: '#6b7280' };

const tooltipStyle = {
  contentStyle: { background: '#0d1526', border: '1px solid rgba(124,58,237,0.2)', borderRadius: '12px', color: '#fff', fontSize: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.5)' },
  labelStyle: { color: '#94a3b8' },
};

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5">
      <h3 className="text-xs sm:text-sm font-semibold text-slate-300 mb-3 sm:mb-4">{title}</h3>
      {children}
    </div>
  );
}

function LeagueCard({ ls }: { ls: LeagueStat }) {
  return (
    <div className="glass-card rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-white">{ls.league}</span>
        <span className={`text-sm font-semibold ${ls.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
          {fmtDollar(ls.netProfit)}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Bets', String(ls.bets)],
          ['Win Rate', fmtPct(ls.winRate)],
          ['ROI Staked', fmtPct(ls.roiOnStaked)],
          ['Staked', fmtDollar(ls.totalStaked)],
          ['Avg Stake', fmtDollar(ls.avgStake)],
          ['Avg Fee', fmtDollar(ls.avgKalshiFee)],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
            <p className="text-xs font-medium text-slate-300">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function StatsDashboard() {
  const { bets, settings } = useApp();
  const [showLeagueTable, setShowLeagueTable] = useState(false);

  const stats = useMemo(() => computeStats(bets, settings.startingBankroll), [bets, settings.startingBankroll]);
  const leagueStats = useMemo(() => computeLeagueStats(bets, settings.startingBankroll), [bets, settings.startingBankroll]);
  const bankrollCurve = useMemo(() => buildBankrollCurve(bets, settings.startingBankroll), [bets, settings.startingBankroll]);
  const drawdownCurve = useMemo(() => buildDrawdownCurve(bets, settings.startingBankroll), [bets, settings.startingBankroll]);

  const actualVsTheory = useMemo(() => {
    const theoryMap = new Map(THEORETICAL_CURVE.map(p => [p.bets, p.bankroll]));
    const points = THEORETICAL_CURVE.map(p => ({
      bets: p.bets,
      theoretical: p.bankroll,
      actual: bankrollCurve.find(a => a.n === p.bets)?.bankroll ?? null,
    }));
    const lastActual = bankrollCurve[bankrollCurve.length - 1];
    if (lastActual && !theoryMap.has(lastActual.n)) {
      points.push({ bets: lastActual.n, theoretical: null as unknown as number, actual: lastActual.bankroll });
    }
    points.sort((a, b) => a.bets - b.bets);
    return points;
  }, [bankrollCurve]);

  const pieData = useMemo(() => {
    const counts: Record<string, number> = { Won: 0, Lost: 0, Pending: 0, Skipped: 0 };
    bets.forEach(b => { counts[b.status] = (counts[b.status] || 0) + 1; });
    return Object.entries(counts).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value }));
  }, [bets]);

  const feeCurve = useMemo(() => {
    const settled = bets.filter(b => b.status === 'Won' || b.status === 'Lost');
    let cum = 0;
    return [{ n: 0, fees: 0 }, ...settled.map((b, i) => ({ n: i + 1, fees: (cum += b.kalshiFee) }))];
  }, [bets]);

  const statCards = [
    { label: 'Starting BR', value: fmtDollar(settings.startingBankroll) },
    { label: 'Current BR', value: fmtDollar(stats.currentBankroll), colored: true, positive: stats.currentBankroll >= settings.startingBankroll },
    { label: 'Peak BR', value: fmtDollar(stats.peakBankroll) },
    { label: 'Net Profit', value: fmtDollar(stats.netProfit), colored: true, positive: stats.netProfit >= 0 },
    { label: 'Total ROI', value: fmtPct(stats.roiOnStarting), colored: true, positive: stats.roiOnStarting >= 0 },
    { label: 'Win Rate', value: fmtPct(stats.winRate) },
    { label: 'Total Bets', value: String(stats.totalBets) },
    { label: 'Pending', value: String(stats.pendingBets) },
    { label: 'Avg Stake', value: fmtDollar(stats.avgRealStake) },
    { label: 'Avg Price', value: stats.avgPrice.toFixed(3) },
    { label: 'Max Drawdown', value: fmtPct(stats.maxDrawdown), colored: true, positive: false },
    { label: 'Win Streak', value: String(stats.longestWinStreak) },
    { label: 'Lose Streak', value: String(stats.longestLoseStreak) },
  ];

  const recentBets = useMemo(
    () => [...bets].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    [bets]
  );

  // Compact tick formatter for small screens
  const dollarTick = (v: number) => `$${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)}`;
  const pctTick = (v: number) => `${(v * 100).toFixed(0)}%`;
  const chartHeight = 200;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">Stats Dashboard</h2>
        <p className="text-slate-400 text-sm mt-0.5">Performance analytics across all bets</p>
      </div>

      {/* Stat Cards — 2 col mobile, 3 col sm, 5 col lg */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
        {statCards.map(c => (
          <div key={c.label} className="glass-card rounded-xl px-3 py-2.5">
            <p className="text-[10px] sm:text-xs text-slate-500 mb-0.5 uppercase tracking-wider leading-tight">{c.label}</p>
            <p className={`text-sm sm:text-base font-bold leading-tight ${c.colored ? (c.positive ? 'text-emerald-400' : 'text-red-400') : 'text-white'}`}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {bets.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <p className="text-slate-400">No bets yet. Charts will appear once you start tracking.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {/* Bankroll Curve */}
          <ChartCard title="Actual Bankroll Curve">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Bankroll']} />
                <Line type="monotone" dataKey="bankroll" stroke="#7c3aed" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Actual vs Theoretical */}
          <ChartCard title="Actual vs Theoretical Growth">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={actualVsTheory} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="bets" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number | null) => v !== null ? [fmtDollar(v), ''] : ['—', '']} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                <Line type="monotone" dataKey="theoretical" stroke="#475569" strokeWidth={1.5} strokeDasharray="5 5" dot={false} name="Theoretical" connectNulls />
                <Line type="monotone" dataKey="actual" stroke="#7c3aed" strokeWidth={2.5} dot={false} name="Actual" connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Net Profit Over Time */}
          <ChartCard title="Net Profit Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Net Profit']} />
                <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Staked Volume Over Time */}
          <ChartCard title="Staked Volume Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Staked']} />
                <Line type="monotone" dataKey="staked" stroke="#3b82f6" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* ROI on Staked Over Time */}
          <ChartCard title="ROI on Staked Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'ROI on Staked']} />
                <Line type="monotone" dataKey="roiStaked" stroke="#a855f7" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* ROI on Starting BR Over Time */}
          <ChartCard title="ROI on Starting Bankroll Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={bankrollCurve} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'ROI on Starting']} />
                <Line type="monotone" dataKey="roiStarting" stroke="#7c3aed" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Fees Paid Over Time */}
          <ChartCard title="Fees Paid Over Time">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={feeCurve} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Cumulative Fees']} />
                <Line type="monotone" dataKey="fees" stroke="#ef4444" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Drawdown Chart */}
          <ChartCard title="Drawdown %">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <LineChart data={drawdownCurve} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="n" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={v => `${v.toFixed(0)}%`} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [`${v.toFixed(1)}%`, 'Drawdown']} />
                <Line type="monotone" dataKey="drawdown" stroke="#ef4444" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Bet Outcomes Pie */}
          <ChartCard title="Bet Outcomes">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {pieData.map(entry => (
                    <Cell key={entry.name} fill={PIE_COLORS[entry.name as keyof typeof PIE_COLORS] || '#6b7280'} />
                  ))}
                </Pie>
                <Tooltip {...tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Net Profit by League */}
          <ChartCard title="Net Profit by League">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={leagueStats} margin={{ left: -8, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="league" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={dollarTick} width={44} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtDollar(v), 'Net Profit']} />
                <Bar dataKey="netProfit" radius={[4, 4, 0, 0]}>
                  {leagueStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* ROI on Staked by League */}
          <ChartCard title="ROI on Staked by League">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={leagueStats} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="league" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'ROI on Staked']} />
                <Bar dataKey="roiOnStaked" radius={[4, 4, 0, 0]}>
                  {leagueStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Win Rate by League */}
          <ChartCard title="Win Rate by League">
            <ResponsiveContainer width="100%" height={chartHeight}>
              <BarChart data={leagueStats} margin={{ left: -4, right: 4, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="league" stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis stroke="#475569" tick={{ fill: '#94a3b8', fontSize: 10 }} tickFormatter={pctTick} domain={[0, 1]} width={36} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [fmtPct(v), 'Win Rate']} />
                <Bar dataKey="winRate" radius={[4, 4, 0, 0]}>
                  {leagueStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      {/* League Performance — mobile cards / desktop table */}
      {leagueStats.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowLeagueTable(v => !v)}
            className="w-full flex items-center justify-between px-5 py-4 border-b border-white/5 hover:bg-white/[0.02] transition"
          >
            <h3 className="text-sm font-semibold text-white">League Performance</h3>
            {showLeagueTable ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
          </button>
          {showLeagueTable && (
            <>
              {/* Mobile cards */}
              <div className="sm:hidden p-3 space-y-3">
                {leagueStats.map(ls => <LeagueCard key={ls.league} ls={ls} />)}
              </div>
              {/* Desktop table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      {['League','Bets','Wins','Losses','Win Rate','Total Staked','Net Profit','ROI Staked','ROI Start','Avg ROI/Bet','Avg Fee','Avg Stake','Avg Price'].map(h => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-slate-400 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {leagueStats.map(ls => (
                      <tr key={ls.league} className="border-b border-white/5 hover:bg-white/5">
                        <td className="px-3 py-3 text-white font-medium">{ls.league}</td>
                        <td className="px-3 py-3 text-slate-300">{ls.bets}</td>
                        <td className="px-3 py-3 text-emerald-400">{ls.wins}</td>
                        <td className="px-3 py-3 text-red-400">{ls.losses}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtPct(ls.winRate)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(ls.totalStaked)}</td>
                        <td className={`px-3 py-3 font-medium ${ls.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtDollar(ls.netProfit)}</td>
                        <td className={`px-3 py-3 ${ls.roiOnStaked >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(ls.roiOnStaked)}</td>
                        <td className={`px-3 py-3 ${ls.roiOnStarting >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(ls.roiOnStarting)}</td>
                        <td className={`px-3 py-3 ${ls.avgRoiPerBet >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{fmtPct(ls.avgRoiPerBet)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(ls.avgKalshiFee)}</td>
                        <td className="px-3 py-3 text-slate-300">{fmtDollar(ls.avgStake)}</td>
                        <td className="px-3 py-3 text-slate-300">{ls.avgPrice.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Recent Bets */}
      {bets.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/5">
            <h3 className="text-sm font-semibold text-white">Recent Bets (Last 10)</h3>
          </div>

          {/* Mobile: compact cards */}
          <div className="sm:hidden divide-y divide-white/5">
            {recentBets.map(bet => {
              const plColor = bet.profitLoss > 0 ? 'text-emerald-400' : bet.profitLoss < 0 ? 'text-red-400' : 'text-slate-400';
              const statusColor = bet.status === 'Won'
                ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
                : bet.status === 'Lost' ? 'text-red-400 bg-red-500/15 border-red-500/30'
                : bet.status === 'Pending' ? 'text-amber-400 bg-amber-500/15 border-amber-500/30'
                : 'text-slate-400 bg-slate-500/15 border-slate-500/30';
              return (
                <div key={bet.id} className="px-4 py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-slate-500 shrink-0">{bet.date}</span>
                      <span className="text-xs font-semibold text-blue-400 shrink-0">{bet.league}</span>
                    </div>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${statusColor}`}>
                      {bet.status}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-white truncate">{bet.match}</p>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-slate-400">Stake: <span className="text-slate-200">{fmtDollar(bet.realStake)}</span></span>
                    <span className="text-slate-400">P/L: <span className={`font-semibold ${plColor}`}>{fmtDollar(bet.profitLoss)}</span></span>
                    <span className="text-slate-400">ROI: <span className={plColor}>{fmtPct(bet.roiOnStake)}</span></span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Date','League','Match','Status','Real Stake','Payout','Fee','P/L','ROI'].map(h => (
                    <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-slate-400 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentBets.map(bet => {
                  const plColor = bet.profitLoss > 0 ? 'text-emerald-400' : bet.profitLoss < 0 ? 'text-red-400' : 'text-slate-400';
                  return (
                    <tr key={bet.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-3 py-3 text-slate-300">{bet.date}</td>
                      <td className="px-3 py-3 text-slate-300">{bet.league}</td>
                      <td className="px-3 py-3 text-white max-w-[140px] truncate">{bet.match}</td>
                      <td className="px-3 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium border ${
                          bet.status === 'Won' ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
                          : bet.status === 'Lost' ? 'text-red-400 bg-red-500/15 border-red-500/30'
                          : bet.status === 'Pending' ? 'text-amber-400 bg-amber-500/15 border-amber-500/30'
                          : 'text-slate-400 bg-slate-500/15 border-slate-500/30'
                        }`}>{bet.status}</span>
                      </td>
                      <td className="px-3 py-3 text-slate-300">{fmtDollar(bet.realStake)}</td>
                      <td className="px-3 py-3 text-slate-300">{fmtDollar(bet.payoutIfWin)}</td>
                      <td className="px-3 py-3 text-slate-300">{fmtDollar(bet.kalshiFee)}</td>
                      <td className={`px-3 py-3 font-medium ${plColor}`}>{fmtDollar(bet.profitLoss)}</td>
                      <td className={`px-3 py-3 ${plColor}`}>{fmtPct(bet.roiOnStake)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

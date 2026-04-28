import { useState, useMemo, useRef, useEffect } from 'react';
import { Trash2, CreditCard as Edit2, Check, X, Search, Filter, ChevronDown, ChevronRight, Trophy, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Bet, BetStatus } from '../types';
import { computeStats } from '../utils/stats';

function fmtDollar(n: number) {
  if (!isFinite(n)) return '$0.00';
  return (n >= 0 ? '$' : '-$') + Math.abs(n).toFixed(2);
}
function fmtPct(n: number) {
  if (!isFinite(n)) return '0.0%';
  return (n * 100).toFixed(1) + '%';
}

const STATUS_COLORS: Record<BetStatus, string> = {
  Pending: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
  Won: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
  Lost: 'text-red-400 bg-red-500/15 border-red-500/30',
  Skipped: 'text-slate-400 bg-slate-500/15 border-slate-500/30',
};

interface EditState {
  id: string;
  fields: Partial<Bet>;
}

function StatusBadge({ bet, onSettle }: { bet: Bet; onSettle: (id: string, status: 'Won' | 'Lost') => void }) {
  const [open, setOpen] = useState(false);
  const [confirmLost, setConfirmLost] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setConfirmLost(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (bet.status !== 'Pending') {
    return (
      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[bet.status]}`}>
        {bet.status}
      </span>
    );
  }

  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={() => { setOpen(v => !v); setConfirmLost(false); }}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border cursor-pointer transition-all ${STATUS_COLORS.Pending}`}
        style={{ boxShadow: open ? '0 0 0 2px rgba(245,158,11,0.3)' : undefined }}
        title="Click to settle"
      >
        Pending
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className="absolute left-0 top-full mt-1.5 z-50 rounded-xl overflow-hidden"
          style={{
            background: '#0d1526',
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px rgba(124,58,237,0.15)',
            minWidth: '160px',
          }}
        >
          {confirmLost ? (
            <div className="p-3 space-y-2">
              <p className="text-xs text-slate-300 font-medium">Mark as lost?</p>
              <div className="flex gap-2">
                <button
                  onClick={() => { onSettle(bet.id, 'Lost'); setOpen(false); setConfirmLost(false); }}
                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-red-400 bg-red-500/15 border border-red-500/25 hover:bg-red-500/25 transition"
                >
                  Confirm
                </button>
                <button
                  onClick={() => setConfirmLost(false)}
                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-slate-400 bg-white/8 hover:bg-white/12 transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                onClick={() => { onSettle(bet.id, 'Won'); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 transition text-left"
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                Mark as Won
              </button>
              <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)' }} />
              <button
                onClick={() => setConfirmLost(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-red-400 hover:bg-red-500/10 transition text-left"
              >
                <XCircle className="w-3.5 h-3.5 shrink-0" />
                Mark as Lost
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function DetailItem({ label, value, colored }: { label: string; value: string; colored?: 'positive' | 'negative' | 'neutral' }) {
  const color = colored === 'positive' ? 'text-emerald-400' : colored === 'negative' ? 'text-red-400' : 'text-white';
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] text-slate-500 uppercase tracking-wider">{label}</span>
      <span className={`text-sm font-medium ${color}`}>{value}</span>
    </div>
  );
}

function ExpandedDetails({ bet }: { bet: Bet }) {
  return (
    <div className="px-4 py-4 bg-white/[0.02] border-t border-white/5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-4">
        <DetailItem label="Fav-Draw Gap" value={fmtPct(bet.favDrawGap)} />
        <DetailItem label="EdgeScore" value={bet.edgeScore.toFixed(3)} />
        <DetailItem label="Price" value={bet.price.toFixed(3)} />
        <DetailItem label="Ideal Stake" value={fmtDollar(bet.idealStake)} />
        <DetailItem
          label="Gross Profit"
          value={fmtDollar(bet.grossProfitIfWin)}
          colored={bet.grossProfitIfWin > 0 ? 'positive' : 'neutral'}
        />
        <DetailItem label="Home YES" value={fmtPct(bet.homeYesProb)} />
        <DetailItem label="Draw YES" value={fmtPct(bet.drawYesProb)} />
        <DetailItem label="Away YES" value={fmtPct(bet.awayYesProb)} />
        <DetailItem label="Bet Side" value={bet.betSide || `NO on ${bet.weakestTeam}`} />
        <DetailItem label="Brake Active" value={bet.brakActive ? 'Yes' : 'No'} colored={bet.brakActive ? 'negative' : 'neutral'} />
        {bet.notes && (
          <div className="col-span-2 sm:col-span-3 lg:col-span-5 flex flex-col gap-0.5">
            <span className="text-[11px] text-slate-500 uppercase tracking-wider">Notes</span>
            <span className="text-sm text-slate-300">{bet.notes}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function EditPanel({ bet, onSave, onCancel, setEditField, ef }: {
  bet: Bet;
  onSave: () => void;
  onCancel: () => void;
  setEditField: <K extends keyof Bet>(k: K, v: Bet[K]) => void;
  ef: Partial<Bet>;
}) {
  return (
    <div className="px-4 py-4 space-y-4" style={{ background: 'rgba(124,58,237,0.04)', borderTop: '1px solid rgba(124,58,237,0.2)' }}>
      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#a78bfa' }}>Editing Bet</p>
      {/* Row 1: core fields */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div>
          <label className="label">Date</label>
          <input type="date" className="input-field w-full text-xs py-1.5" value={String(ef.date ?? '')} onChange={e => setEditField('date', e.target.value)} />
        </div>
        <div>
          <label className="label">League</label>
          <input className="input-field w-full text-xs py-1.5" value={String(ef.league ?? '')} onChange={e => setEditField('league', e.target.value)} />
        </div>
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <label className="label">Match</label>
          <input className="input-field w-full text-xs py-1.5" value={String(ef.match ?? '')} onChange={e => setEditField('match', e.target.value)} />
        </div>
        <div>
          <label className="label">Weakest</label>
          <input className="input-field w-full text-xs py-1.5" value={String(ef.weakestTeam ?? '')} onChange={e => setEditField('weakestTeam', e.target.value)} />
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input-field w-full text-xs py-1.5 appearance-none" value={String(ef.status ?? 'Pending')} onChange={e => setEditField('status', e.target.value as BetStatus)}>
            <option>Pending</option><option>Won</option><option>Lost</option><option>Skipped</option>
          </select>
        </div>
      </div>
      {/* Row 2: numeric fields */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div>
          <label className="label">No Prob</label>
          <input type="number" step="0.001" className="input-field w-full text-xs py-1.5" value={String(ef.noProb ?? '')} onChange={e => setEditField('noProb', parseFloat(e.target.value))} />
        </div>
        <div>
          <label className="label">F-D Gap</label>
          <input type="number" step="0.001" className="input-field w-full text-xs py-1.5" value={String(ef.favDrawGap ?? '')} onChange={e => setEditField('favDrawGap', parseFloat(e.target.value))} />
        </div>
        <div>
          <label className="label">EdgeScore</label>
          <input type="number" step="0.001" className="input-field w-full text-xs py-1.5" value={String(ef.edgeScore ?? '')} onChange={e => setEditField('edgeScore', parseFloat(e.target.value))} />
        </div>
        <div>
          <label className="label">Price</label>
          <input type="number" step="0.001" className="input-field w-full text-xs py-1.5" value={String(ef.price ?? '')} onChange={e => setEditField('price', parseFloat(e.target.value))} />
        </div>
        <div>
          <label className="label">Ideal Stake</label>
          <input type="number" step="0.01" className="input-field w-full text-xs py-1.5" value={String(ef.idealStake ?? '')} onChange={e => setEditField('idealStake', parseFloat(e.target.value))} />
        </div>
        <div>
          <label className="label">Real Stake</label>
          <input type="number" step="0.01" className="input-field w-full text-xs py-1.5" value={String(ef.realStake ?? '')} onChange={e => {
            const rs = parseFloat(e.target.value);
            setEditField('realStake', rs);
            const price = Number(ef.price) || 0;
            if (!isNaN(rs) && price > 0) setEditField('payoutIfWin', parseFloat((rs / price).toFixed(2)));
          }} />
        </div>
        <div>
          <label className="label">Payout if Win</label>
          <input type="number" step="0.01" className="input-field w-full text-xs py-1.5" value={String(ef.payoutIfWin ?? '')} onChange={e => setEditField('payoutIfWin', parseFloat(e.target.value))} />
        </div>
        <div>
          <label className="label">Kalshi Fee <span className="text-slate-600 font-normal normal-case text-[10px]">auto</span></label>
          <div className="input-field w-full text-xs py-1.5 text-slate-400 cursor-default" style={{ opacity: 0.7 }}>
            {fmtDollar(Math.max(0, (Number(ef.idealStake) || 0) - (Number(ef.realStake) || 0)))}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <label className="label">Notes</label>
          <input className="input-field w-full text-xs py-1.5" value={String(ef.notes ?? '')} onChange={e => setEditField('notes', e.target.value)} />
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={onSave} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold transition"
          style={{ background: 'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)', boxShadow: '0 2px 12px rgba(124,58,237,0.3)' }}>
          <Check className="w-3.5 h-3.5" /> Save Changes
        </button>
        <button onClick={onCancel} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 text-slate-400 hover:bg-white/15 text-xs font-semibold transition">
          <X className="w-3.5 h-3.5" /> Cancel
        </button>
      </div>
    </div>
  );
}

// Mobile card view for a single bet
function BetCard({ bet, onEdit, onDelete, onSettle, expanded, onToggleExpand }: {
  bet: Bet;
  onEdit: () => void;
  onDelete: () => void;
  onSettle: (id: string, status: 'Won' | 'Lost') => void;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const plColor = bet.profitLoss > 0 ? 'text-emerald-400' : bet.profitLoss < 0 ? 'text-red-400' : 'text-slate-400';
  const roiColor = bet.roiOnStake > 0 ? 'text-emerald-400' : bet.roiOnStake < 0 ? 'text-red-400' : 'text-slate-400';

  return (
    <div className="rounded-xl p-3 space-y-2"
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', boxShadow: '0 2px 12px rgba(0,0,0,0.25)' }}>
      <div className="space-y-2">
        {/* Top row: date, league, status */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-slate-500 shrink-0">{bet.date}</span>
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded shrink-0"
              style={{ background: 'linear-gradient(135deg, rgba(37,99,235,0.25) 0%, rgba(124,58,237,0.25) 100%)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.3)' }}>
              {bet.league}
            </span>
            <StatusBadge bet={bet} onSettle={onSettle} />
          </div>
          <div className="flex gap-1 shrink-0">
            <button onClick={onToggleExpand} className="p-1.5 rounded-lg transition" title="Details"
              style={expanded
                ? { background: 'linear-gradient(135deg, rgba(37,99,235,0.2) 0%, rgba(124,58,237,0.2) 100%)', color: '#a78bfa' }
                : { background: 'rgba(255,255,255,0.06)', color: '#64748b' }}>
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-90' : ''}`} />
            </button>
            <button onClick={onEdit} className="p-1.5 rounded-lg transition" title="Edit"
              style={{ background: 'rgba(124,58,237,0.12)', color: '#a78bfa' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(124,58,237,0.22)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(124,58,237,0.12)')}>
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={onDelete} className="p-1.5 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 transition" title="Delete">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {/* Match name */}
        <p className="text-sm font-medium text-white truncate">{bet.match}</p>
        {/* Key numbers */}
        <div className="grid grid-cols-4 gap-2">
          <div>
            <p className="text-[10px] text-slate-500 uppercase">No Prob</p>
            <p className="text-xs font-semibold text-white">{fmtPct(bet.noProb)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 uppercase">Stake</p>
            <p className="text-xs font-semibold text-white">{fmtDollar(bet.realStake)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 uppercase">P/L</p>
            <p className={`text-xs font-semibold ${plColor}`}>{fmtDollar(bet.profitLoss)}</p>
          </div>
          <div>
            <p className="text-[10px] text-slate-500 uppercase">ROI</p>
            <p className={`text-xs font-semibold ${roiColor}`}>{fmtPct(bet.roiOnStake)}</p>
          </div>
        </div>
      </div>
      {expanded && (
        <div className="pt-2 border-t mt-1" style={{ borderColor: 'rgba(124,58,237,0.15)' }}>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <DetailItem label="Payout" value={fmtDollar(bet.payoutIfWin)} />
            <DetailItem label="Fee" value={fmtDollar(bet.kalshiFee)} />
            <DetailItem label="Fav-Draw Gap" value={fmtPct(bet.favDrawGap)} />
            <DetailItem label="EdgeScore" value={bet.edgeScore.toFixed(3)} />
            <DetailItem label="Price" value={bet.price.toFixed(3)} />
            <DetailItem label="Ideal Stake" value={fmtDollar(bet.idealStake)} />
            <DetailItem label="Gross Profit" value={fmtDollar(bet.grossProfitIfWin)} colored={bet.grossProfitIfWin > 0 ? 'positive' : 'neutral'} />
            <DetailItem label="Weakest" value={bet.weakestTeam} />
            <DetailItem label="Home YES" value={fmtPct(bet.homeYesProb)} />
            <DetailItem label="Draw YES" value={fmtPct(bet.drawYesProb)} />
            <DetailItem label="Away YES" value={fmtPct(bet.awayYesProb)} />
            <DetailItem label="Brake" value={bet.brakActive ? 'Active' : 'Off'} colored={bet.brakActive ? 'negative' : 'neutral'} />
            {bet.notes && <DetailItem label="Notes" value={bet.notes} />}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BetSpreadsheet() {
  const { bets, settings, updateBet, deleteBet, clearBets } = useApp();
  const [search, setSearch] = useState('');
  const [filterLeague, setFilterLeague] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [editState, setEditState] = useState<EditState | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  function handleSettle(id: string, status: 'Won' | 'Lost') {
    updateBet(id, { status });
  }

  const stats = useMemo(() => computeStats(bets, settings.startingBankroll), [bets, settings.startingBankroll]);

  const leagues = useMemo(() => {
    const s = new Set(bets.map(b => b.league).filter(Boolean));
    return Array.from(s).sort();
  }, [bets]);

  const filtered = useMemo(() => {
    let list = [...bets];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(b =>
        b.match.toLowerCase().includes(q) ||
        b.league.toLowerCase().includes(q) ||
        b.homeTeam.toLowerCase().includes(q) ||
        b.awayTeam.toLowerCase().includes(q)
      );
    }
    if (filterLeague) list = list.filter(b => b.league === filterLeague);
    if (filterStatus) list = list.filter(b => b.status === filterStatus);
    list.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      return sortDir === 'desc' ? -cmp : cmp;
    });
    return list;
  }, [bets, search, filterLeague, filterStatus, sortDir]);

  function toggleExpand(id: string) {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function startEdit(bet: Bet) {
    setEditState({ id: bet.id, fields: { ...bet } });
    setExpandedIds(prev => { const n = new Set(prev); n.delete(bet.id); return n; });
  }

  function cancelEdit() { setEditState(null); }

  function setEditField<K extends keyof Bet>(key: K, val: Bet[K]) {
    if (!editState) return;
    setEditState(prev => prev ? { ...prev, fields: { ...prev.fields, [key]: val } } : null);
  }

  function saveEdit() {
    if (!editState) return;
    const f = editState.fields;
    updateBet(editState.id, {
      date: f.date,
      league: f.league,
      match: f.match,
      homeTeam: f.homeTeam,
      awayTeam: f.awayTeam,
      weakestTeam: f.weakestTeam,
      status: f.status as BetStatus,
      noProb: Number(f.noProb),
      favDrawGap: Number(f.favDrawGap),
      edgeScore: Number(f.edgeScore),
      price: Number(f.price),
      idealStake: Number(f.idealStake),
      realStake: Number(f.realStake),
      payoutIfWin: Number(f.payoutIfWin),
      kalshiFee: Number(f.kalshiFee),
      notes: f.notes,
      bankrollBefore: Number(f.bankrollBefore),
    });
    setEditState(null);
  }

  const summaryCards = [
    { label: 'Total Bets', value: String(stats.totalBets) },
    { label: 'Settled', value: String(stats.settledBets) },
    { label: 'Wins / Losses', value: `${stats.wins} / ${stats.losses}` },
    { label: 'Win Rate', value: fmtPct(stats.winRate) },
    { label: 'Current Bankroll', value: fmtDollar(stats.currentBankroll) },
    { label: 'Net Profit', value: fmtDollar(stats.netProfit), colored: true, positive: stats.netProfit >= 0 },
    { label: 'Staked Volume', value: fmtDollar(stats.totalStakedVolume) },
    { label: 'ROI on Staked', value: fmtPct(stats.roiOnStaked), colored: true, positive: stats.roiOnStaked >= 0 },
    { label: 'ROI on Starting', value: fmtPct(stats.roiOnStarting), colored: true, positive: stats.roiOnStarting >= 0 },
    { label: 'Avg ROI / Bet', value: fmtPct(stats.avgRoiPerBet), colored: true, positive: stats.avgRoiPerBet >= 0 },
    { label: 'Avg Ideal Stake', value: fmtDollar(stats.avgIdealStake) },
    { label: 'Avg Real Stake', value: fmtDollar(stats.avgRealStake) },
    { label: 'Biggest Win', value: fmtDollar(stats.biggestWin), colored: true, positive: true },
    { label: 'Biggest Loss', value: fmtDollar(Math.abs(stats.biggestLoss)), colored: stats.biggestLoss < 0, positive: false },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Bet Tracker</h2>
          <p className="text-slate-400 text-sm mt-0.5">Track and manage all your bets</p>
        </div>
        <button
          onClick={() => setShowClearConfirm(true)}
          className="px-3 py-1.5 rounded-xl text-xs font-medium text-red-400 border border-red-500/30 hover:bg-red-500/10 transition"
        >
          Clear All
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {summaryCards.map(c => (
          <div key={c.label} className="glass-card rounded-xl px-3 py-2.5">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">{c.label}</p>
            <p className={`text-sm font-bold ${c.colored ? (c.positive ? 'text-emerald-400' : 'text-red-400') : 'text-white'}`}>
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            className="input-field pl-8 py-2 text-xs w-full"
            placeholder="Search bets..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <select
            className="input-field pl-8 pr-7 py-2 text-xs appearance-none"
            value={filterLeague}
            onChange={e => setFilterLeague(e.target.value)}
          >
            <option value="">All Leagues</option>
            {leagues.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
        </div>
        <div className="relative">
          <select
            className="input-field px-3 pr-7 py-2 text-xs appearance-none"
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Won">Won</option>
            <option value="Lost">Lost</option>
            <option value="Skipped">Skipped</option>
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" />
        </div>
        <button
          onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
          className="input-field px-3 py-2 text-xs flex items-center gap-1"
        >
          Date {sortDir === 'desc' ? '↓' : '↑'}
        </button>
      </div>

      {/* Empty state */}
      {bets.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <p className="text-slate-400">No bets saved yet. Use the calculator to add your first bet.</p>
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap w-[90px]">Date</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[56px]">Lgue</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Match</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[62px]">Weak</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[80px]">Status</th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[68px]">No%</th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[68px]">Stake</th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[72px]">Payout</th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[58px]">Fee</th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[76px]">P/L</th>
                  <th className="px-3 py-2.5 text-right text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[64px]">ROI</th>
                  <th className="px-3 py-2.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider w-[80px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-8 text-center text-slate-500 text-sm">No bets match your filters.</td>
                  </tr>
                ) : filtered.map(bet => {
                  const isEditing = editState?.id === bet.id;
                  const isExpanded = expandedIds.has(bet.id);
                  const plColor = bet.profitLoss > 0 ? 'text-emerald-400' : bet.profitLoss < 0 ? 'text-red-400' : 'text-slate-400';
                  const roiColor = bet.roiOnStake > 0 ? 'text-emerald-400' : bet.roiOnStake < 0 ? 'text-red-400' : 'text-slate-400';

                  return (
                    <>
                      <tr
                        key={`row-${bet.id}`}
                        className={`border-b border-white/5 transition-colors ${isEditing ? 'bg-blue-500/5' : 'hover:bg-white/[0.02]'}`}
                      >
                        <td className="px-3 py-2.5 text-xs text-slate-400 whitespace-nowrap">{bet.date}</td>
                        <td className="px-3 py-2.5">
                          <span className="text-xs font-semibold" style={{ color: '#a78bfa' }}>{bet.league}</span>
                        </td>
                        <td className="px-3 py-2.5 max-w-0">
                          <p className="text-xs font-medium text-white truncate" title={bet.match}>{bet.match}</p>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-400 whitespace-nowrap">{bet.weakestTeam}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge bet={bet} onSettle={handleSettle} />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-300 text-right whitespace-nowrap">{fmtPct(bet.noProb)}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-300 text-right whitespace-nowrap">{fmtDollar(bet.realStake)}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-300 text-right whitespace-nowrap">{fmtDollar(bet.payoutIfWin)}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-400 text-right whitespace-nowrap">{fmtDollar(bet.kalshiFee)}</td>
                        <td className={`px-3 py-2.5 text-xs text-right whitespace-nowrap font-semibold ${plColor}`}>{fmtDollar(bet.profitLoss)}</td>
                        <td className={`px-3 py-2.5 text-xs text-right whitespace-nowrap ${roiColor}`}>{fmtPct(bet.roiOnStake)}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => toggleExpand(bet.id)}
                              className="p-1.5 rounded-lg transition"
                              title="Details"
                              style={isExpanded
                                ? { background: 'linear-gradient(135deg, rgba(37,99,235,0.2) 0%, rgba(124,58,237,0.2) 100%)', color: '#a78bfa' }
                                : { background: 'rgba(255,255,255,0.06)', color: '#64748b' }}
                            >
                              <ChevronRight className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                            </button>
                            <button
                              onClick={() => startEdit(bet)}
                              className="p-1.5 rounded-lg transition"
                              title="Edit"
                              style={{ background: 'rgba(124,58,237,0.12)', color: '#a78bfa' }}
                              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(124,58,237,0.22)')}
                              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(124,58,237,0.12)')}
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => deleteBet(bet.id)}
                              className="p-1.5 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 transition"
                              title="Delete"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded details row */}
                      {isExpanded && !isEditing && (
                        <tr key={`detail-${bet.id}`} className="border-b border-white/5">
                          <td colSpan={12} className="p-0">
                            <ExpandedDetails bet={bet} />
                          </td>
                        </tr>
                      )}

                      {/* Edit panel row */}
                      {isEditing && editState && (
                        <tr key={`edit-${bet.id}`} className="border-b border-white/5">
                          <td colSpan={12} className="p-0">
                            <EditPanel
                              bet={bet}
                              ef={editState.fields}
                              onSave={saveEdit}
                              onCancel={cancelEdit}
                              setEditField={setEditField}
                            />
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="sm:hidden p-3 space-y-3">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-slate-500 text-sm">No bets match your filters.</p>
            ) : filtered.map(bet => {
              const isEditing = editState?.id === bet.id;
              const isExpanded = expandedIds.has(bet.id);

              return (
                <div key={bet.id}>
                  {isEditing && editState ? (
                    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(124,58,237,0.2)' }}>
                      <EditPanel
                        bet={bet}
                        ef={editState.fields}
                        onSave={saveEdit}
                        onCancel={cancelEdit}
                        setEditField={setEditField}
                      />
                    </div>
                  ) : (
                    <BetCard
                      bet={bet}
                      expanded={isExpanded}
                      onToggleExpand={() => toggleExpand(bet.id)}
                      onEdit={() => startEdit(bet)}
                      onDelete={() => deleteBet(bet.id)}
                      onSettle={handleSettle}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="glass-card rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="text-lg font-semibold text-white">Clear All Bets?</h3>
            <p className="text-slate-400 text-sm">This will permanently delete all saved bets. This action cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setShowClearConfirm(false)} className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition">Cancel</button>
              <button onClick={() => { clearBets(); setShowClearConfirm(false); }} className="flex-1 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-400 text-sm font-medium border border-red-500/30 transition">Delete All</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

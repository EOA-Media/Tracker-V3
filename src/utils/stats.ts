import type { Bet, LeagueStat } from '../types';

// Sort bets oldest-first for chronological calculations.
// Priority: createdAt ISO string > date string > id lexicographic
function sortChronological(bets: Bet[]): Bet[] {
  return [...bets].sort((a, b) => {
    const ca = a.createdAt ?? a.date ?? a.id;
    const cb = b.createdAt ?? b.date ?? b.id;
    return ca < cb ? -1 : ca > cb ? 1 : 0;
  });
}

export interface SummaryStats {
  totalBets: number;
  settledBets: number;
  wins: number;
  losses: number;
  winRate: number;
  currentBankroll: number;
  netProfit: number;
  totalStakedVolume: number;
  roiOnStaked: number;
  roiOnStarting: number;
  avgRoiPerBet: number;
  avgIdealStake: number;
  avgRealStake: number;
  biggestWin: number;
  biggestLoss: number;
  pendingBets: number;
  avgPrice: number;
  maxDrawdown: number;
  longestWinStreak: number;
  longestLoseStreak: number;
  peakBankroll: number;
}

export function computeStats(bets: Bet[], startingBankroll: number): SummaryStats {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const wins = settled.filter(b => b.status === 'Won');
  const losses = settled.filter(b => b.status === 'Lost');

  const netProfit = settled.reduce((sum, b) => sum + b.profitLoss, 0);
  const currentBankroll = startingBankroll + netProfit;

  const totalStakedVolume = settled.reduce((sum, b) => sum + b.idealStake, 0);
  const roiOnStaked = totalStakedVolume > 0 ? netProfit / totalStakedVolume : 0;
  const roiOnStarting = startingBankroll > 0 ? netProfit / startingBankroll : 0;

  const betRois = settled.filter(b => b.idealStake > 0).map(b => b.profitLoss / b.idealStake);
  const avgRoiPerBet = betRois.length > 0 ? betRois.reduce((a, b) => a + b, 0) / betRois.length : 0;

  const settledWithStake = settled.filter(b => b.idealStake > 0);
  const avgIdealStake = settledWithStake.length > 0
    ? settledWithStake.reduce((s, b) => s + b.idealStake, 0) / settledWithStake.length
    : 0;
  const avgRealStake = settledWithStake.length > 0
    ? settledWithStake.reduce((s, b) => s + b.realStake, 0) / settledWithStake.length
    : 0;

  const winPLs = wins.map(b => b.profitLoss);
  const lossPLs = losses.map(b => b.profitLoss);
  const biggestWin = winPLs.length > 0 ? Math.max(...winPLs) : 0;
  const biggestLoss = lossPLs.length > 0 ? Math.min(...lossPLs) : 0;

  const avgPrice = settled.length > 0
    ? settled.reduce((s, b) => s + b.price, 0) / settled.length
    : 0;

  // Drawdown and streaks from settled bets in order
  let peak = startingBankroll;
  let running = startingBankroll;
  let maxDD = 0;
  let curWin = 0, maxWin = 0, curLose = 0, maxLose = 0;
  let peakBR = startingBankroll;

  for (const b of settled) {
    running += b.profitLoss;
    if (running > peak) peak = running;
    if (running > peakBR) peakBR = running;
    const dd = peak > 0 ? (peak - running) / peak : 0;
    if (dd > maxDD) maxDD = dd;

    if (b.status === 'Won') {
      curWin++;
      curLose = 0;
      if (curWin > maxWin) maxWin = curWin;
    } else {
      curLose++;
      curWin = 0;
      if (curLose > maxLose) maxLose = curLose;
    }
  }

  return {
    totalBets: bets.length,
    settledBets: settled.length,
    wins: wins.length,
    losses: losses.length,
    winRate: settled.length > 0 ? wins.length / settled.length : 0,
    currentBankroll,
    netProfit,
    totalStakedVolume,
    roiOnStaked,
    roiOnStarting,
    avgRoiPerBet,
    avgIdealStake,
    avgRealStake,
    biggestWin,
    biggestLoss,
    pendingBets: bets.filter(b => b.status === 'Pending').length,
    avgPrice,
    maxDrawdown: maxDD,
    longestWinStreak: maxWin,
    longestLoseStreak: maxLose,
    peakBankroll: peakBR,
  };
}

export function computeLeagueStats(bets: Bet[], startingBankroll: number): LeagueStat[] {
  const map = new Map<string, Bet[]>();
  for (const b of bets) {
    if (!map.has(b.league)) map.set(b.league, []);
    map.get(b.league)!.push(b);
  }

  const result: LeagueStat[] = [];
  for (const [league, lb] of map) {
    const settled = lb.filter(b => b.status === 'Won' || b.status === 'Lost');
    const wins = settled.filter(b => b.status === 'Won').length;
    const losses = settled.filter(b => b.status === 'Lost').length;
    const totalStaked = settled.reduce((s, b) => s + b.idealStake, 0);
    const netProfit = settled.reduce((s, b) => s + b.profitLoss, 0);
    const roiOnStaked = totalStaked > 0 ? netProfit / totalStaked : 0;
    const roiOnStarting = startingBankroll > 0 ? netProfit / startingBankroll : 0;
    const betRois = settled.filter(b => b.idealStake > 0).map(b => b.profitLoss / b.idealStake);
    const avgRoiPerBet = betRois.length > 0 ? betRois.reduce((a, b) => a + b, 0) / betRois.length : 0;
    const avgKalshiFee = settled.length > 0 ? settled.reduce((s, b) => s + b.kalshiFee, 0) / settled.length : 0;
    const avgStake = settled.length > 0 ? totalStaked / settled.length : 0;
    const avgPrice = settled.length > 0 ? settled.reduce((s, b) => s + b.price, 0) / settled.length : 0;

    result.push({
      league,
      bets: lb.length,
      wins,
      losses,
      winRate: settled.length > 0 ? wins / settled.length : 0,
      totalStaked,
      netProfit,
      roiOnStaked,
      roiOnStarting,
      avgRoiPerBet,
      avgKalshiFee,
      avgStake,
      avgPrice,
    });
  }

  return result.sort((a, b) => b.bets - a.bets);
}

export function buildBankrollCurve(bets: Bet[], startingBankroll: number) {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const points: { n: number; bankroll: number; profit: number; staked: number; roiStaked: number; roiStarting: number }[] = [
    { n: 0, bankroll: startingBankroll, profit: 0, staked: 0, roiStaked: 0, roiStarting: 0 },
  ];
  let cumProfit = 0;
  let cumStaked = 0;
  for (let i = 0; i < settled.length; i++) {
    cumProfit += settled[i].profitLoss;
    cumStaked += settled[i].idealStake;
    points.push({
      n: i + 1,
      bankroll: startingBankroll + cumProfit,
      profit: cumProfit,
      staked: cumStaked,
      roiStaked: cumStaked > 0 ? cumProfit / cumStaked : 0,  // cumStaked = sum of idealStakes
      roiStarting: startingBankroll > 0 ? cumProfit / startingBankroll : 0,
    });
  }
  return points;
}

export function buildDrawdownCurve(bets: Bet[], startingBankroll: number) {
  const settled = sortChronological(bets.filter(b => b.status === 'Won' || b.status === 'Lost'));
  const points: { n: number; drawdown: number }[] = [{ n: 0, drawdown: 0 }];
  let peak = startingBankroll;
  let running = startingBankroll;
  for (let i = 0; i < settled.length; i++) {
    running += settled[i].profitLoss;
    if (running > peak) peak = running;
    const dd = peak > 0 ? (peak - running) / peak * 100 : 0;
    points.push({ n: i + 1, drawdown: -dd });
  }
  return points;
}

export const THEORETICAL_CURVE = [
  { bets: 0, bankroll: 50 },
  { bets: 20, bankroll: 63.40 },
  { bets: 50, bankroll: 88.10 },
  { bets: 100, bankroll: 142.60 },
  { bets: 200, bankroll: 281.90 },
  { bets: 300, bankroll: 445.30 },
  { bets: 500, bankroll: 812.70 },
  { bets: 750, bankroll: 1420.80 },
  { bets: 1000, bankroll: 2210.50 },
];

export const INVESTMENT_MINUTES_PER_10000_KRW = 30;
export const TREE_INVESTMENT_CAP_PERCENT = 20;
export const FLOWER_INVESTMENT_CAP_PERCENT = 30;

export interface ComputeProgressWithInvestmentInput {
  loggedMinutes: number | null | undefined;
  bonusAmount: number | null | undefined;
  targetHours: number | null | undefined;
  capPercent: number;
}

export interface ComputeProgressWithInvestmentResult {
  totalProgress: number;
  timeProgress: number;
  investmentProgress: number;
  investmentMinutes: number;
  capPercent: number;
}

export function computeProgressWithInvestment({
  loggedMinutes,
  bonusAmount,
  targetHours,
  capPercent,
}: ComputeProgressWithInvestmentInput): ComputeProgressWithInvestmentResult {
  const targetMinutes = Math.max(0, Number(targetHours || 0) * 60);
  if (targetMinutes <= 0) {
    return {
      timeProgress: 0,
      investmentProgress: 0,
      investmentMinutes: 0,
      totalProgress: 0,
      capPercent,
    };
  }

  const safeMinutes = Math.max(0, Number(loggedMinutes || 0));
  const safeAmount = Math.max(0, Number(bonusAmount || 0));
  const investmentMinutes = (safeAmount * INVESTMENT_MINUTES_PER_10000_KRW) / 10000;

  const rawTimeProgress = (safeMinutes / targetMinutes) * 100;
  const rawInvestmentProgress = (investmentMinutes / targetMinutes) * 100;

  const timeProgress = Math.min(100, Math.round(rawTimeProgress));
  const investmentProgress = Math.min(capPercent, Math.round(rawInvestmentProgress));
  const totalProgress = Math.min(100, timeProgress + investmentProgress);

  return {
    totalProgress,
    timeProgress,
    investmentProgress,
    investmentMinutes,
    capPercent,
  };
}

import { AuthenticatedUser } from './auth.types';

export const canViewFinanceData = (user: AuthenticatedUser): boolean =>
  user.canViewFinance;

export const redactFinanceData = <T extends Record<string, unknown>>(
  data: T,
  user: AuthenticatedUser,
): T => {
  if (canViewFinanceData(user)) {
    return data;
  }

  const redacted = { ...data };
  delete redacted.dailyRate;
  delete redacted.amount;
  delete redacted.totalAmount;
  delete redacted.estimatedAmount;
  return redacted;
};

import { SetMetadata } from '@nestjs/common';

export const CAN_VIEW_FINANCE_KEY = 'canViewFinance';
export const CanViewFinance = () => SetMetadata(CAN_VIEW_FINANCE_KEY, true);

// report — report aggregation row types

export interface RevenueSummary {
  total: number;
  online: number;
  walkin: number;
  count: number;
}

export interface OnlineVsWalkinRow {
  channel: 'online' | 'walkin';
  count: number;
}

export interface PaymentMethodRow {
  paymentMethod: string | null;
  count: number;
}

export interface CourtUtilizationRow {
  courtId: number;
  courtName: string;
  count: number;
}

export interface DailySalesRow {
  date: string;
  total: number;
  count: number;
}

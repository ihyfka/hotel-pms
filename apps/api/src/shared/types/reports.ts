import type { PaymentMethod } from "./payments.js";

export interface ShiftPaymentBreakdown {
  method: PaymentMethod;
  count: number;
  total: string;
}

export interface ShiftHandoverNote {
  id: string;
  shiftDate: string;
  shiftName: string;
  submittedBy: string;
  submittedByName?: string;
  notes: string;
  createdAt: string;
}

/**
 * Strictly scoped for frontdesk handover — excludes ADR, RevPAR,
 * occupancy trends, and total property revenue.
 */
export interface ShiftSummaryReport {
  date: string;
  shiftName: string;
  staffName: string;
  staffWorkerId: string;
  checkInsCompleted: number;
  checkOutsCompleted: number;
  inHouseCount: number;
  pendingArrivalsCount: number;
  pendingDeparturesCount: number;
  openHighSeverityIssuesCount: number;
  shiftPaymentsByMethod: ShiftPaymentBreakdown[];
  shiftTotalCollected: string;
  handoverNotes: ShiftHandoverNote[];
}

export interface ExecutiveReport {
  date: string;
  totalRooms: number;
  occupiedRooms: number;
  occupancyRate: number;
  totalRevenue: string;
  adr: string;
  revPar: string;
  revenueByTier: {
    code: string;
    name: string;
    revenue: string;
    reservationsCount: number;
  }[];
  dailyOccupancyTrend: {
    date: string;
    occupiedRooms: number;
    occupancyRate: number;
    revenue: string;
  }[];
  arrivalsToday: number;
  departuresToday: number;
  noShowsToday: number;
  unresolvedPaymentIssuesCount: number;
}

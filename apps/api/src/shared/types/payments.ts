export type PaymentMethod = "bachs" | "card" | "cash" | "transfer" | "other";
export type PaymentStatus = "pending" | "succeeded" | "failed" | "refunded";

export interface Payment {
  id: string;
  hotelId: string;
  reservationId: string;
  method: PaymentMethod;
  amount: string;
  status: PaymentStatus;
  providerReference: string;
  providerEventId: string | null;
  checkoutUrl: string | null;
  paidAt: string | null;
  recordedBy: string | null;
  notes: string | null;
  createdAt: string;
}

export interface BachsCheckoutSession {
  payment: Payment;
  checkoutUrl: string;
  expiresAt: string;
}

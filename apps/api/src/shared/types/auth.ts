import type { AccountStatus, StaffRole } from "./common.js";

export interface StaffUser {
  id: string;
  hotelId: string;
  workerId: string;
  email: string;
  name: string;
  role: StaffRole;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvite {
  id: string;
  hotelId: string;
  userId: string;
  workerId: string;
  email: string;
  name: string;
  role: StaffRole;
  status: "pending" | "accepted" | "expired" | "revoked";
  invitedBy: string;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface AuthSessionResponse {
  token: string;
  user: StaffUser;
}

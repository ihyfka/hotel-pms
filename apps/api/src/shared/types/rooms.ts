export type RoomTierCode = "standard" | "deluxe";
export type HousekeepingStatus = "clean" | "dirty" | "in_progress";
export type OccupancyStatus = "vacant" | "occupied";

export interface RoomTier {
  id: string;
  hotelId: string;
  code: RoomTierCode;
  name: string;
  description: string;
  basePrice: string;
  capacity: number;
  physicalRoomCount: number;
  overbookingAllowance: number;
  amenities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RoomActiveReservationSummary {
  reservationId: string;
  reservationNumber: string;
  guestName: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
}

export interface Room {
  id: string;
  hotelId: string;
  roomNumber: string;
  roomTypeId: string;
  roomTypeCode?: RoomTierCode;
  roomTypeName?: string;
  basePrice?: string;
  floor: number;
  housekeeping: HousekeepingStatus;
  occupancy: OccupancyStatus;
  isBlocked: boolean;
  outOfOrder: boolean;
  openIssuesCount: number;
  activeReservation?: RoomActiveReservationSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface TierAvailability {
  roomTypeId: string;
  code: RoomTierCode;
  name: string;
  description: string;
  basePrice: string;
  capacity: number;
  amenities: string[];
  physicalRoomCount: number;
  availableCount: number;
  nights: number;
  totalAmount: string;
}

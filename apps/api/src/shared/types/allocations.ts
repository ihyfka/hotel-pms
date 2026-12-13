export interface RoomAllocation {
  id: string;
  hotelId: string;
  reservationId: string;
  roomId: string;
  roomNumber?: string;
  assignedRangeStart: string;
  assignedRangeEnd: string;
  assignedBy: string | null;
  assignedAt: string;
  releasedAt: string | null;
  releasedBy: string | null;
  notes: string | null;
}

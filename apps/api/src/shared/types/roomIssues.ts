export type RoomIssueType = "maintenance" | "housekeeping" | "other";
export type RoomIssueSeverity = "low" | "medium" | "high";
export type RoomIssueStatus = "open" | "resolved" | "cancelled";

export interface RoomIssue {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber?: string;
  type: RoomIssueType;
  severity: RoomIssueSeverity;
  description: string;
  status: RoomIssueStatus;
  reportedBy: string | null;
  reportedByName?: string | null;
  reportedAt: string;
  resolvedBy: string | null;
  resolvedByName?: string | null;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

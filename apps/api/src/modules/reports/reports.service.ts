import { reportsRepository, ReportsRepository } from "./reports.repository.js";
import type { CreateShiftHandoverNoteInput } from "../../shared/validations/index.js";

export class ReportsService {
  constructor(private readonly repo: ReportsRepository = reportsRepository) {}

  private resolveDate(dateParam?: string): string {
    return dateParam || new Date().toISOString().slice(0, 10);
  }

  async getShiftSummary(
    hotelId: string,
    dateParam: string | undefined,
    shiftName: string | undefined,
    staff: { id: string; name: string; workerId: string },
  ) {
    return this.repo.getShiftSummary(
      hotelId,
      this.resolveDate(dateParam),
      shiftName || "Day Shift",
      staff,
    );
  }

  async addShiftHandoverNote(
    hotelId: string,
    input: CreateShiftHandoverNoteInput,
    actorId: string,
  ) {
    return this.repo.addShiftHandoverNote(hotelId, {
      shiftDate: this.resolveDate(input.shiftDate),
      shiftName: input.shiftName,
      submittedBy: actorId,
      notes: input.notes,
    });
  }

  async getExecutiveReport(hotelId: string, dateParam?: string) {
    return this.repo.getExecutiveReport(hotelId, this.resolveDate(dateParam));
  }
}

export const reportsService = new ReportsService();

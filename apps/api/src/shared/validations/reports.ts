import { z } from "zod";

export const queryReportDateSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
    .optional(),
  shiftName: z.string().trim().max(40).optional(),
});

export const createShiftHandoverNoteSchema = z.object({
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  shiftName: z.string().trim().min(2).max(40).default("Day Shift"),
  notes: z.string().trim().min(3).max(2000),
});

export type QueryReportDateInput = z.infer<typeof queryReportDateSchema>;
export type CreateShiftHandoverNoteInput = z.infer<typeof createShiftHandoverNoteSchema>;

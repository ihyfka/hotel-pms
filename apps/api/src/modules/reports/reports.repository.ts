import { query } from "../../config/database.js";
import { addMoney, formatMoney } from "../../shared/utils/money.js";
import type {
  ExecutiveReport,
  PaymentMethod,
  ShiftHandoverNote,
  ShiftPaymentBreakdown,
  ShiftSummaryReport,
} from "../../shared/types/index.js";

export class ReportsRepository {
  async getShiftSummary(
    hotelId: string,
    date: string,
    shiftName: string,
    staff: { id: string; name: string; workerId: string },
  ): Promise<ShiftSummaryReport> {
    const [opsRes, payRes, issuesRes, notesRes] = await Promise.all([
      query<{
        checkInsCompleted: string;
        checkOutsCompleted: string;
        inHouseCount: string;
        pendingArrivalsCount: string;
        pendingDeparturesCount: string;
      }>(
        `SELECT
          COUNT(*) FILTER (WHERE DATE("checkedInAt") = $2::date)::int AS "checkInsCompleted",
          COUNT(*) FILTER (WHERE DATE("checkedOutAt") = $2::date)::int AS "checkOutsCompleted",
          COUNT(*) FILTER (WHERE status = 'checked_in')::int AS "inHouseCount",
          COUNT(*) FILTER (WHERE status = 'confirmed' AND "checkInDate" = $2::date)::int AS "pendingArrivalsCount",
          COUNT(*) FILTER (WHERE status = 'checked_in' AND "checkOutDate" = $2::date)::int AS "pendingDeparturesCount"
         FROM reservations
         WHERE "hotelId" = $1`,
        [hotelId, date],
      ),
      query<{ method: PaymentMethod; count: string; total: string }>(
        `SELECT method, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::numeric(12,2) AS total
         FROM payments
         WHERE "hotelId" = $1
           AND status = 'succeeded'
           AND DATE(COALESCE("paidAt", "createdAt")) = $2::date
           AND ("recordedBy" = $3 OR "recordedBy" IS NULL)
         GROUP BY method
         ORDER BY method ASC`,
        [hotelId, date, staff.id],
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::int AS count
         FROM room_issues
         WHERE "hotelId" = $1 AND status = 'open' AND severity = 'high'`,
        [hotelId],
      ),
      query<any>(
        `SELECT sh.*, u.name AS "submittedByName"
         FROM shift_handovers sh
         JOIN users u ON u.id = sh."submittedBy"
         WHERE sh."hotelId" = $1 AND sh."shiftDate" = $2::date
         ORDER BY sh."createdAt" DESC`,
        [hotelId, date],
      ),
    ]);

    const ops = opsRes.rows[0];
    let shiftTotalCollected = "0.00";
    const shiftPaymentsByMethod: ShiftPaymentBreakdown[] = payRes.rows.map((r) => {
      const total = formatMoney(r.total);
      shiftTotalCollected = addMoney(shiftTotalCollected, total);
      return {
        method: r.method,
        count: Number(r.count),
        total,
      };
    });

    const handoverNotes: ShiftHandoverNote[] = notesRes.rows.map((r: any) => ({
      id: r.id,
      shiftDate: String(r.shiftDate).slice(0, 10),
      shiftName: r.shiftName,
      submittedBy: r.submittedBy,
      submittedByName: r.submittedByName,
      notes: r.notes,
      createdAt: new Date(r.createdAt).toISOString(),
    }));

    return {
      date,
      shiftName,
      staffName: staff.name,
      staffWorkerId: staff.workerId,
      checkInsCompleted: Number(ops?.checkInsCompleted ?? 0),
      checkOutsCompleted: Number(ops?.checkOutsCompleted ?? 0),
      inHouseCount: Number(ops?.inHouseCount ?? 0),
      pendingArrivalsCount: Number(ops?.pendingArrivalsCount ?? 0),
      pendingDeparturesCount: Number(ops?.pendingDeparturesCount ?? 0),
      openHighSeverityIssuesCount: Number(issuesRes.rows[0]?.count ?? 0),
      shiftPaymentsByMethod,
      shiftTotalCollected,
      handoverNotes,
    };
  }

  async addShiftHandoverNote(
    hotelId: string,
    params: { shiftDate: string; shiftName: string; submittedBy: string; notes: string },
  ): Promise<ShiftHandoverNote> {
    const res = await query<any>(
      `WITH inserted AS (
        INSERT INTO shift_handovers ("hotelId", "shiftDate", "shiftName", "submittedBy", notes)
        VALUES ($1, $2::date, $3, $4, $5)
        RETURNING *
      )
      SELECT i.*, u.name AS "submittedByName"
      FROM inserted i
      JOIN users u ON u.id = i."submittedBy"`,
      [hotelId, params.shiftDate, params.shiftName, params.submittedBy, params.notes],
    );
    const r = res.rows[0];
    return {
      id: r.id,
      shiftDate: String(r.shiftDate).slice(0, 10),
      shiftName: r.shiftName,
      submittedBy: r.submittedBy,
      submittedByName: r.submittedByName,
      notes: r.notes,
      createdAt: new Date(r.createdAt).toISOString(),
    };
  }

  async getExecutiveReport(hotelId: string, date: string): Promise<ExecutiveReport> {
    const [roomsRes, revRes, tierRevRes, trendRes, opsRes] = await Promise.all([
      query<{ totalRooms: string; occupiedRooms: string }>(
        `SELECT
          COUNT(*)::int AS "totalRooms",
          COUNT(*) FILTER (WHERE occupancy = 'occupied')::int AS "occupiedRooms"
         FROM rooms WHERE "hotelId" = $1`,
        [hotelId],
      ),
      query<{ totalRevenue: string }>(
        `SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS "totalRevenue"
         FROM payments
         WHERE "hotelId" = $1 AND status = 'succeeded'`,
        [hotelId],
      ),
      query<{
        code: string;
        name: string;
        revenue: string;
        reservationsCount: string;
      }>(
        `SELECT
          rt.code,
          rt.name,
          COALESCE(SUM(res."amountPaid"), 0)::numeric(12,2) AS revenue,
          COUNT(res.id)::int AS "reservationsCount"
         FROM room_tiers rt
         LEFT JOIN reservations res
           ON res."roomTypeId" = rt.id
           AND res."hotelId" = rt."hotelId"
           AND res.status IN ('confirmed', 'checked_in', 'checked_out')
         WHERE rt."hotelId" = $1
         GROUP BY rt.code, rt.name
         ORDER BY rt.code ASC`,
        [hotelId],
      ),
      query<{
        date: string;
        occupiedRooms: string;
        revenue: string;
      }>(
        `WITH days AS (
          SELECT generate_series(($2::date - interval '6 days')::date, $2::date, interval '1 day')::date AS day
        )
        SELECT
          d.day::text AS date,
          COUNT(res.id) FILTER (
            WHERE res."checkInDate" <= d.day
              AND res."checkOutDate" > d.day
              AND res.status IN ('confirmed', 'checked_in', 'checked_out')
          )::int AS "occupiedRooms",
          COALESCE(SUM(p.amount) FILTER (
            WHERE DATE(COALESCE(p."paidAt", p."createdAt")) = d.day AND p.status = 'succeeded'
          ), 0)::numeric(12,2) AS revenue
        FROM days d
        LEFT JOIN reservations res ON res."hotelId" = $1
        LEFT JOIN payments p ON p."hotelId" = $1 AND p."reservationId" = res.id
        GROUP BY d.day
        ORDER BY d.day ASC`,
        [hotelId, date],
      ),
      query<{
        arrivalsToday: string;
        departuresToday: string;
        noShowsToday: string;
        unresolvedPaymentIssuesCount: string;
      }>(
        `SELECT
          COUNT(*) FILTER (WHERE "checkInDate" = $2::date AND status IN ('confirmed', 'checked_in'))::int AS "arrivalsToday",
          COUNT(*) FILTER (WHERE "checkOutDate" = $2::date AND status IN ('checked_in', 'checked_out'))::int AS "departuresToday",
          COUNT(*) FILTER (WHERE DATE("noShowAt") = $2::date AND status = 'no_show')::int AS "noShowsToday",
          COUNT(*) FILTER (WHERE status = 'payment_received_no_room')::int AS "unresolvedPaymentIssuesCount"
         FROM reservations WHERE "hotelId" = $1`,
        [hotelId, date],
      ),
    ]);

    const totalRooms = Number(roomsRes.rows[0]?.totalRooms ?? 30);
    const occupiedRooms = Number(roomsRes.rows[0]?.occupiedRooms ?? 0);
    const occupancyRate =
      totalRooms > 0 ? Number(((occupiedRooms / totalRooms) * 100).toFixed(1)) : 0;

    const totalRevenue = formatMoney(revRes.rows[0]?.totalRevenue ?? "0.00");
    const totalNum = Number(totalRevenue);
    const adr =
      occupiedRooms > 0 ? (totalNum / occupiedRooms).toFixed(2) : "0.00";
    const revPar = totalRooms > 0 ? (totalNum / totalRooms).toFixed(2) : "0.00";

    const ops = opsRes.rows[0];

    return {
      date,
      totalRooms,
      occupiedRooms,
      occupancyRate,
      totalRevenue,
      adr,
      revPar,
      revenueByTier: tierRevRes.rows.map((r) => ({
        code: r.code,
        name: r.name,
        revenue: formatMoney(r.revenue),
        reservationsCount: Number(r.reservationsCount),
      })),
      dailyOccupancyTrend: trendRes.rows.map((r) => {
        const occ = Number(r.occupiedRooms);
        return {
          date: r.date.slice(0, 10),
          occupiedRooms: occ,
          occupancyRate:
            totalRooms > 0 ? Number(((occ / totalRooms) * 100).toFixed(1)) : 0,
          revenue: formatMoney(r.revenue),
        };
      }),
      arrivalsToday: Number(ops?.arrivalsToday ?? 0),
      departuresToday: Number(ops?.departuresToday ?? 0),
      noShowsToday: Number(ops?.noShowsToday ?? 0),
      unresolvedPaymentIssuesCount: Number(
        ops?.unresolvedPaymentIssuesCount ?? 0,
      ),
    };
  }
}

export const reportsRepository = new ReportsRepository();

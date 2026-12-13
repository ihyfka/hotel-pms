import crypto from "node:crypto";
import { pool, withTransaction } from "../../config/database.js";
import { logger } from "../../config/logger.js";

export const DEFAULT_HOTEL_ID = "00000000-0000-4000-8000-000000000001";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function assertSeedAllowed(nodeEnv = process.env.NODE_ENV): void {
  if (nodeEnv === "production") {
    throw new Error("The demo database seed cannot run in production.");
  }
}

export async function seedDatabase() {
  assertSeedAllowed();
  logger.info("Starting v1 unified database seed...");

  await withTransaction(async (client) => {
    // 1. Hotel
    await client.query(
      `INSERT INTO hotels (id, name, slug, currency)
       VALUES ($1, $2, $3, 'NGN')
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [DEFAULT_HOTEL_ID, "HTech Grand Hotel", "htech-grand"],
    );

    // 2. Staff Accounts (frontdesk, manager, superadmin)
    const staffUsers = [
      {
        id: "00000000-0000-4000-8000-000000000101",
        workerId: "WRK-001",
        email: "superadmin@hotel.com",
        name: "Tunde Adeyemi",
        role: "superadmin",
        password: "DEMO-ONLY-OWNER-2026",
      },
      {
        id: "00000000-0000-4000-8000-000000000102",
        workerId: "WRK-002",
        email: "manager@hotel.com",
        name: "Amara Okafor",
        role: "manager",
        password: "DEMO-ONLY-MANAGER-2026",
      },
      {
        id: "00000000-0000-4000-8000-000000000103",
        workerId: "WRK-003",
        email: "frontdesk@hotel.com",
        name: "Chidi Nwosu",
        role: "frontdesk",
        password: "DEMO-ONLY-FRONTDESK-2026",
      },
    ];

    for (const user of staffUsers) {
      await client.query(
        `INSERT INTO users (id, "hotelId", "workerId", email, name, "passwordHash", role, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
         ON CONFLICT ("hotelId", email) DO UPDATE
         SET name = EXCLUDED.name,
             "passwordHash" = EXCLUDED."passwordHash",
             role = EXCLUDED.role,
             status = 'active'`,
        [
          user.id,
          DEFAULT_HOTEL_ID,
          user.workerId,
          user.email,
          user.name,
          hashPassword(user.password),
          user.role,
        ],
      );
    }

    // 3. Room Tiers (standard & deluxe)
    const tierDefs = [
      {
        id: "00000000-0000-4000-8000-000000000201",
        code: "standard",
        name: "Standard",
        description:
          "Thoughtfully appointed room in Wing A with queen bed, ergonomic desk, and high-speed Wi-Fi.",
        basePrice: "45000.00",
        capacity: 2,
        physicalRoomCount: 15,
        amenities: [
          "Wi-Fi",
          "Queen Bed",
          "Work Desk",
          "Smart TV",
          "Rain Shower",
        ],
      },
      {
        id: "00000000-0000-4000-8000-000000000202",
        code: "deluxe",
        name: "Deluxe",
        description:
          "Spacious Wing B suite with king bed, private balcony, lounge seating, and espresso bar.",
        basePrice: "75000.00",
        capacity: 3,
        physicalRoomCount: 15,
        amenities: [
          "Wi-Fi",
          "King Bed",
          "Private Balcony",
          "Espresso Machine",
          "Soaking Tub",
          "Lounge Area",
        ],
      },
    ];

    for (const tier of tierDefs) {
      await client.query(
        `INSERT INTO room_tiers (id, "hotelId", code, name, description, "basePrice", capacity, "physicalRoomCount", "overbookingAllowance", amenities)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9::jsonb)
         ON CONFLICT ("hotelId", code) DO UPDATE
         SET name = EXCLUDED.name,
             description = EXCLUDED.description,
             "basePrice" = EXCLUDED."basePrice",
             capacity = EXCLUDED.capacity,
             "physicalRoomCount" = EXCLUDED."physicalRoomCount",
             amenities = EXCLUDED.amenities`,
        [
          tier.id,
          DEFAULT_HOTEL_ID,
          tier.code,
          tier.name,
          tier.description,
          tier.basePrice,
          tier.capacity,
          tier.physicalRoomCount,
          JSON.stringify(tier.amenities),
        ],
      );
    }

    // 4. 30 Physical Rooms: Standard A101-A305, Deluxe B101-B305
    for (let floor = 1; floor <= 3; floor++) {
      for (let num = 1; num <= 5; num++) {
        const standardRoomNumber = `A${floor}0${num}`;
        const deluxeRoomNumber = `B${floor}0${num}`;

        await client.query(
          `INSERT INTO rooms ("hotelId", "roomNumber", "roomTypeId", floor, housekeeping, occupancy, "isBlocked")
           VALUES ($1, $2, $3, $4, 'clean', 'vacant', false)
           ON CONFLICT ("hotelId", "roomNumber") DO NOTHING`,
          [DEFAULT_HOTEL_ID, standardRoomNumber, tierDefs[0].id, floor],
        );

        await client.query(
          `INSERT INTO rooms ("hotelId", "roomNumber", "roomTypeId", floor, housekeeping, occupancy, "isBlocked")
           VALUES ($1, $2, $3, $4, 'clean', 'vacant', false)
           ON CONFLICT ("hotelId", "roomNumber") DO NOTHING`,
          [DEFAULT_HOTEL_ID, deluxeRoomNumber, tierDefs[1].id, floor],
        );
      }
    }
  });

  logger.info("v1 unified database seed completed.");
}

if (process.argv[1] && process.argv[1].endsWith("index.ts")) {
  seedDatabase()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error({ err }, "Seed failed");
      await pool.end();
      process.exit(1);
    });
}

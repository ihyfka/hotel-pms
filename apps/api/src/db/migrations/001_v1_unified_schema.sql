-- Clean-slate v1 Unified Hotel PMS Schema
-- Canonical camelCase column identifiers throughout

CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Hotels (Multi-tenant isolation root)
CREATE TABLE IF NOT EXISTS hotels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(80) UNIQUE NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'NGN',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Staff Users & Invite-Only Onboarding
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "workerId" VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  "passwordHash" TEXT,
  role VARCHAR(20) NOT NULL CHECK (role IN ('frontdesk', 'manager', 'superadmin')),
  status VARCHAR(30) NOT NULL DEFAULT 'invited'
    CHECK (status IN ('invited', 'pending_activation', 'active', 'suspended', 'deactivated')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("hotelId", "workerId"),
  UNIQUE ("hotelId", email)
);

CREATE INDEX IF NOT EXISTS idx_users_hotel ON users("hotelId");

CREATE TABLE IF NOT EXISTS staff_invites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "workerId" VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('frontdesk', 'manager', 'superadmin')),
  "tokenHash" TEXT UNIQUE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  "invitedBy" UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "acceptedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_invites_hotel ON staff_invites("hotelId");

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "revokedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Room Tiers (standard / deluxe) & Physical Rooms (A101-A305, B101-B305)
CREATE TABLE IF NOT EXISTS room_tiers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  code VARCHAR(20) NOT NULL CHECK (code IN ('standard', 'deluxe')),
  name VARCHAR(80) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  "basePrice" NUMERIC(12, 2) NOT NULL CHECK ("basePrice" > 0),
  capacity INTEGER NOT NULL DEFAULT 2 CHECK (capacity >= 1),
  "physicalRoomCount" INTEGER NOT NULL DEFAULT 15 CHECK ("physicalRoomCount" >= 0),
  "overbookingAllowance" INTEGER NOT NULL DEFAULT 0 CHECK ("overbookingAllowance" >= 0),
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("hotelId", code)
);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "roomNumber" VARCHAR(10) NOT NULL,
  "roomTypeId" UUID NOT NULL REFERENCES room_tiers(id) ON DELETE RESTRICT,
  floor INTEGER NOT NULL CHECK (floor BETWEEN 1 AND 10),
  housekeeping VARCHAR(20) NOT NULL DEFAULT 'clean'
    CHECK (housekeeping IN ('clean', 'dirty', 'in_progress')),
  occupancy VARCHAR(20) NOT NULL DEFAULT 'vacant'
    CHECK (occupancy IN ('vacant', 'occupied')),
  "isBlocked" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("hotelId", "roomNumber")
);

CREATE INDEX IF NOT EXISTS idx_rooms_hotel_type ON rooms("hotelId", "roomTypeId");
CREATE INDEX IF NOT EXISTS idx_rooms_floor ON rooms("hotelId", floor);

-- 4. Room Issues (Maintenance & Housekeeping channel; open high-severity derives outOfOrder)
CREATE TABLE IF NOT EXISTS room_issues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "roomId" UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  type VARCHAR(20) NOT NULL CHECK (type IN ('maintenance', 'housekeeping', 'other')),
  severity VARCHAR(10) NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'resolved', 'cancelled')),
  "reportedBy" UUID REFERENCES users(id) ON DELETE SET NULL,
  "reportedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "resolvedBy" UUID REFERENCES users(id) ON DELETE SET NULL,
  "resolvedAt" TIMESTAMPTZ,
  "resolutionNotes" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_room_issues_room_open
  ON room_issues("hotelId", "roomId", status, severity);

-- 5. Guests (Accountless reusable profiles matched by email or phone)
CREATE TABLE IF NOT EXISTS guests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(40),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT guests_contact_required CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_guests_hotel_email ON guests("hotelId", LOWER(email));
CREATE INDEX IF NOT EXISTS idx_guests_hotel_phone ON guests("hotelId", phone);

-- 6. Reservations (Room-tier bookings with forward-only lifecycle & 15-min checkout hold)
CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "reservationNumber" VARCHAR(24) NOT NULL,
  "roomTypeId" UUID NOT NULL REFERENCES room_tiers(id) ON DELETE RESTRICT,
  "guestId" UUID NOT NULL REFERENCES guests(id) ON DELETE RESTRICT,
  "checkInDate" DATE NOT NULL,
  "checkOutDate" DATE NOT NULL,
  source VARCHAR(20) NOT NULL DEFAULT 'website'
    CHECK (source IN ('walk_in', 'website', 'ota')),
  "totalAmount" NUMERIC(12, 2) NOT NULL,
  "amountPaid" NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  "balanceDue" NUMERIC(12, 2) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN (
      'pending_payment',
      'confirmed',
      'checked_in',
      'checked_out',
      'cancelled',
      'no_show',
      'expired',
      'payment_received_no_room'
    )),
  "expiresAt" TIMESTAMPTZ,
  "rescheduledFromId" UUID REFERENCES reservations(id) ON DELETE SET NULL,
  "rescheduledToId" UUID REFERENCES reservations(id) ON DELETE SET NULL,
  "specialRequests" TEXT,
  "createdBy" UUID REFERENCES users(id) ON DELETE SET NULL,
  "confirmedAt" TIMESTAMPTZ,
  "checkedInAt" TIMESTAMPTZ,
  "checkedOutAt" TIMESTAMPTZ,
  "cancelledAt" TIMESTAMPTZ,
  "cancellationReason" TEXT,
  "noShowAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("hotelId", "reservationNumber"),
  CONSTRAINT chk_reservations_dates CHECK ("checkOutDate" > "checkInDate"),
  CONSTRAINT chk_reservations_financials CHECK (
    "totalAmount" > 0
    AND "amountPaid" >= 0
    AND "balanceDue" = "totalAmount" - "amountPaid"
    AND "balanceDue" >= 0
  ),
  CONSTRAINT chk_reservations_pending_expiry CHECK (
    (status = 'pending_payment' AND "expiresAt" IS NOT NULL)
    OR (status <> 'pending_payment' AND "expiresAt" IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_reservations_availability
  ON reservations("hotelId", "roomTypeId", status, "checkInDate", "checkOutDate");

-- 7. Room Allocations (Physical room assignments with GiST + unique active constraints)
CREATE TABLE IF NOT EXISTS room_allocations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "reservationId" UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  "roomId" UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  "assignedRangeStart" TIMESTAMPTZ NOT NULL,
  "assignedRangeEnd" TIMESTAMPTZ NOT NULL,
  "assignedBy" UUID REFERENCES users(id) ON DELETE SET NULL,
  "assignedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "releasedAt" TIMESTAMPTZ,
  "releasedBy" UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  CONSTRAINT chk_allocation_range CHECK ("assignedRangeEnd" > "assignedRangeStart"),
  CONSTRAINT no_overlapping_active_room
    EXCLUDE USING gist (
      "roomId" WITH =,
      tstzrange("assignedRangeStart", COALESCE("releasedAt", "assignedRangeEnd"), '[)') WITH &&
    ) WHERE ("releasedAt" IS NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_allocation_per_reservation
  ON room_allocations("reservationId")
  WHERE ("releasedAt" IS NULL);

CREATE INDEX IF NOT EXISTS idx_room_allocations_hotel_room
  ON room_allocations("hotelId", "roomId");

-- 8. Payments Ledger (Bachs + manual methods with webhook idempotency)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "reservationId" UUID NOT NULL REFERENCES reservations(id) ON DELETE RESTRICT,
  method VARCHAR(20) NOT NULL CHECK (method IN ('bachs', 'card', 'cash', 'transfer', 'other')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  "providerReference" VARCHAR(150) NOT NULL,
  "providerEventId" VARCHAR(150),
  "checkoutUrl" TEXT,
  "paidAt" TIMESTAMPTZ,
  "recordedBy" UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_payments_provider_event
  ON payments("hotelId", "providerEventId")
  WHERE ("providerEventId" IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_payments_reservation ON payments("hotelId", "reservationId");

-- 9. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "actorId" UUID REFERENCES users(id) ON DELETE SET NULL,
  "actorRole" VARCHAR(30) NOT NULL,
  action VARCHAR(100) NOT NULL,
  "entityType" VARCHAR(60) NOT NULL,
  "entityId" VARCHAR(100) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_hotel_created ON audit_logs("hotelId", "createdAt" DESC);

-- 10. Front Desk Shift Handover Notes
CREATE TABLE IF NOT EXISTS shift_handovers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "hotelId" UUID NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  "shiftDate" DATE NOT NULL,
  "shiftName" VARCHAR(40) NOT NULL,
  "submittedBy" UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  notes TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

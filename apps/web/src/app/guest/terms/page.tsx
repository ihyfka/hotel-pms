import { GuestFooter, GuestHeader } from "@/components/layouts/GuestHeader";

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-(--pms-bg)">
      <GuestHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <article className="pms-card space-y-4 p-6 text-sm text-(--pms-text-secondary)">
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Property Stay & Cancellation Terms
          </h1>
          <p>
            <strong>Check-in & Check-out:</strong> Standard check-in begins at
            14:00 WAT and check-out is at 11:00 WAT. Physical room assignments
 are guaranteed by
            tier and finalized at check-in.
          </p>
          <p>
            <strong>15-Minute Checkout Hold:</strong> Online bookings hold rooms for 15 minutes pending payment. Unpaid
            holds expire automatically without penalty.
          </p>
          <p>
            <strong>Full Settlement Guard:</strong> All reservations require a
            zero balance due (NGN 0.00) prior to physical room
            check-in.
          </p>
          <p>
            <strong>No-Show Policy:</strong> Confirmed reservations that have
            not checked in by 02:00 AM after their scheduled check-in date are
            automatically transitioned as recorded as no-shows and released back into
            available inventory.
          </p>
        </article>
      </main>
      <GuestFooter />
    </div>
  );
}

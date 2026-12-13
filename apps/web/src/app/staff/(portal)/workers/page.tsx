"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, UserPlus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/hooks/useAuth";
import { pmsService } from "@/lib/pmsService";
import { getErrorMessage } from "@/lib/utils";
import type { StaffInvite, StaffRole, StaffUser } from "@/types";

export default function StaffWorkersAdminPage() {
  const { role, user: currentUser } = useAuth();
  const [workers, setWorkers] = useState<StaffUser[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [workerId, setWorkerId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("frontdesk");
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkers = useCallback(async () => {
    const res = await pmsService.listWorkers();
    setWorkers(res.workers);
    setInvites(res.invites);
  }, []);

  useEffect(() => {
    if (role === "superadmin") {
      void Promise.resolve()
        .then(() => loadWorkers())
        .catch(() => {});
    }
  }, [role, loadWorkers]);

  if (role !== "superadmin") {
    return (
      <div className="pms-card p-6 text-sm text-(--pms-status-danger)">
        Access restricted: staff worker invites and role administration require{" "}
        <span className="font-semibold">superadmin</span> role.
      </div>
    );
  }

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await pmsService.createInvite({
        workerId,
        name,
        email,
        role: inviteRole,
      });
      setGeneratedLink(res.invitePath);
      setInviteOpen(false);
      setWorkerId("");
      setName("");
      setEmail("");
      await loadWorkers();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to create invite"));
    }
  };

  const handleUpdateWorker = async (
    userId: string,
    patch: {
      role?: StaffRole;
      status?: "active" | "suspended" | "deactivated";
    },
  ) => {
    setError(null);
    try {
      await pmsService.updateWorker(userId, patch);
      await loadWorkers();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to update worker"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Staff Workers & Invite Onboarding
          </h1>
          <p className="text-xs text-(--pms-text-muted)">
            Invite-only worker registration, pre-assigned roles, and
            non-destructive account lifecycle.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="pms-btn pms-btn-primary text-xs"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Invite Worker
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
        >
          {error}
        </div>
      )}

      {generatedLink && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 text-emerald-700"
              aria-hidden="true"
            />
            <span>
              Invite generated:{" "}
              <span className="font-bold break-all">{generatedLink}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard?.writeText(
                window.location.origin + generatedLink,
              )
            }
            className="pms-btn pms-btn-secondary px-2.5 py-1 text-[11px]"
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
            Copy Link
          </button>
        </div>
      )}

      {/* workers table */}
      <div className="pms-card overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="workers-caption"
          className="pms-table-wrapper"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption id="workers-caption" className="visually-hidden">
              Staff accounts directory and lifecycle controls
            </caption>
            <thead className="border-b border-(--pms-border) bg-(--pms-surface-subtle) text-[11px] uppercase tracking-wider text-(--pms-text-muted)">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Worker ID
                </th>
                <th scope="col" className="px-4 py-3">
                  Name & Email
                </th>
                <th scope="col" className="px-4 py-3">
                  Role
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--pms-border)">
              {workers.map((w) => {
                const isSelf = w.id === currentUser?.id;
                const isTerminal = w.status === "deactivated";

                return (
                  <tr key={w.id} className="hover:bg-(--pms-bg)">
                    <th
                      scope="row"
                      className="px-4 py-3 font-bold tabular-nums"
                    >
                      {w.workerId}
                    </th>
                    <td className="px-4 py-3">
                      <p className="font-bold">{w.name}</p>
                      <p className="text-(--pms-text-muted)">{w.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${w.name}`}
                        disabled={isSelf || isTerminal}
                        value={w.role}
                        onChange={(e) =>
                          handleUpdateWorker(w.id, {
                            role: e.target.value as StaffRole,
                          })
                        }
                        className="rounded border border-(--pms-border) bg-white px-2 py-1 text-xs"
                      >
                        <option value="frontdesk">frontdesk</option>
                        <option value="manager">manager</option>
                        <option value="superadmin">superadmin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={w.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isSelf &&
                        !isTerminal &&
                        w.status !== "invited" &&
                        w.status !== "pending_activation" && (
                          <div className="flex justify-end gap-1.5">
                            {w.status === "active" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateWorker(w.id, {
                                    status: "suspended",
                                  })
                                }
                                className="pms-btn pms-btn-secondary px-2 py-1 text-[11px]"
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateWorker(w.id, { status: "active" })
                                }
                                className="pms-btn pms-btn-primary px-2 py-1 text-[11px]"
                              >
                                Reactivate
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateWorker(w.id, {
                                  status: "deactivated",
                                })
                              }
                              className="pms-btn pms-btn-danger px-2 py-1 text-[11px]"
                            >
                              Deactivate
                            </button>
                          </div>
                        )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* pending / recent invites */}
      <section className="pms-card p-5">
        <h2 className="text-sm font-bold">Staff Invites</h2>
        <div className="mt-3 space-y-2 text-xs">
          {invites.map((inv) => (
            <div
              key={inv.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-(--pms-border) p-3"
            >
              <div>
                <p className="font-bold">
                  {inv.name} ({inv.workerId}) &bull; {inv.role}
                </p>
                <p className="text-(--pms-text-muted)">
                  {inv.email}
                  {inv.inviteToken ? ` • Token: ${inv.inviteToken}` : ""}
                </p>
              </div>
              <StatusBadge status={inv.status} />
            </div>
          ))}
        </div>
      </section>

      <Modal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Staff Worker"
      >
        <form onSubmit={handleCreateInvite} className="space-y-3 text-xs">
          <div>
            <label htmlFor="inv-wid" className="mb-1 block font-semibold">
              Worker ID
            </label>
            <input
              id="inv-wid"
              type="text"
              required
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              placeholder="Worker ID"
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="inv-name" className="mb-1 block font-semibold">
              Full Name
            </label>
            <input
              id="inv-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="inv-email" className="mb-1 block font-semibold">
              Email Address
            </label>
            <input
              id="inv-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="inv-role" className="mb-1 block font-semibold">
              Pre-Assigned Role
            </label>
            <select
              id="inv-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as StaffRole)}
              className="w-full rounded-lg border border-(--pms-border) px-3 py-2"
            >
              <option value="frontdesk">frontdesk</option>
              <option value="manager">manager</option>
              <option value="superadmin">superadmin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="pms-btn pms-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button type="submit" className="pms-btn pms-btn-primary text-xs">
              Generate Invite Token
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

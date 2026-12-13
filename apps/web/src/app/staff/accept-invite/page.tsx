"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { pmsService } from "@/lib/pmsService";
import { getErrorMessage } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { StaffInvite } from "@/types";

function AcceptInviteContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialToken = searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [invite, setInvite] = useState<StaffInvite | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!initialToken) return;
    pmsService
      .previewInvite(initialToken)
      .then(setInvite)
      .catch((err: unknown) =>
        setError(getErrorMessage(err, "Invalid invite token")),
      );
  }, [initialToken]);

  const handleVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const found = await pmsService.previewInvite(token.trim());
      setInvite(found);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Invalid invite token"));
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      await pmsService.acceptInvite(token.trim(), password);
      setSuccess(true);
      setTimeout(() => router.push("/staff/dashboard"), 1000);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Activation failed"));
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-(--pms-bg) px-4 py-10">
      <div className="w-full max-w-sm space-y-5">
        <div className="text-center">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-(--pms-brand) text-white">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-3 text-2xl font-extrabold">Accept Staff Invite</h1>
          <p className="mt-1 text-xs text-(--pms-text-muted)">
            Verify your pre-assigned role and set your password to activate your
            account.
          </p>
        </div>

        <div className="pms-card space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-(--pms-status-danger-border) bg-(--pms-status-danger-bg) p-3 text-xs font-semibold text-(--pms-status-danger)"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          {success ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Account activated! Redirecting to Staff Dashboard...
            </div>
          ) : !invite ? (
            <form onSubmit={handleVerifyToken} className="space-y-4">
              <div>
                <label
                  htmlFor="invite-token"
                  className="mb-1 block text-xs font-semibold"
                >
                  Invite Token
                </label>
                <input
                  id="invite-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Enter your invite token"
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>
              <button type="submit" className="pms-btn pms-btn-primary w-full">
                Verify Invite Token
              </button>
            </form>
          ) : (
            <form onSubmit={handleActivate} className="space-y-4">
              <div className="rounded-lg bg-(--pms-surface-subtle) p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-(--pms-text-main)">
                    {invite.name}
                  </span>
                  <StatusBadge status="active" label={invite.role} />
                </div>
                <p className="text-(--pms-text-muted)">
                  Worker ID: <strong>{invite.workerId}</strong> &bull;{" "}
                  {invite.email}
                </p>
              </div>

              <div>
                <label
                  htmlFor="new-pw"
                  className="mb-1 block text-xs font-semibold"
                >
                  Create Password (min 8 characters)
                </label>
                <input
                  id="new-pw"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-pw"
                  className="mb-1 block text-xs font-semibold"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-pw"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-(--pms-border) px-3 py-2 text-sm"
                />
              </div>

              <button type="submit" className="pms-btn pms-btn-primary w-full">
                Activate Account & Sign In
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-(--pms-text-muted)">
          <Link
            href="/staff/login"
            className="inline-flex items-center gap-1.5 text-(--pms-brand) hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Staff Login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm">Loading invite...</div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  );
}

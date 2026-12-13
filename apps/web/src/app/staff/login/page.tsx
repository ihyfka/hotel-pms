"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/lib/utils";

export default function StaffLoginPage() {
  const { login, isLoading } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(identifier, password);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Sign-in failed"));
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-(--pms-bg) px-4 py-10">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex items-center justify-between mb-10">
          <Link
            href="/"
            className={`
              ? "text-white focus-visible:outline-white"
              : "text-(--pms-text-main)"
          }`}
          >
            <Image
              alt="Mofe Hotels"
              src="/assets/media/mofe_hotels_logo.svg"
              width={268}
              height={95}
              className="h-10 w-auto"
            />
          </Link>
          <h1 className="mt-3 text-2xl font-medium text-(--pms-text-main)">
            Staff Sign In
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="pms-card space-y-4 p-6">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-(--pms-status-danger-border) bg-[var(--pms-status-danger-bg)] p-3 text-xs font-semibold text-[var(--pms-status-danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="staff-id"
              className="mb-2 block text-xs font-semibold"
            >
              Staff ID or Email
            </label>
            <input
              id="staff-id"
              name="identifier"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Enter ID or email"
              className="w-full rounded-lg border border-(--pms-border) p-3 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="staff-pw"
              className="mb-2 block text-xs font-semibold"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="staff-pw"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-(--pms-border) p-3 pr-10 text-sm"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-2 flex items-center text-(--pms-text-muted) hover:text-(--pms-text-main)"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="pms-btn pms-btn-primary w-full"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {isLoading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-(--pms-text-muted)">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Guest Portal
          </Link>
          <Link
            href="/staff/accept-invite"
            className="text-(--pms-brand) hover:underline"
          >
            Have an invite token? Activate account
          </Link>
        </div>
      </div>
    </div>
  );
}

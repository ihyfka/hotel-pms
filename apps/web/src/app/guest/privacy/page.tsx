import React from "react";
import { GuestFooter, GuestHeader } from "@/components/layouts/GuestHeader";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-(--pms-bg)">
      <GuestHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <article className="pms-card space-y-4 p-6 text-sm text-(--pms-text-secondary)">
          <h1 className="text-2xl font-bold text-(--pms-text-main)">
            Guest Privacy Policy
          </h1>
          <p>
            The Grand Hotel uses an accountless booking model. We collect only
            your name, email address, phone number, and stay dates to manage
            your reservation and front-desk check-in.
          </p>
          <p>
            Online card and bank payments are processed securely through{" "}
            <a href="https://bachs.io" className="underline">
              Bachs.
            </a>{" "}
            We never store raw card numbers or payment tokens on property
            servers.
          </p>
          <p>
            Staff portal access is strictly protected by httpOnly session
            cookies and role-based access control with immutable audit trails.
          </p>
        </article>
      </main>
      <GuestFooter />
    </div>
  );
}

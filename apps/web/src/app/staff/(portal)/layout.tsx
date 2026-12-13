import React from "react";
import { StaffShell } from "@/components/layouts/StaffShell";

export default function StaffPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StaffShell>{children}</StaffShell>;
}

import type { Metadata } from "next";
import { StaffPreviewBanner } from "@/components/layouts/StaffPreviewBanner";

export const metadata: Metadata = {
  title: "Mofe Hotels — Book Your Stay",
  description:
    "Thoughtful rooms, warm hospitality, and simple booking at Mofe Hotels.",
};

export default function GuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <StaffPreviewBanner />
      {children}
    </>
  );
}

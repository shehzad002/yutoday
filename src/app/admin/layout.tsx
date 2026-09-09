import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Desk review",
  robots: { index: false, follow: false },
};

/** Admin pages skip the public newsroom chrome where possible. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}

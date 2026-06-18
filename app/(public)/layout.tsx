import { ReactNode } from "react";
import SiteHeader from "@/components/sanad/SiteHeader";
import SiteFooter from "@/components/sanad/SiteFooter";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { AppSidebar } from "@/components/layout/app-sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { FOOTER_ATTRIBUTION } from "@/lib/constants";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-dvh bg-background lg:flex-row">
      <AppSidebar
        footerSlot={
          <p className="px-3 pb-2 text-[11px] leading-relaxed text-muted-foreground">{FOOTER_ATTRIBUTION}</p>
        }
      />
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-end gap-3 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur lg:px-8">
          <ThemeToggle />
        </header>
        <main className="flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)

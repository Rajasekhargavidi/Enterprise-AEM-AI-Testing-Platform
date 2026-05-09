// AI Generated Code by Deloitte + Cursor (BEGIN)

import { FOOTER_ATTRIBUTION } from "@/lib/constants";

export default function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col">{children}</div>
      <footer className="border-t border-border/70 bg-muted/40 px-4 py-3 text-center text-xs text-muted-foreground">
        {FOOTER_ATTRIBUTION}
      </footer>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)

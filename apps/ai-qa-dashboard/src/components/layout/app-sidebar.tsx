"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import {
  Accessibility,
  BarChart3,
  Camera,
  FileSearch,
  GitBranch,
  Home,
  ImageIcon,
  LayoutDashboard,
  Radio,
  Search,
  Sparkles,
  Activity,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { PLATFORM_TITLE } from "@/lib/constants";

const navSections = [
  {
    heading: "Command",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/executions", label: "Live executions", icon: Radio },
    ],
  },
  {
    heading: "Quality pillars",
    items: [
      { href: "/dashboard/reports/seo", label: "SEO validation", icon: Search },
      { href: "/dashboard/reports/analytics", label: "Analytics", icon: BarChart3 },
      {
        href: "/dashboard/reports/accessibility",
        label: "Accessibility",
        icon: Accessibility,
      },
      {
        href: "/dashboard/reports/visual",
        label: "Visual / Figma",
        icon: ImageIcon,
      },
    ],
  },
  {
    heading: "Insight",
    items: [
      { href: "/dashboard/coverage", label: "Validation coverage", icon: Activity },
      { href: "/dashboard/traceability", label: "Traceability matrix", icon: GitBranch },
      { href: "/dashboard/artifacts", label: "Screenshots & traces", icon: Camera },
    ],
  },
];

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {navSections.map((section) => (
        <div key={section.heading} className="space-y-1">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {section.heading}
          </p>
          {section.items.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "hover:bg-muted/80",
                )}
              >
                <Icon className="size-4 shrink-0 opacity-90" aria-hidden />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );
}

export function AppSidebar({
  footerSlot,
  headerSlot,
}: {
  footerSlot?: ReactNode;
  headerSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const [openMobile, setOpenMobile] = useState(false);

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname]);

  return (
    <>
      <aside className="hidden w-72 shrink-0 border-r bg-card lg:flex lg:flex-col">
        <div className="flex h-full flex-col">
          <div className="p-6">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Sparkles className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight text-foreground">
                  {PLATFORM_TITLE}
                </p>
                <p className="text-xs text-muted-foreground">Unified QA cockpit</p>
              </div>
            </div>
          </div>
          {headerSlot}
          <Separator />
          <ScrollArea className="flex-1 px-3 py-4">
            <NavItems />
          </ScrollArea>
          <Separator />
          <div className="space-y-2 p-4 text-sm">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            >
              <Home className="size-4" />
              Marketing landing
            </Link>
            <Link
              href="/about"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            >
              <FileSearch className="size-4" />
              About platform
            </Link>
          </div>
          {footerSlot}
        </div>
      </aside>

      {/* Mobile */}
      <div className="border-b bg-card lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm font-semibold">{PLATFORM_TITLE}</p>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setOpenMobile(!openMobile)}
            aria-expanded={openMobile}
            aria-label="Toggle sidebar"
          >
            {openMobile ? <X /> : <Menu />}
          </Button>
        </div>
        {openMobile && (
          <div className="space-y-4 border-t px-4 py-4">
            <NavItems onNavigate={() => setOpenMobile(false)} />
          </div>
        )}
      </div>
    </>
  );
}

// AI Generated Code by Deloitte + Cursor (END)

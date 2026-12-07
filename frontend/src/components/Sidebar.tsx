"use client";

import Link from "next/link";
import { Link as LocaleLink } from "@/i18n/navigation";
import { isPublicPath } from "@/i18n/routing";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useEffect, useRef, type ElementType } from "react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { runAnalysis } from "@/lib/analyze";
import { isAnalysisBusyError } from "@/lib/analysisBusy";
import { emitDataRefresh } from "@/lib/useDataRefresh";
import { emitAnalysisDone, requestNotifyPermission, systemNotify } from "@/lib/notify";
import Logo from "@/components/Logo";
import {
  LayoutDashboard,
  Swords,
  Puzzle,
  BookOpen,
  Target,
  Timer,
  Flame,
  UserSearch,
  BotMessageSquare,
  Trophy,
  TrendingUp,
  Mail,
  Users,
  Upload,
  Download,
  Menu,
  X,
  ChevronDown,
  Gauge,
  GraduationCap,
  BarChart3,
  Wrench,
  Settings,
  LogOut,
  Lightbulb,
  Camera,
  ShieldCheck,
} from "lucide-react";

type NavItem = { href: string; labelKey: string; icon: ElementType };

type NavSection = {
  key: string;
  labelKey: string;
  icon: ElementType;
  items: NavItem[];
};

// labelKey values are looked up in the "nav" message namespace at render time.
const navSections: NavSection[] = [
  {
    key: "overview",
    labelKey: "overview",
    icon: Gauge,
    items: [
      { href: "/", labelKey: "dashboard", icon: LayoutDashboard },
      { href: "/games", labelKey: "games", icon: Swords },
    ],
  },
  {
    key: "training",
    labelKey: "training",
    icon: GraduationCap,
    items: [
      { href: "/learn", labelKey: "learnChess", icon: Lightbulb },
      { href: "/position-analyzer", labelKey: "positionAnalyzer", icon: Camera },
      { href: "/puzzles", labelKey: "puzzles", icon: Puzzle },
      { href: "/openings", labelKey: "openings", icon: BookOpen },
      { href: "/weaknesses", labelKey: "weaknesses", icon: Target },
      { href: "/endgame", labelKey: "endgameDrills", icon: Trophy },
    ],
  },
  {
    key: "analysis",
    labelKey: "analysis",
    icon: BarChart3,
    items: [
      { href: "/time-management", labelKey: "timeManagement", icon: Timer },
      { href: "/tilt", labelKey: "tilt", icon: Flame },
      { href: "/rating-predictor", labelKey: "ratingPredictor", icon: TrendingUp },
      { href: "/peer-comparison", labelKey: "peerComparison", icon: Users },
    ],
  },
  {
    key: "tools",
    labelKey: "tools",
    icon: Wrench,
    items: [
      { href: "/digest", labelKey: "weeklyDigest", icon: Mail },
      { href: "/scouting", labelKey: "opponentScout", icon: UserSearch },
      { href: "/import", labelKey: "importPgn", icon: Upload },
      { href: "/export", labelKey: "exportData", icon: Download },
      { href: "/report", labelKey: "aiCoach", icon: BotMessageSquare },
    ],
  },
];

function findSectionForPath(pathname: string): string {
  for (const section of navSections) {
    for (const item of section.items) {
      if (
        pathname === item.href ||
        (item.href !== "/" && pathname.startsWith(item.href))
      ) {
        return section.key;
      }
    }
  }
  return navSections[0].key;
}

function AccordionSection({
  section,
  isOpen,
  onToggle,
  pathname,
  onNavigate,
}: {
  section: NavSection;
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
  onNavigate: () => void;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>(0);
  const t = useTranslations("nav");

  useEffect(() => {
    if (contentRef.current) {
      setHeight(contentRef.current.scrollHeight);
    }
  }, [section.items.length]);

  const hasActiveItem = section.items.some(
    (item) =>
      pathname === item.href ||
      (item.href !== "/" && pathname.startsWith(item.href))
  );

  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold tracking-wider uppercase transition-colors duration-200 ${
          hasActiveItem
            ? "text-[#dfa868]"
            : "text-gray-400 hover:text-white hover:bg-white/[0.04]"
        }`}
      >
        <span className="flex items-center gap-2.5">
          <section.icon className="w-4 h-4" />
          <span className="font-medium tracking-wide text-xs uppercase">
            {t(section.labelKey)}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-300`}
          style={{
            transform: isOpen ? "rotate(0deg)" : "rotate(-90deg)",
            transitionTimingFunction: "var(--spring)",
          }}
        />
      </button>

      <div
        className="overflow-hidden transition-[height,opacity] duration-300"
        style={{
          height: isOpen ? height : 0,
          opacity: isOpen ? 1 : 0,
          transitionTimingFunction: "var(--ease-out)",
        }}
      >
        <div ref={contentRef} className="pt-0.5 pb-1 pl-2">
          {section.items.map((item, i) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href));
            // Most nav items are app-only ("/games", "/settings", …) and must
            // keep next/link. A couple ("/", "/learn") also exist as public
            // pages and need the locale-aware Link so the prefix survives.
            const ItemLink = isPublicPath(item.href) ? LocaleLink : Link;
            return (
              <ItemLink
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`group flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-sm transition-all duration-200 ${
                  isActive
                    ? "bg-[#dfa868]/15 text-[#dfa868] font-semibold border border-[#dfa868]/30 shadow-sm"
                    : "text-gray-400 hover:bg-white/[0.04] hover:text-white"
                }`}
                style={{
                  animationDelay: isOpen ? `${i * 40}ms` : "0ms",
                }}
              >
                <item.icon
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isActive ? "" : "group-hover:scale-110"
                  }`}
                />
                <span>{t(item.labelKey)}</span>
              </ItemLink>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openSection, setOpenSection] = useState(() =>
    findSectionForPath(pathname)
  );

  // Auto-expand section when route changes
  useEffect(() => {
    setOpenSection(findSectionForPath(pathname));
  }, [pathname]);

  const handleToggle = (key: string) => {
    setOpenSection((prev) => (prev === key ? "" : key));
  };

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 h-14 bg-[#080d14]/95 backdrop-blur-xl border-b border-white/[0.08] flex items-center justify-between px-4 shadow-sm">
        <Link href="/" className="flex items-center gap-2">
          <Logo variant="full" className="h-8.5 sm:h-9 w-auto" />
          {user?.premium_active && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-[#dfa868]/15 text-[#dfa868] border border-[#dfa868]/30 font-mono">
              PRO
            </span>
          )}
        </Link>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="text-gray-300 hover:text-white p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] transition-colors"
          aria-label="Toggle menu"
        >
          {mobileOpen ? (
            <X className="w-5 h-5 text-gray-200" />
          ) : (
            <Menu className="w-5 h-5 text-gray-200" />
          )}
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-screen w-72 max-w-[85vw] bg-[#080d14]/98 backdrop-blur-2xl border-r border-white/[0.08] flex flex-col z-50 transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } lg:w-64 lg:translate-x-0`}
        style={{ transitionTimingFunction: "var(--ease-out)" }}
      >
        {/* Brand */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <Link href="/" className="flex items-center group">
            <Logo variant="full" className="h-10 w-auto transition-transform duration-200 group-hover:scale-105" />
          </Link>
          {user?.premium_active && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#dfa868]/15 text-[#dfa868] border border-[#dfa868]/30 font-mono">
              PRO
            </span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navSections.map((section) => (
            <AccordionSection
              key={section.key}
              section={section}
              isOpen={openSection === section.key}
              onToggle={() => handleToggle(section.key)}
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          ))}
        </nav>

        <AdminLink onNavigate={() => setMobileOpen(false)} />

        {/* Action buttons */}
        <div className="p-3.5 border-t border-white/[0.08] space-y-3">
          <SyncButton />
          <UserFooter onNavigate={() => setMobileOpen(false)} />
        </div>
      </aside>
    </>
  );
}

// Owner-only link; label intentionally hardcoded English.
function AdminLink({ onNavigate }: { onNavigate: () => void }) {
  const { user } = useAuth();
  const pathname = usePathname();
  if (!user?.is_superuser) return null;
  const active = pathname.startsWith("/admin");
  return (
    <div className="px-3 pb-2">
      <Link
        href="/admin"
        onClick={onNavigate}
        className={`flex items-center gap-3 px-4 py-2 rounded-lg text-sm transition-colors ${
          active
            ? "bg-accent-500/10 text-accent-300 font-medium"
            : "text-gray-400 hover:bg-white/[0.04] hover:text-gray-200"
        }`}
      >
        <ShieldCheck className="w-4 h-4" />
        <span>Admin</span>
      </Link>
    </div>
  );
}

function SyncButton() {
  const { user } = useAuth();
  const t = useTranslations("nav");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [analysisDone, setAnalysisDone] = useState(0);
  const [analysisTotal, setAnalysisTotal] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisBusy, setAnalysisBusy] = useState(false);

  const hasLinkedAccount =
    Boolean(user?.lichess_username) || Boolean(user?.chesscom_username);

  const handleSync = async () => {
    if (!hasLinkedAccount) {
      setSyncError(t("linkAccountFirst"));
      return;
    }
    setSyncing(true);
    setSyncError(null);
    try {
      await api.startSync();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Sync failed. Please try again.";
      setSyncError(msg);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleSync}
        disabled={syncing || !hasLinkedAccount}
        title={!hasLinkedAccount ? t("linkAccountFirst") : undefined}
        className="w-full h-9 px-3 bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] hover:brightness-105 active:scale-[0.99] text-[#160f08] font-bold text-xs rounded-xl shadow-sm transition-all disabled:opacity-50"
      >
        {syncing ? t("syncing") : t("syncGames")}
      </button>

      {!hasLinkedAccount && (
        <p className="text-xs text-amber-400 text-center">
          <Link href="/settings" className="underline underline-offset-2 hover:text-amber-300">
            {t("linkAccountCta")}
          </Link>
          {t("linkAccountSuffix")}
        </p>
      )}

      {syncError && hasLinkedAccount && (
        <p className="text-xs text-red-400 text-center">{syncError}</p>
      )}

      <button
        onClick={async () => {
          setAnalyzing(true);
          setAnalysisBusy(false);
          setAnalysisDone(0);
          setAnalysisTotal(0);
          // Ask up front (needs the click gesture) so we can notify on finish.
          requestNotifyPermission();
          let finalDone = 0;
          let finalTotal = 0;
          try {
            await runAnalysis((done, total) => {
              setAnalysisDone(done);
              setAnalysisTotal(total);
              finalDone = done;
              finalTotal = total;
              if (done === total && total > 0) {
                emitDataRefresh();
              }
            });
            emitDataRefresh();
            // Notify on completion — system notification (reaches you on another
            // tab) + an in-app banner via the StatusBar.
            if (finalTotal === 0) {
              systemNotify("ChessInt", "You're all caught up — no new games to analyze.");
            } else {
              systemNotify(
                "ChessInt — Analysis complete",
                `${finalDone} games analyzed. Open ChessInt to see your results.`
              );
            }
            emitAnalysisDone(finalTotal === 0 ? 0 : finalDone);
          } catch (err) {
            if (isAnalysisBusyError(err)) {
              // Another run (games page, import page) is already going.
              setAnalysisBusy(true);
            } else {
              console.error("Analysis error:", err);
              // Refresh even on error so partially-analyzed games become visible
              emitDataRefresh();
              alert("Analysis failed. Check the console for details.");
            }
          }
          setAnalyzing(false);
        }}
        disabled={analyzing}
        className="w-full h-9 px-3 border border-white/10 hover:border-white/20 text-gray-300 hover:text-white bg-white/[0.03] hover:bg-white/[0.06] disabled:opacity-50 text-xs font-semibold rounded-xl transition-all"
      >
        {analyzing
          ? analysisTotal > 0
            ? t("analyzingProgress", { done: analysisDone, total: analysisTotal })
            : t("starting")
          : t("analyzeGames")}
      </button>
      {analysisBusy && (
        <p role="alert" className="text-xs text-amber-400 text-center">
          {t("analysisBusy")}
        </p>
      )}
    </div>
  );
}

function UserFooter({ onNavigate }: { onNavigate: () => void }) {
  const { user, logout } = useAuth();
  const t = useTranslations("common");
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (!user) return null;

  const initial = (
    user.chesscom_username?.[0] ||
    user.email?.[0] ||
    "A"
  ).toUpperCase();
  const name = user.chesscom_username || user.email.split("@")[0];

  return (
    <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
      {/* User profile card */}
      <div className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03] border border-white/[0.05]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#dfa868] to-[#96622b] text-[#160f08] font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{name}</p>
            <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Link
            href="/settings"
            onClick={onNavigate}
            title={t("settings")}
            aria-label={t("settings")}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Full width logout button */}
      <button
        onClick={handleLogout}
        data-testid="logout-button"
        className="w-full h-9 px-3 rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.08] hover:border-red-500/30 text-gray-300 hover:text-red-400 text-xs font-semibold flex items-center justify-center gap-2 transition-all group"
      >
        <LogOut className="w-3.5 h-3.5 text-gray-400 group-hover:text-red-400 group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
        <span>{t("logout")}</span>
      </button>

      {/* Language */}
      <div className="px-1 pt-1">
        <LanguageSwitcher />
      </div>
    </div>
  );
}

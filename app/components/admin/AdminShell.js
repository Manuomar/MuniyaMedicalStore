"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Pill,
  Tags,
  ShoppingBag,
  ReceiptIndianRupee,
  FileSpreadsheet,
  Landmark,
  Truck,
  FileUp,
  BookOpenCheck,
  MessageSquareWarning,
  Settings,
  QrCode,
  ScrollText,
  LogOut,
  ExternalLink,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Hash,
} from "lucide-react";

const NAV_GROUPS = [
  {
    label: "Sales & Overview",
    items: [
      { href: "/admin", label: "Dashboard", Icon: LayoutDashboard, exact: true },
      { href: "/admin/counter-sale", label: "Counter Sale (POS)", Icon: ReceiptIndianRupee },
      { href: "/admin/orders", label: "Orders", Icon: ShoppingBag },
    ],
  },
  {
    label: "Inventory & Supply",
    items: [
      { href: "/admin/products", label: "Products & Stock", Icon: Pill },
      { href: "/admin/purchases", label: "Purchase Bills", Icon: FileSpreadsheet },
      { href: "/admin/agents", label: "Agents / Suppliers", Icon: Truck },
    ],
  },
  {
    label: "Tax & Compliance",
    items: [
      { href: "/admin/gst", label: "GST & CA Reports", Icon: Landmark },
      { href: "/admin/h1", label: "Schedule H1", Icon: BookOpenCheck },
    ],
  },
  {
    label: "Queries & Support",
    items: [
      { href: "/admin/inquiries", label: "Rx Inquiries", Icon: FileUp },
      { href: "/admin/grievances", label: "Grievances", Icon: MessageSquareWarning },
    ],
  },
  {
    label: "Store & System",
    items: [
      {
        href: "/admin/settings",
        label: "Settings",
        Icon: Settings,
        children: [
          { href: "/admin/settings", label: "Store & Licences", Icon: Settings, exact: true },
          { href: "/admin/categories", label: "Categories", Icon: Tags },
          { href: "/admin/hsn", label: "HSN & GST Codes", Icon: Hash },
        ],
      },
      { href: "/admin/qr", label: "QR Standee", Icon: QrCode },
      { href: "/admin/audit", label: "Audit Log", Icon: ScrollText },
    ],
  },
];

const COMPACT_KEY = "muniya_admin_sidebar_collapsed";

export default function AdminShell({ title, subtitle, actions, children }) {
  const pathname = usePathname();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openMenus, setOpenMenus] = useState({});

  useEffect(() => {
    try {
      if (localStorage.getItem(COMPACT_KEY) === "1") setCollapsed(true);
    } catch {
      // ignore storage errors
    }
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        const tag = (e.target?.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        e.preventDefault();
        toggleSidebar();
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // fallback if browser blocks fullscreen API
    }
  }

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COMPACT_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname?.startsWith(item.href);

  const isGroupActive = (item) =>
    item.children
      ? item.children.some((ch) => isActive(ch))
      : isActive(item);

  useEffect(() => {
    setOpenMenus((prev) => {
      const next = { ...prev };
      for (const group of NAV_GROUPS) {
        for (const item of group.items) {
          if (item.children?.length) {
            const inside = item.children.some((ch) =>
              ch.exact ? pathname === ch.href : pathname?.startsWith(ch.href)
            );
            if (inside) next[item.href] = true;
          }
        }
      }
      return next;
    });
  }, [pathname]);

  const toggleMenu = (key) =>
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));

  async function handleLogout() {
    await fetch("/api/admin/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => { });
    location.href = "/admin/login";
  }

  return (
    <div className="bg-contour-white flex min-h-screen flex-col lg:flex-row">
      <aside
        className={`no-scrollbar relative bg-forest text-white shadow-xl shadow-forest/15 transition-all duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:overflow-y-auto noprint ${collapsed ? "lg:w-[76px]" : "lg:w-64"
          }`}
      >
        {/* Subtle top organic glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-400/15 blur-2xl"
        />

        {/* Sidebar Top Brand Header + Only Collapse/Expand Toggle */}
        <div
          className={`relative flex border-b border-white/10 py-3.5 ${collapsed
              ? "flex-row items-center justify-between px-4 lg:flex-col lg:justify-center lg:gap-2.5 lg:px-2"
              : "items-center justify-between gap-2 px-4"
            }`}
        >
          <Link
            href="/admin"
            title="Muniya ERP Dashboard"
            className={`flex min-w-0 items-center ${collapsed ? "gap-2.5 lg:gap-0" : "gap-2.5"}`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm">
              <img
                src="/logo.jpg"
                alt="Muniya Admin"
                className="h-full w-full rounded-[10px] object-cover"
              />
            </div>
            <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
              <div className="truncate text-sm font-extrabold tracking-tight text-white">
                Muniya ERP
              </div>
              <div className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-emerald-200/80">
                <ShieldCheck className="h-2.5 w-2.5" /> Pharmacy Portal
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleSidebar}
              title={collapsed ? "Expand Sidebar (Ctrl+B)" : "Collapse Sidebar (Ctrl+B)"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-emerald-100 transition hover:bg-white/20 hover:text-white lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full border border-white/20 bg-white/10 p-2 text-white transition hover:border-red-500 hover:bg-red-600 lg:hidden"
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Groups */}
        <nav
          className={`no-scrollbar relative flex flex-1 gap-1 overflow-x-auto p-2.5 lg:flex-col lg:overflow-y-auto ${collapsed ? "lg:gap-2 lg:p-2" : "lg:gap-3.5 lg:p-3"
            }`}
          aria-label="Admin ERP"
        >
          {NAV_GROUPS.map((group, gIdx) => (
            <div
              key={group.label}
              className={`flex shrink-0 gap-1 lg:flex-col ${collapsed ? "lg:gap-1" : "lg:gap-0.5"
                }`}
            >
              {collapsed ? (
                gIdx > 0 && (
                  <div
                    aria-hidden="true"
                    className="mx-auto my-1 hidden h-px w-8 bg-white/15 lg:block"
                  />
                )
              ) : (
                <div className="hidden px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-200/60 lg:block">
                  {group.label}
                </div>
              )}

              {group.items.map((item) => {
                const { Icon } = item;
                if (item.children?.length) {
                  const childActive = isGroupActive(item);
                  const isOpen = Boolean(openMenus[item.href]);
                  return (
                    <div key={item.href} className="flex shrink-0 flex-col">
                      <button
                        type="button"
                        onClick={() => toggleMenu(item.href)}
                        title={item.label}
                        aria-label={item.label}
                        aria-expanded={isOpen}
                        className={`group flex shrink-0 items-center rounded-xl text-xs font-semibold transition sm:text-[13px] ${collapsed
                            ? "gap-2.5 px-3 py-2 lg:mx-auto lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:px-0 lg:py-0"
                            : "justify-between gap-2.5 px-3 py-2"
                          } ${childActive && collapsed
                            ? "bg-white text-forest shadow-sm"
                            : childActive
                              ? "bg-white/15 text-white"
                              : "text-emerald-50/85 hover:bg-white/10 hover:text-white"
                          }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={`h-4 w-4 shrink-0 transition ${childActive && collapsed
                                ? "text-forest"
                                : "text-emerald-200/80 group-hover:text-white"
                              }`}
                          />
                          <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
                        </span>
                        <span className={collapsed ? "hidden" : "inline-flex"}>
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                          )}
                        </span>
                      </button>

                      {/* Indented Tree Children (expanded sidebar) */}
                      {isOpen && !collapsed && (
                        <div className="ml-4 mt-1 flex flex-col gap-0.5 border-l border-white/20 pl-2.5">
                          {item.children.map((ch) => {
                            const CIcon = ch.Icon;
                            const cActive = isActive(ch);
                            return (
                              <Link
                                key={ch.href}
                                href={ch.href}
                                className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${cActive
                                    ? "bg-white text-forest shadow-xs"
                                    : "text-emerald-50/75 hover:bg-white/10 hover:text-white"
                                  }`}
                              >
                                <CIcon className="h-3.5 w-3.5 shrink-0" />
                                <span>{ch.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}

                      {/* Compact icon-only children when collapsed on desktop */}
                      {collapsed && (
                        <div className="mt-1 hidden flex-col items-center gap-1 lg:flex">
                          {item.children.map((ch) => {
                            const CIcon = ch.Icon;
                            const cActive = isActive(ch);
                            return (
                              <Link
                                key={ch.href}
                                href={ch.href}
                                title={ch.label}
                                aria-label={ch.label}
                                className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${cActive
                                    ? "bg-white text-forest shadow-xs"
                                    : "text-emerald-100/75 hover:bg-white/10 hover:text-white"
                                  }`}
                              >
                                <CIcon className="h-3.5 w-3.5 shrink-0" />
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    className={`group flex shrink-0 items-center rounded-xl text-xs font-semibold transition sm:text-[13px] ${collapsed
                        ? "gap-2.5 px-3 py-2 lg:mx-auto lg:h-10 lg:w-10 lg:justify-center lg:gap-0 lg:px-0 lg:py-0"
                        : "gap-2.5 px-3 py-2"
                      } ${active
                        ? "bg-white text-forest shadow-sm"
                        : "text-emerald-50/80 hover:bg-white/10 hover:text-white"
                      }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 transition ${active ? "text-forest" : "text-emerald-200/80 group-hover:text-white"
                        }`}
                    />
                    <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Quick Links + Red-on-Hover Logout */}
        <div
          className={`relative hidden space-y-1 border-t border-white/10 lg:block ${collapsed ? "p-2" : "p-3"
            }`}
        >
          <Link
            href="/"
            target="_blank"
            title="Live Store"
            aria-label="Live Store"
            className={`flex items-center rounded-xl text-xs font-medium text-emerald-50/80 transition hover:bg-white/10 hover:text-white ${collapsed ? "mx-auto h-10 w-10 justify-center" : "justify-between px-3 py-2"
              }`}
          >
            <span className={collapsed ? "hidden" : ""}>Live Store</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
          </Link>
          <Link
            href="/compliance"
            target="_blank"
            title="Compliance Portal"
            aria-label="Compliance Portal"
            className={`flex items-center rounded-xl text-xs font-medium text-emerald-50/80 transition hover:bg-white/10 hover:text-white ${collapsed ? "mx-auto h-10 w-10 justify-center" : "justify-between px-3 py-2"
              }`}
          >
            <span className={collapsed ? "hidden" : ""}>Compliance Portal</span>
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 opacity-80" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className={`mt-1 flex items-center rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-white transition hover:border-red-500 hover:bg-red-600 hover:text-white ${collapsed ? "mx-auto h-10 w-10 justify-center" : "w-full gap-2 px-3 py-2"
              }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={collapsed ? "hidden" : ""}>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 space-y-5 p-4 sm:p-6 lg:p-7">
        {(title || actions) && (
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white px-4 py-3.5 shadow-xs sm:px-5 noprint">
            <div className="min-w-0">
              {title && (
                <h1 className="truncate text-xl font-extrabold tracking-tight text-gray-900 sm:text-2xl">
                  {title}
                </h1>
              )}
              {subtitle && <p className="truncate text-xs text-gray-500">{subtitle}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? "Exit Full Screen (Esc)" : "Enter Full Screen"}
                className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 transition hover:border-forest/30 hover:bg-mint-soft hover:text-forest"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {isFullscreen ? "Exit Full Screen" : "Full Screen"}
                </span>
              </button>
              {actions}
            </div>
          </header>
        )}
        {children}
      </main>
    </div>
  );
}

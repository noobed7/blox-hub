import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  MessageSquare,
  Image,
  Settings,
  Puzzle,
  BarChart3,
  Mail,
  ChevronLeft,
  ChevronRight,
  Files,
  Wand2,
  Tag,
  Database,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/" },
  { icon: Wand2, label: "Blog Builder", path: "/blog-builder" },
  { icon: Files, label: "Pages", path: "/pages" },
  { icon: Database, label: "Collections", path: "/collections" },
  { icon: Tag, label: "Categories", path: "/categories" },
  { icon: MessageSquare, label: "Comments", path: "/comments" },
  { icon: Image, label: "Media", path: "/media" },
  { icon: BarChart3, label: "Stats", path: "/stats" },
  { icon: Mail, label: "Feedback", path: "/feedback" },
  { icon: Puzzle, label: "Plugins", path: "/plugins" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

const SIDEBAR_STORAGE_KEY = 'sidebar-collapsed';

interface AdminSidebarProps {
  /** Whether the off-canvas drawer is open on mobile. */
  mobileOpen?: boolean;
  /** Close the mobile drawer (backdrop tap / nav). */
  onMobileClose?: () => void;
}

export const AdminSidebar = ({ mobileOpen = false, onMobileClose }: AdminSidebarProps) => {
  const [collapsed, setCollapsed] = useState(() => {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return stored === 'true';
  });
  const location = useLocation();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  // The rail-collapse is a desktop-only affordance; on mobile the drawer always
  // shows the full menu with labels.
  const effectiveCollapsed = isDesktop && collapsed;

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    window.dispatchEvent(new CustomEvent('sidebar-toggle', { detail: { collapsed } }));
  }, [collapsed]);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          aria-hidden="true"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-screen bg-sidebar border-r border-sidebar-border transition-transform duration-300 ease-in-out w-64",
          effectiveCollapsed ? "lg:w-16" : "lg:w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          "lg:translate-x-0"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className={cn(
            "flex h-16 items-center border-b border-sidebar-border px-4",
            effectiveCollapsed ? "lg:justify-center" : "justify-between"
          )}>
            <Link to="/" className="flex items-center gap-2" onClick={onMobileClose}>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary shrink-0">
                <FileText className="h-4 w-4 text-sidebar-primary-foreground" />
              </div>
              <span className={cn(
                "font-semibold text-sidebar-foreground",
                effectiveCollapsed && "lg:hidden"
              )}>
                BlogForge
              </span>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 p-2 overflow-y-auto">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;

              const linkContent = (
                <Link
                  to={item.path}
                  onClick={onMobileClose}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    effectiveCollapsed && "lg:justify-center lg:px-2"
                  )}
                >
                  <Icon className={cn("h-5 w-5 shrink-0", isActive && "text-sidebar-primary")} />
                  <span className={cn(effectiveCollapsed && "lg:hidden")}>{item.label}</span>
                </Link>
              );

              if (effectiveCollapsed) {
                return (
                  <Tooltip key={item.path} delayDuration={0}>
                    <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                );
              }

              return <div key={item.path}>{linkContent}</div>;
            })}
          </nav>

          {/* Collapse Button (desktop only) */}
          <div className="hidden lg:block border-t border-sidebar-border p-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed(!collapsed)}
              className={cn(
                "w-full text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                collapsed && "px-2"
              )}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <>
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  <span>Collapse</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
};

import { ExternalLink, User, LogIn, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/useMe";
import { useSiteUrl } from "@/hooks/useSiteUrl";
import { ApiError, signInUrl, signOutUrl } from "@/lib/api";

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  /** Opens the mobile navigation drawer (shown only on small screens). */
  onMenuClick?: () => void;
}

const initialsFor = (name: string | null | undefined, email: string | null | undefined) => {
  const source = (name || email || "").trim();
  if (!source) return null;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AdminHeader = ({ title, subtitle, onMenuClick }: AdminHeaderProps) => {
  const { data, isLoading, error } = useMe();
  const isUnauthenticated = error instanceof ApiError && error.status === 401;
  const user = data?.user;
  const { siteUrl } = useSiteUrl();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 md:px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex items-center gap-2 min-w-0">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden shrink-0"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-lg md:text-xl font-semibold text-foreground truncate">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground truncate hidden sm:block">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-4 shrink-0">
        <Button variant="outline" size="sm" asChild>
          <a href={siteUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">View site</span>
          </a>
        </Button>

        {isLoading ? (
          <Skeleton className="h-9 w-9 rounded-full" />
        ) : isUnauthenticated || !user ? (
          <Button asChild size="sm">
            <a href={signInUrl()}>
              <LogIn className="mr-2 h-4 w-4" />
              Sign in
            </a>
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-11 w-11 rounded-full p-0 md:h-9 md:w-9">
                <Avatar className="h-9 w-9">
                  {user.image ? <AvatarImage src={user.image} alt={user.name || user.email} /> : null}
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {initialsFor(user.name, user.email) ?? <User className="h-4 w-4" />}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{user.name || "Signed in"}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href="/settings">Settings</a>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="text-destructive">
                <a href={signOutUrl()}>Log out</a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
};

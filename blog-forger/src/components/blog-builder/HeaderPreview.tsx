import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { safeHref } from "@/lib/links";

/**
 * Builder copy of backend/src/render/PublicHeader.tsx: same markup and classes,
 * links do not navigate and search shows no results.
 */
export const HeaderPreview = ({ props, root }: { props: Record<string, unknown>; root: Record<string, string> }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const titleAlign = (props.titleAlign as string) || "left";
  const titleLink = safeHref(props.titleLink);
  const showMenu = (props.showMenu as boolean) ?? true;
  const showSearch = (props.showSearch as boolean) ?? true;
  const sticky = (props.sticky as boolean) ?? false;
  const titleWrap = (props.titleWrap as boolean) === true;
  const navItems = (props.navItems as { label: string; link: string }[]) || [];
  const hasMenu = showMenu && navItems.length > 0;
  const reserveSides = titleAlign === "center";
  const logoSizes: Record<string, string> = { sm: "h-6", md: "h-8", lg: "h-10", xl: "h-12" };
  const alignClasses: Record<string, string> = { left: "justify-start", center: "justify-center", right: "justify-end" };
  const scope = { "data-bf-type": root["data-bf-type"], "data-bf-id": root["data-bf-id"], className: "contents" };

  return (
    <>
      <header
        {...root}
        className={cn("flex items-center gap-2 px-2 py-2 min-h-14 border-b border-border bg-background relative", sticky && "sticky top-0 z-30")}
      >
        {(hasMenu || reserveSides) && (
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
            {hasMenu && (
              <button type="button" onClick={() => setMenuOpen(true)} className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity" aria-label="Open menu">
                <Menu data-bf-part="icon" className="h-5 w-5 text-foreground/60" />
              </button>
            )}
          </div>
        )}

        <div className={`flex flex-1 items-center gap-3 min-w-0 px-2 ${alignClasses[titleAlign]}`}>
          {!!props.logo && (
            <a href={titleLink} onClick={(e) => e.preventDefault()} className="flex flex-shrink-0 items-center" aria-label={(props.title as string) || "Logo"}>
              <img src={props.logo as string} alt={(props.title as string) || "Logo"} className={`${logoSizes[(props.logoSize as string) || "md"]} w-auto object-contain flex-shrink-0`} />
            </a>
          )}
          {!!props.title && (
            <a
              data-bf-part="title"
              href={titleLink}
              onClick={(e) => e.preventDefault()}
              className={cn("min-w-0 text-xl font-bold font-heading text-foreground", titleWrap ? "break-words" : "truncate", titleWrap && titleAlign === "center" && "text-center")}
            >
              {props.title as string}
            </a>
          )}
          {!props.logo && !props.title && (
            <span data-bf-part="title" className="text-xl font-bold font-heading text-muted-foreground">Blog Title</span>
          )}
        </div>

        {(showSearch || reserveSides) && (
          <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
            {showSearch && (
              <button type="button" onClick={() => setSearchOpen(true)} className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity" aria-label="Open search">
                <Search data-bf-part="icon" className="h-5 w-5 text-foreground/60" />
              </button>
            )}
          </div>
        )}
      </header>

      {menuOpen && navItems.length > 0 && (
        <div {...scope}>
          <div data-bf-part="menu" className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background" role="dialog" aria-modal="true">
            <div className="flex h-14 items-center justify-end px-2">
              <button type="button" onClick={() => setMenuOpen(false)} className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity" aria-label="Close menu">
                <X data-bf-part="icon" className="h-6 w-6 text-foreground" />
              </button>
            </div>
            <nav className="px-6 pb-10 pt-4">
              <ul className="list-none space-y-2">
                {navItems.map((item, index) => (
                  <li key={index}>
                    <a
                      data-bf-part="link"
                      href={item.link}
                      className="flex min-h-12 items-center py-2 text-4xl leading-tight font-heading text-foreground hover:opacity-70 transition-opacity"
                      onClick={(e) => { e.preventDefault(); setMenuOpen(false); }}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      )}

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-20" onClick={() => setSearchOpen(false)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="relative w-full max-w-2xl mx-3 shadow-2xl rounded-lg overflow-hidden bg-background" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 p-4">
              <Search className="h-5 w-5 flex-shrink-0 text-foreground/40" />
              <input type="search" autoFocus placeholder="Search..." className="flex-1 bg-transparent border-none outline-none text-base font-body text-foreground" />
              <button type="button" onClick={() => setSearchOpen(false)} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full flex-shrink-0" aria-label="Close search">
                <X className="h-5 w-5 text-foreground/60" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

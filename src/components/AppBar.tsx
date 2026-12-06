import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { GearIcon, PinIcon, PinOffIcon } from "./icons";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { SettingsDialog } from "./SettingsDialog";
import { APP_NAME, REPO_URL } from "../config";
import { usePinned } from "../pinned";

const iconButton =
  "text-muted hover:bg-subtle hover:text-text flex h-8 w-8 items-center justify-center rounded-md";

/**
 * The bar across the top of every page: app name, a breadcrumb for where you are, a
 * short meta line, then pin, settings and theme. Page actions go in the page's Toolbar
 */
export function AppBar({
  crumbs,
  meta,
}: {
  crumbs?: ReactNode;
  meta?: ReactNode;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pinned, togglePinned] = usePinned();

  return (
    <header className="border-border bg-card flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-6 py-3.5">
      <Link to="/" className="flex items-center gap-2.5 text-xl font-bold">
        <Logo className="h-8 w-8" />
        {APP_NAME}
      </Link>
      {crumbs && (
        <>
          <span className="text-muted" aria-hidden="true">
            /
          </span>
          {crumbs}
        </>
      )}
      {meta && <span className="text-muted">{meta}</span>}
      <div className="flex-1" />
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-muted hover:text-text text-sm"
      >
        made by{" "}
        <span className="underline underline-offset-2">catherinepereira</span>{" "}
        💙
      </a>
      <div className="flex items-center gap-1">
        <button
          onClick={togglePinned}
          aria-pressed={pinned}
          className={`${iconButton} max-md:hidden ${pinned ? "text-primary" : ""}`}
          title={
            pinned ? "Unpin the top bar so it scrolls away" : "Pin the top bar"
          }
          aria-label="Pin top bar"
        >
          {pinned ? (
            <PinIcon className="h-4 w-4" />
          ) : (
            <PinOffIcon className="h-4 w-4" />
          )}
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          className={iconButton}
          title="Settings"
          aria-label="Settings"
        >
          <GearIcon className="h-4 w-4" />
        </button>
        <ThemeToggle />
      </div>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </header>
  );
}

/**
 * The page actions at the top of the content: one column per ToolGroup, divided by
 * thin lines on wide screens and stacked on narrow ones
 */
export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-3 grid gap-4 md:grid-cols-2 xl:grid-cols-[repeat(4,auto)] xl:justify-start xl:gap-0">
      {children}
    </div>
  );
}

/** A labeled set of related actions in a Toolbar */
export function ToolGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="border-border flex flex-col gap-2 xl:border-l xl:px-4 xl:first:border-l-0 xl:first:pl-0"
    >
      <span className="text-muted text-xs font-semibold">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

import { useEffect, useRef, type ReactNode } from "react";
import { usePinned } from "../pinned";

/**
 * Everything above a page's image grid. While pinned it sticks to the top on md+
 * screens, phones never pin since the block is taller than their viewport
 */
export function PinnedTop({ children }: { children: ReactNode }) {
  const [pinned] = usePinned();
  const ref = useRef<HTMLDivElement>(null);

  // --pinned-header lets sticky bars below this block sit under it
  useEffect(() => {
    const root = document.documentElement.style;
    const el = ref.current;
    if (!pinned || !el) {
      root.setProperty("--pinned-header", "0px");
      return;
    }
    const observer = new ResizeObserver(() =>
      root.setProperty(
        "--pinned-header",
        matchMedia("(min-width: 48rem)").matches
          ? `${el.offsetHeight}px`
          : "0px",
      ),
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.setProperty("--pinned-header", "0px");
    };
  }, [pinned]);

  return (
    <div
      ref={ref}
      className={
        pinned
          ? "bg-bg md:border-border md:sticky md:top-0 md:z-30 md:border-b"
          : ""
      }
    >
      {children}
    </div>
  );
}

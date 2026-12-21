import type { ReactNode } from "react";

/**
 * 12-column bento grid. Give children a `span-N` class (N = 3, 4, 5, 6, 7, 8, 12)
 * and optionally `rows-2` to make a tile two rows tall.
 */
export default function Bento({ children, modern = false }: { children: ReactNode; /** Richer tiles: colour glows, gradient icons, entrance motion. */ modern?: boolean }) {
  return <div className={`bento${modern ? " modern" : ""}`}>{children}</div>;
}

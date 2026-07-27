import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

const CONTAINER_CLASS =
  "flex items-center gap-2 text-xs text-muted-foreground mb-6";

export function PageBreadcrumb({
  current,
  className,
}: {
  current: ReactNode;
  className?: string;
}) {
  return (
    <nav className={className ?? CONTAINER_CLASS}>
      <Link to="/" className="hover:text-foreground transition-colors">
        Browse
      </Link>
      <ChevronRight className="h-3 w-3" />
      <span className="text-foreground truncate max-w-[200px]">{current}</span>
    </nav>
  );
}

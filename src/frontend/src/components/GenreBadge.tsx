import { cn } from "@/lib/utils";
import { getGenreClass } from "../lib/genres";

const SIZE_CLASSES = {
  sm: "px-2 py-0.5 text-[10px]",
  md: "px-2.5 py-1 text-xs",
} as const;

interface GenreBadgeProps {
  genre: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

export function GenreBadge({ genre, size = "sm", className }: GenreBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border font-medium backdrop-blur-sm",
        SIZE_CLASSES[size],
        getGenreClass(genre),
        className,
      )}
    >
      {genre}
    </span>
  );
}

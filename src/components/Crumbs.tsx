import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { go, pathOf, type View } from "@/lib/views";

/** Where a page is: the list it is in, then its name, or a control that names it. */
export function Crumbs({
  to,
  label,
  children,
}: {
  to: View;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1 text-sm">
      <a
        href={pathOf(to)}
        className="flex-none text-muted-foreground hover:text-foreground max-sm:hidden"
        onClick={(event) => {
          event.preventDefault();
          go(to);
        }}
      >
        {label}
      </a>
      <ChevronRight
        className="size-3.5 flex-none text-muted-foreground max-sm:hidden"
        aria-hidden
      />
      {typeof children === "string" ? (
        <h1 className="min-w-0 truncate px-1 font-semibold">{children}</h1>
      ) : (
        children
      )}
    </div>
  );
}

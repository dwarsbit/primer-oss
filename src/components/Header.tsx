import type { ReactNode } from "react";

/** The top of the page: the menu button on a narrow window, the title, its own buttons, the avatar. */
export function Header({
  menu,
  title,
  detail,
  children,
  account,
}: {
  menu: ReactNode;
  /** The page's title, or a control that names it, such as a quiz's own title. */
  title: ReactNode;
  /** Beside the title: a word on the page, or a control such as Cards' deck. */
  detail?: ReactNode;
  children?: ReactNode;
  account: ReactNode;
}) {
  return (
    <header className="flex h-11 flex-none items-center gap-2 border-b px-3">
      {menu}
      {typeof title === "string" ? (
        <h1 className="min-w-0 truncate text-sm font-semibold">{title}</h1>
      ) : (
        title
      )}
      {detail &&
        (typeof detail === "string" ? (
          <span className="hidden flex-none text-xs text-muted-foreground sm:inline">
            {detail}
          </span>
        ) : (
          <div className="flex min-w-0 items-center">{detail}</div>
        ))}
      <div className="ml-auto flex flex-none items-center gap-2">
        {children}
        {account}
      </div>
    </header>
  );
}

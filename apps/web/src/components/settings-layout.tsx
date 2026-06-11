import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { cn } from "@triplanner/ui/lib/utils";

export function SettingsLayout() {
  const { pathname } = useLocation();

  return (
    <div className="mx-auto grid w-full max-w-6xl items-start gap-6 md:grid-cols-[180px_1fr] lg:grid-cols-[250px_1fr]">
      <nav className="grid gap-4 text-sm text-muted-foreground">
        <Link
          to="/settings/general"
          className={cn(
            "font-semibold",
            pathname === "/settings/general"
              ? "text-primary"
              : "text-muted-foreground",
          )}
        >
          General
        </Link>
        <Link
          to="/settings/profile"
          className={cn(
            "font-semibold",
            pathname === "/settings/profile"
              ? "text-primary"
              : "text-muted-foreground",
          )}
        >
          Profile
        </Link>
        <Link
          to="/settings/integrations"
          className={cn(
            "font-semibold",
            pathname === "/settings/integrations"
              ? "text-primary"
              : "text-muted-foreground",
          )}
        >
          Integrations
        </Link>
        <Link
          to="/settings/notifications"
          className={cn(
            "font-semibold",
            pathname === "/settings/notifications"
              ? "text-primary"
              : "text-muted-foreground",
          )}
        >
          Notifications
        </Link>
      </nav>
      <div>
        <Outlet />
      </div>
    </div>
  );
}

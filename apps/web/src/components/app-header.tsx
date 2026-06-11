import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@triplanner/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@triplanner/ui/components/dropdown-menu";
import { ModeToggle } from "./mode-toggle";
import { authClient } from "@/lib/auth-client";

const NAV_LINKS = [
  { to: "/plan", label: "Plans" },
  { to: "/settings", label: "Settings" },
] as const;

export default function AppHeader() {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();

  return (
    <header className="border-b bg-background px-4 h-12 flex items-center justify-between">
      <nav className="flex items-center gap-5">
        <Link to="/" className="font-semibold text-sm tracking-tight">
          △ TriPlan
        </Link>
        {NAV_LINKS.map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors [&.active]:text-foreground [&.active]:font-medium"
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <ModeToggle />
        {session?.user && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              {session.user.name}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-card">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{session.user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => {
                    authClient.signOut({
                      fetchOptions: {
                        onSuccess: () => navigate({ to: "/" }),
                      },
                    });
                  }}
                >
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}

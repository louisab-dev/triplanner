import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { authClient } from "@/lib/auth-client";
import Header from "@/components/app-header";

export const Route = createFileRoute("/_auth")({
  component: AuthLayout,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (!session.data) {
      throw redirect({ to: "/login" });
    }
    return { session };
  },
});

function AuthLayout() {
  return (
    <div className="grid grid-rows-[auto_1fr] h-svh">
      <Header />
      <div className="overflow-auto">
        <Outlet />
      </div>
    </div>
  );
}

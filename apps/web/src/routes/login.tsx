import { createFileRoute, redirect } from "@tanstack/react-router";
import { authClient } from "@/lib/auth-client";
import AuthPage from "@/components/auth-page";

export const Route = createFileRoute("/login")({
  component: AuthPage,
  beforeLoad: async () => {
    const session = await authClient.getSession();
    if (session.data) {
      throw redirect({ to: "/plan" });
    }
  },
});

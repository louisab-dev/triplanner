import {
  createFileRoute,
  useNavigate,
  useLocation,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { SettingsLayout } from "@/components/settings-layout";

export const Route = createFileRoute("/_auth/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate({ from: "/settings" });
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname === "/settings") {
      navigate({ to: "/settings/general" });
    }
  }, [pathname, navigate]);

  return <SettingsLayout />;
}

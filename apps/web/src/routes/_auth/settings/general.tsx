import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/settings/general")({
  component: GeneralPage,
});

function GeneralPage() {
  return (
    <div>
      <h1 className="text-xl font-medium">General Settings</h1>
      <p>Here you can edit your general settings.</p>
    </div>
  );
}

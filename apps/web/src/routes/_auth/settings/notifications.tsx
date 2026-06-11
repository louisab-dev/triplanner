import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/settings/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  return (
    <div>
      <h1 className="text-xl font-medium">Notifications</h1>
      <p>Here you can edit your notification settings.</p>
    </div>
  );
}

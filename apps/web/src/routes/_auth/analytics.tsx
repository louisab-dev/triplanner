import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/analytics")({
  component: Analytics,
});

function Analytics() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Analytics</h1>
      <p>Here are your analytics.</p>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/reports")({
  component: Reports,
});

function Reports() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Reports</h1>
      <p>Here are your reports.</p>
    </div>
  );
}

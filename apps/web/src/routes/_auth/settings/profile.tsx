import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/settings/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  return (
    <div>
      <h1 className="text-xl font-medium">Profile</h1>
      <p>Here you can edit your profile.</p>
    </div>
  );
}

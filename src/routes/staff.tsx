import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/staff")({
  component: StaffRedirect,
});

function StaffRedirect() {
  return <Navigate to="/studio" replace />;
}

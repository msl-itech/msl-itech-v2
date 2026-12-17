import { Helmet } from "react-helmet-async";
import { Outlet } from "react-router-dom";

export default function AdminShell() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet htmlAttributes={{ lang: "fr" }}>
        <title>Administration — MSL-iTECH</title>
      </Helmet>
      <Outlet />
    </div>
  );
}

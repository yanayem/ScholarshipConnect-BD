import Link from "next/link";
import ConsoleAnalytics from "@/components/ConsoleAnalytics";

export default function AnalyticsAdmin() {
  return (
    <main className="max-w-7xl mx-auto px-4 py-8 sm:px-8">
      <Link className="inline-block mb-6 text-sm text-teal-800" href="/admin">
        ← Admin console
      </Link>
      <ConsoleAnalytics />
    </main>
  );
}

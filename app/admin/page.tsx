import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/app/_data/staff-session";
import WorkspaceLayout from "@/app/staff/(workspace)/layout";
import DashboardPage from "@/app/staff/(workspace)/dashboard/page";

export const metadata: Metadata = { title: "Administration" };

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return <Suspense fallback={<p role="status">Loading administration…</p>}>
    <AdminDashboard searchParams={searchParams} />
  </Suspense>;
}

async function AdminDashboard({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireAdmin();
  return <WorkspaceLayout><DashboardPage searchParams={searchParams} reportingPath="/admin" /></WorkspaceLayout>;
}

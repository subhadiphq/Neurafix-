import DashboardSidebar from '@/components/DashboardSidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-950">
      <DashboardSidebar />
      <main className="ml-64">{children}</main>
    </div>
  );
}

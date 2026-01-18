import { AdminLayout } from "@/components/layout/AdminLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { TrafficChart } from "@/components/dashboard/TrafficChart";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { Eye, FileText, MessageSquare, Users } from "lucide-react";

const Dashboard = () => {
  return (
    <AdminLayout title="Dashboard" subtitle="Welcome back! Here's what's happening with your blog.">
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Views"
            value="45,231"
            change="+20.1% from last month"
            changeType="positive"
            icon={Eye}
          />
          <StatCard
            title="Blog Posts"
            value="128"
            change="+12 this month"
            changeType="positive"
            icon={FileText}
          />
          <StatCard
            title="Comments"
            value="2,847"
            change="+180 new comments"
            changeType="positive"
            icon={MessageSquare}
          />
          <StatCard
            title="Subscribers"
            value="12,584"
            change="+573 new subscribers"
            changeType="positive"
            icon={Users}
          />
        </div>

        {/* Quick Actions */}
        <QuickActions />

        {/* Charts and Activity */}
        <div className="grid gap-6 lg:grid-cols-2">
          <TrafficChart />
          <RecentActivity />
        </div>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;

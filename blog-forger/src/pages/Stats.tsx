import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/StatCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Eye, Users, Clock, TrendingUp, Globe, Smartphone, Monitor, Tablet } from "lucide-react";

const trafficData = [
  { name: "Jan", views: 4000, visitors: 2400, sessions: 1800 },
  { name: "Feb", views: 3000, visitors: 1398, sessions: 1200 },
  { name: "Mar", views: 2000, visitors: 9800, sessions: 7500 },
  { name: "Apr", views: 2780, visitors: 3908, sessions: 2900 },
  { name: "May", views: 1890, visitors: 4800, sessions: 3600 },
  { name: "Jun", views: 2390, visitors: 3800, sessions: 2800 },
  { name: "Jul", views: 3490, visitors: 4300, sessions: 3200 },
];

const pageViewsData = [
  { name: "Home", views: 12500 },
  { name: "Blog", views: 8900 },
  { name: "About", views: 4500 },
  { name: "Contact", views: 3200 },
  { name: "Products", views: 2800 },
];

const deviceData = [
  { name: "Desktop", value: 55, color: "hsl(var(--chart-1))" },
  { name: "Mobile", value: 35, color: "hsl(var(--chart-2))" },
  { name: "Tablet", value: 10, color: "hsl(var(--chart-3))" },
];

const trafficSourceData = [
  { name: "Organic Search", value: 40 },
  { name: "Direct", value: 25 },
  { name: "Social Media", value: 20 },
  { name: "Referral", value: 10 },
  { name: "Email", value: 5 },
];

const Stats = () => {
  return (
    <AdminLayout title="Statistics" subtitle="Analytics and insights for your blog">
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Page Views"
            value="124,892"
            change="+14.2% from last month"
            changeType="positive"
            icon={Eye}
          />
          <StatCard
            title="Unique Visitors"
            value="34,567"
            change="+8.1% from last month"
            changeType="positive"
            icon={Users}
          />
          <StatCard
            title="Avg. Session Duration"
            value="4m 32s"
            change="+12.5% from last month"
            changeType="positive"
            icon={Clock}
          />
          <StatCard
            title="Bounce Rate"
            value="42.3%"
            change="-3.2% from last month"
            changeType="positive"
            icon={TrendingUp}
          />
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="pages">Top Pages</TabsTrigger>
            <TabsTrigger value="sources">Traffic Sources</TabsTrigger>
            <TabsTrigger value="devices">Devices</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardHeader>
                <CardTitle>Traffic Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trafficData}>
                      <defs>
                        <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="name" className="text-xs fill-muted-foreground" />
                      <YAxis className="text-xs fill-muted-foreground" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "var(--radius)",
                        }}
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="views"
                        stroke="hsl(var(--chart-1))"
                        fillOpacity={1}
                        fill="url(#colorViews)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="visitors"
                        stroke="hsl(var(--chart-2))"
                        fillOpacity={1}
                        fill="url(#colorVisitors)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pages">
            <Card>
              <CardHeader>
                <CardTitle>Top Pages by Views</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pageViewsData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis type="number" className="text-xs fill-muted-foreground" />
                      <YAxis type="category" dataKey="name" className="text-xs fill-muted-foreground" width={80} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "var(--radius)",
                        }}
                      />
                      <Bar dataKey="views" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sources">
            <Card>
              <CardHeader>
                <CardTitle>Traffic Sources</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={trafficSourceData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {trafficSourceData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={`hsl(var(--chart-${index + 1}))`} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "var(--radius)",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-4">
                    {trafficSourceData.map((source, index) => (
                      <div key={source.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: `hsl(var(--chart-${index + 1}))` }}
                          />
                          <span className="text-sm font-medium">{source.name}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">{source.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="devices">
            <div className="grid gap-6 md:grid-cols-3">
              {deviceData.map((device) => {
                const icons = { Desktop: Monitor, Mobile: Smartphone, Tablet: Tablet };
                const Icon = icons[device.name as keyof typeof icons] || Globe;
                return (
                  <Card key={device.name}>
                    <CardContent className="pt-6">
                      <div className="flex flex-col items-center text-center">
                        <div
                          className="mb-4 flex h-16 w-16 items-center justify-center rounded-full"
                          style={{ backgroundColor: device.color + "20" }}
                        >
                          <Icon className="h-8 w-8" style={{ color: device.color }} />
                        </div>
                        <p className="text-3xl font-bold">{device.value}%</p>
                        <p className="text-sm text-muted-foreground">{device.name}</p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default Stats;

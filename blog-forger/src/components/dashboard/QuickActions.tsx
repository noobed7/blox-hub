import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Image, Settings, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";

const actions = [
  { icon: Plus, label: "New Blog Post", path: "/blog", color: "bg-chart-1/10 text-chart-1 hover:bg-chart-1/20" },
  { icon: FileText, label: "Create Page", path: "/pages", color: "bg-chart-2/10 text-chart-2 hover:bg-chart-2/20" },
  { icon: Image, label: "Upload Media", path: "/media", color: "bg-chart-3/10 text-chart-3 hover:bg-chart-3/20" },
  { icon: MessageSquare, label: "View Comments", path: "/comments", color: "bg-chart-4/10 text-chart-4 hover:bg-chart-4/20" },
  { icon: Settings, label: "Site Settings", path: "/settings", color: "bg-chart-5/10 text-chart-5 hover:bg-chart-5/20" },
];

export const QuickActions = () => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link key={action.label} to={action.path}>
                <Button
                  variant="ghost"
                  className={`h-auto w-full flex-col gap-2 py-4 ${action.color}`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-xs font-medium">{action.label}</span>
                </Button>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

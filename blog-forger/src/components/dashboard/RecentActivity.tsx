import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const activities = [
  {
    id: 1,
    user: "John Doe",
    action: "published a new blog post",
    target: "Getting Started with React",
    time: "2 minutes ago",
    type: "blog",
  },
  {
    id: 2,
    user: "Jane Smith",
    action: "left a comment on",
    target: "UI Design Trends 2024",
    time: "15 minutes ago",
    type: "comment",
  },
  {
    id: 3,
    user: "Mike Johnson",
    action: "uploaded media to",
    target: "Media Library",
    time: "1 hour ago",
    type: "media",
  },
  {
    id: 4,
    user: "Sarah Wilson",
    action: "updated the page",
    target: "Contact Us",
    time: "2 hours ago",
    type: "page",
  },
  {
    id: 5,
    user: "Alex Brown",
    action: "submitted feedback via",
    target: "Contact Form",
    time: "3 hours ago",
    type: "feedback",
  },
];

const getBadgeVariant = (type: string) => {
  switch (type) {
    case "blog":
      return "default";
    case "comment":
      return "secondary";
    case "media":
      return "outline";
    case "page":
      return "default";
    case "feedback":
      return "secondary";
    default:
      return "default";
  }
};

export const RecentActivity = () => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {activities.map((activity) => (
          <div key={activity.id} className="flex items-start gap-4">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
                {activity.user.split(" ").map((n) => n[0]).join("")}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-1">
              <p className="text-sm">
                <span className="font-medium text-foreground">{activity.user}</span>{" "}
                <span className="text-muted-foreground">{activity.action}</span>{" "}
                <span className="font-medium text-foreground">{activity.target}</span>
              </p>
              <div className="flex items-center gap-2">
                <Badge variant={getBadgeVariant(activity.type)} className="text-xs">
                  {activity.type}
                </Badge>
                <span className="text-xs text-muted-foreground">{activity.time}</span>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

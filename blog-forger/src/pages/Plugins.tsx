import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { usePluginsStore, Plugin } from "@/lib/pluginsStore";
import { toast } from "sonner";

const Plugins = () => {
  const { plugins, togglePlugin } = usePluginsStore();
  const [categoryFilter, setCategoryFilter] = useState<'all' | Plugin['category']>('all');

  const filteredPlugins = categoryFilter === 'all' 
    ? plugins 
    : plugins.filter(p => p.category === categoryFilter);

  const activeCount = plugins.filter(p => p.enabled).length;
  const categories: Plugin['category'][] = ['seo', 'analytics', 'social', 'performance', 'security', 'content'];

  const handleToggle = (id: string, currentState: boolean) => {
    togglePlugin(id);
    toast.success(currentState ? "Plugin disabled" : "Plugin enabled");
  };
  return (
    <AdminLayout title="Plugins" subtitle="Extend your blog with powerful features">
      <div className="space-y-6">
        <div className="flex gap-2 flex-wrap">
          <Badge 
            variant={categoryFilter === 'all' ? 'default' : 'outline'} 
            className="cursor-pointer"
            onClick={() => setCategoryFilter('all')}
          >
            All ({plugins.length})
          </Badge>
          <Badge 
            variant="outline" 
            className="cursor-pointer"
          >
            Active ({activeCount})
          </Badge>
          {categories.map(cat => (
            <Badge 
              key={cat}
              variant={categoryFilter === cat ? 'default' : 'outline'} 
              className="cursor-pointer capitalize"
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filteredPlugins.map((plugin) => (
            <Card key={plugin.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                      {plugin.icon}
                    </div>
                    <div>
                      <CardTitle className="text-lg">{plugin.name}</CardTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs capitalize">
                          {plugin.category}
                        </Badge>
                        <span className="text-xs text-muted-foreground">v{plugin.version}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Switch
                      id={`plugin-${plugin.id}`}
                      checked={plugin.enabled}
                      onCheckedChange={() => handleToggle(plugin.id, plugin.enabled)}
                    />
                    <Label htmlFor={`plugin-${plugin.id}`} className="sr-only">
                      Toggle {plugin.name}
                    </Label>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription className="mb-3">{plugin.description}</CardDescription>
                <p className="text-xs text-muted-foreground mb-4">By {plugin.author}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={!plugin.enabled}>
                    Configure
                  </Button>
                  <Button variant="ghost" size="sm">
                    Learn More
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default Plugins;

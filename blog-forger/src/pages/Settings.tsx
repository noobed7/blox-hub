import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, Save, ImageIcon, Loader2 } from "lucide-react";
import { MediaPicker } from "@/components/media/MediaPicker";
import { DomainsManager } from "@/components/settings/DomainsManager";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { usePagesList } from "@/hooks/usePages";
import { ApiError, type SettingsResponse } from "@/lib/api";
import { toast } from "sonner";

// Sentinel value for the Select's "use the default home slug" option, since
// Radix Select items cannot use an empty string value.
const HOME_DEFAULT = "__default__";

const Settings = () => {
  const settingsQuery = useSettings();
  const updateSettings = useUpdateSettings();
  const pagesQuery = usePagesList({ page: 1, limit: 100 });

  const publishedPages = (pagesQuery.data?.pages ?? []).filter(
    (page) => page.status === "published"
  );

  const [form, setForm] = useState<SettingsResponse | null>(null);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (settingsQuery.data) {
      setForm(settingsQuery.data);
      setHasChanges(false);
    }
  }, [settingsQuery.data]);

  const handleChange = <K extends keyof SettingsResponse>(
    key: K,
    value: SettingsResponse[K]
  ) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!form) return;
    try {
      await updateSettings.mutateAsync(form);
      setHasChanges(false);
      toast.success("Settings saved successfully!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    }
  };

  const errorMessage =
    settingsQuery.error instanceof ApiError
      ? settingsQuery.error.status === 401
        ? "Sign in to manage your settings."
        : settingsQuery.error.message
      : settingsQuery.error instanceof Error
        ? settingsQuery.error.message
        : null;

  if (settingsQuery.isLoading || !form) {
    return (
      <AdminLayout title="Settings" subtitle="Configure your blog settings and preferences">
        {errorMessage ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {errorMessage}
          </div>
        ) : (
          <div className="space-y-6">
            <Skeleton className="h-10 w-96" />
            <Skeleton className="h-64 w-full rounded-lg" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        )}
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Settings" subtitle="Configure your blog settings and preferences">
      <div className="space-y-6">
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="domains">Domains</TabsTrigger>
            <TabsTrigger value="advanced">Advanced</TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Site Identity</CardTitle>
                <CardDescription>Basic information about your blog</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="site-title">Site Title</Label>
                    <Input
                      id="site-title"
                      placeholder="My Awesome Blog"
                      value={form.siteTitle}
                      onChange={(e) => handleChange("siteTitle", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tagline">Tagline</Label>
                    <Input
                      id="tagline"
                      placeholder="A short description of your site"
                      value={form.tagline}
                      onChange={(e) => handleChange("tagline", e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Site Icon</Label>
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-dashed overflow-hidden">
                      {form.siteIcon ? (
                        <img src={form.siteIcon} alt="Site icon" className="w-full h-full object-cover" />
                      ) : (
                        <Upload className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <Button variant="outline" size="sm" onClick={() => setShowMediaPicker(true)}>
                        <ImageIcon className="h-4 w-4 mr-2" />
                        Upload Icon
                      </Button>
                      <p className="text-xs text-muted-foreground mt-1">
                        Recommended: 512x512px PNG or SVG
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="homepage">Homepage</Label>
                  <Select
                    value={form.homeSlug ?? HOME_DEFAULT}
                    onValueChange={(v) =>
                      handleChange("homeSlug", v === HOME_DEFAULT ? null : v)
                    }
                  >
                    <SelectTrigger id="homepage">
                      <SelectValue placeholder="Select a homepage" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={HOME_DEFAULT}>
                        Default (page with slug &quot;home&quot;)
                      </SelectItem>
                      {publishedPages.map((page) => (
                        <SelectItem key={page.id} value={page.slug}>
                          {page.title} (/{page.slug})
                        </SelectItem>
                      ))}
                      {form.homeSlug &&
                        !publishedPages.some((p) => p.slug === form.homeSlug) && (
                          <SelectItem value={form.homeSlug}>
                            {form.homeSlug} (not published)
                          </SelectItem>
                        )}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    The published page shown at your site root (/). Falls back to a
                    page with the slug &quot;home&quot;.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tags">Site Tags / Keywords</Label>
                  <Input
                    id="tags"
                    placeholder="blog, tech, tutorials"
                    value={form.keywords ?? ""}
                    onChange={(e) => handleChange("keywords", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Comma-separated keywords for SEO
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="meta-description">Meta Description</Label>
                  <Textarea
                    id="meta-description"
                    placeholder="A short description used by search engines"
                    value={form.metaDescription ?? ""}
                    onChange={(e) => handleChange("metaDescription", e.target.value)}
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Regional Settings</CardTitle>
                <CardDescription>Language, timezone, and format preferences</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="language">Primary Language</Label>
                    <Select value={form.language} onValueChange={(v) => handleChange("language", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select language" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="bg">Bulgarian (Български)</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                        <SelectItem value="zh">Chinese</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="timezone">Timezone</Label>
                    <Select value={form.timezone} onValueChange={(v) => handleChange("timezone", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select timezone" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/Los_Angeles">Pacific Time (PST)</SelectItem>
                        <SelectItem value="America/New_York">Eastern Time (EST)</SelectItem>
                        <SelectItem value="Europe/Paris">Central European (CET)</SelectItem>
                        <SelectItem value="Europe/Sofia">Eastern European - Sofia (EET)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="date-format">Date Format</Label>
                    <Select value={form.dateFormat} onValueChange={(v) => handleChange("dateFormat", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select format" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MMMM d, yyyy">Month d, yyyy</SelectItem>
                        <SelectItem value="MM/dd/yyyy">MM/DD/YYYY</SelectItem>
                        <SelectItem value="dd/MM/yyyy">DD/MM/YYYY</SelectItem>
                        <SelectItem value="yyyy-MM-dd">YYYY-MM-DD</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="results">Posts Per Page</Label>
                    <Select
                      value={String(form.postsPerPage)}
                      onValueChange={(v) => handleChange("postsPerPage", Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select number" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5</SelectItem>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="20">20</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Social Media</CardTitle>
                <CardDescription>Links shown on your public site</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="facebook">Facebook URL</Label>
                    <Input
                      id="facebook"
                      placeholder="https://facebook.com/yourpage"
                      value={form.facebookUrl ?? ""}
                      onChange={(e) => handleChange("facebookUrl", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="instagram">Instagram URL</Label>
                    <Input
                      id="instagram"
                      placeholder="https://instagram.com/yourhandle"
                      value={form.instagramUrl ?? ""}
                      onChange={(e) => handleChange("instagramUrl", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="twitter">Twitter / X URL</Label>
                    <Input
                      id="twitter"
                      placeholder="https://x.com/yourhandle"
                      value={form.twitterUrl ?? ""}
                      onChange={(e) => handleChange("twitterUrl", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="youtube">YouTube URL</Label>
                    <Input
                      id="youtube"
                      placeholder="https://youtube.com/@yourchannel"
                      value={form.youtubeUrl ?? ""}
                      onChange={(e) => handleChange("youtubeUrl", e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appearance" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Theme Settings</CardTitle>
                <CardDescription>Customize the look and feel of your blog</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <Label>Color Scheme</Label>
                  <div className="flex gap-4">
                    <div className="flex items-center space-x-2">
                      <input type="radio" id="light" name="theme" className="h-4 w-4" defaultChecked />
                      <Label htmlFor="light">Light</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input type="radio" id="dark" name="theme" className="h-4 w-4" />
                      <Label htmlFor="dark">Dark</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <input type="radio" id="system" name="theme" className="h-4 w-4" />
                      <Label htmlFor="system">System</Label>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="custom-css">Custom CSS</Label>
                  <Textarea
                    id="custom-css"
                    placeholder="/* Add your custom styles here */"
                    className="font-mono text-sm"
                    rows={6}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Email Notifications</CardTitle>
                <CardDescription>Choose when to receive email alerts</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>New Comment</Label>
                      <p className="text-sm text-muted-foreground">
                        Email me when anyone posts a comment
                      </p>
                    </div>
                    <Switch
                      checked={form.emailOnComment}
                      onCheckedChange={(val) => handleChange("emailOnComment", val)}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Spam Detected</Label>
                      <p className="text-sm text-muted-foreground">
                        Email me when a comment is marked as spam
                      </p>
                    </div>
                    <Switch
                      checked={form.emailOnSpam}
                      onCheckedChange={(val) => handleChange("emailOnSpam", val)}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>New Like</Label>
                      <p className="text-sm text-muted-foreground">
                        Email me when someone likes a post
                      </p>
                    </div>
                    <Switch
                      checked={form.emailOnLike}
                      onCheckedChange={(val) => handleChange("emailOnLike", val)}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Manual Approval Required</Label>
                      <p className="text-sm text-muted-foreground">
                        Author must manually approve comments before they appear
                      </p>
                    </div>
                    <Switch
                      checked={form.requireApproval}
                      onCheckedChange={(val) => handleChange("requireApproval", val)}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Previously Approved Required</Label>
                      <p className="text-sm text-muted-foreground">
                        Comment author must have a previously approved comment
                      </p>
                    </div>
                    <Switch
                      checked={form.requirePreviousApproval}
                      onCheckedChange={(val) => handleChange("requirePreviousApproval", val)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="domains" className="space-y-6">
            <DomainsManager />
          </TabsContent>

          <TabsContent value="advanced" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Advanced Settings</CardTitle>
                <CardDescription>Developer and advanced configuration options</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Enable Debug Mode</Label>
                      <p className="text-sm text-muted-foreground">
                        Show detailed error messages and logs
                      </p>
                    </div>
                    <Switch />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Enable Caching</Label>
                      <p className="text-sm text-muted-foreground">
                        Cache pages for better performance
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Maintenance Mode</Label>
                      <p className="text-sm text-muted-foreground">
                        Temporarily disable public access to your blog
                      </p>
                    </div>
                    <Switch />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={!hasChanges || updateSettings.isPending}>
            {updateSettings.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Changes
          </Button>
        </div>
      </div>

      <MediaPicker
        open={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        type="image"
        onSelect={(media) => {
          handleChange("siteIcon", media.url);
          setShowMediaPicker(false);
        }}
      />
    </AdminLayout>
  );
};

export default Settings;

import { useState, useEffect, useRef } from "react";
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
import { useAllPages } from "@/hooks/usePages";
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
import { StaleNotice } from "@/components/StaleNotice";
import { ApiError, type SettingsResponse } from "@/lib/api";
import { toast } from "sonner";

// Sentinel value for the Select's "use the default home slug" option, since
// Radix Select items cannot use an empty string value.
const HOME_DEFAULT = "__default__";

/** What this screen edits; the look belongs to the Design screen. */
const ownSettings = ({ design: _design, designDraft: _designDraft, ...own }: SettingsResponse) => own;

const Settings = () => {
  const settingsQuery = useSettings();
  const updateSettings = useUpdateSettings();
  const pagesQuery = useAllPages();

  const publishedPages = (pagesQuery.data?.pages ?? []).filter(
    (page) => page.status === "published"
  );

  const [form, setForm] = useState<SettingsResponse | null>(null);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  /** The saved settings were changed elsewhere while this form had edits. */
  const [stale, setStale] = useState(false);
  const loaded = useRef<string | null>(null);

  const load = (data: SettingsResponse) => {
    loaded.current = JSON.stringify(ownSettings(data));
    setForm(data);
    setHasChanges(false);
    setStale(false);
  };

  // A background refetch must not replace what is being typed.
  useEffect(() => {
    const data = settingsQuery.data;
    if (!data || JSON.stringify(ownSettings(data)) === loaded.current) return;
    if (hasChanges) setStale(true);
    else load(data);
    // Only a new server copy matters here, not later edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsQuery.data]);

  useUnsavedGuard(hasChanges);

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
      // Sending the look from here could overwrite the Design screen's work.
      load(await updateSettings.mutateAsync(ownSettings(form)));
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
            <Skeleton className="h-10 w-full max-w-sm" />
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
        {stale && settingsQuery.data && (
          <StaleNotice onDiscard={() => load(settingsQuery.data!)} />
        )}
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 h-12 [&>button]:h-full sm:inline-flex sm:w-auto sm:h-10">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="comments">Comments</TabsTrigger>
            <TabsTrigger value="domains">Domains</TabsTrigger>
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
                  <Label htmlFor="author-name">Author name</Label>
                  <Input
                    id="author-name"
                    placeholder={form.siteTitle}
                    value={form.authorName ?? ""}
                    onChange={(e) => handleChange("authorName", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Shown as "Written by" on posts and recipe cards. Leave empty to use the site title.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Site Icon</Label>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border-2 border-dashed overflow-hidden">
                      {form.siteIcon ? (
                        <img src={form.siteIcon} alt="Site icon" className="w-full h-full object-cover" />
                      ) : (
                        <Upload className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <Button variant="outline" onClick={() => setShowMediaPicker(true)}>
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
                      type="url"
                      inputMode="url"
                      autoCapitalize="none"
                      placeholder="https://facebook.com/yourpage"
                      value={form.facebookUrl ?? ""}
                      onChange={(e) => handleChange("facebookUrl", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="instagram">Instagram URL</Label>
                    <Input
                      id="instagram"
                      type="url"
                      inputMode="url"
                      autoCapitalize="none"
                      placeholder="https://instagram.com/yourhandle"
                      value={form.instagramUrl ?? ""}
                      onChange={(e) => handleChange("instagramUrl", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="twitter">Twitter / X URL</Label>
                    <Input
                      id="twitter"
                      type="url"
                      inputMode="url"
                      autoCapitalize="none"
                      placeholder="https://x.com/yourhandle"
                      value={form.twitterUrl ?? ""}
                      onChange={(e) => handleChange("twitterUrl", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="youtube">YouTube URL</Label>
                    <Input
                      id="youtube"
                      type="url"
                      inputMode="url"
                      autoCapitalize="none"
                      placeholder="https://youtube.com/@yourchannel"
                      value={form.youtubeUrl ?? ""}
                      onChange={(e) => handleChange("youtubeUrl", e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="comments" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Comment Moderation</CardTitle>
                <CardDescription>Control which comments appear on your site</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label>Manual Approval Required</Label>
                      <p className="text-sm text-muted-foreground">
                        Author must manually approve comments before they appear
                      </p>
                    </div>
                    <Switch
                      className="shrink-0"
                      checked={form.requireApproval}
                      onCheckedChange={(val) => handleChange("requireApproval", val)}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label>Previously Approved Required</Label>
                      <p className="text-sm text-muted-foreground">
                        Comment author must have a previously approved comment
                      </p>
                    </div>
                    <Switch
                      className="shrink-0"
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
        </Tabs>

        <div className="sticky bottom-0 z-20 -mx-4 border-t bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 flex justify-end">
          <Button className="w-full md:w-auto" onClick={handleSave} disabled={!hasChanges || updateSettings.isPending}>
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

import { useState } from "react";
import { BlogComponent } from "./types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Plus, ImageIcon, ChevronUp, ChevronDown } from "lucide-react";
import { RichTextEditor } from "./RichTextEditor";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { MediaPicker } from "@/components/media/MediaPicker";
import {
  COMPONENT_SCHEMA,
  STYLE_FIELDS,
  mergeWithDefaults,
  getByPath,
  setByPath,
  type FieldDef,
  type ListFieldDef,
} from "./schema";

interface PropertyPanelProps {
  component: BlogComponent | null;
  onUpdate: (id: string, props: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}

export const PropertyPanel = ({ component, onUpdate, onDelete }: PropertyPanelProps) => {
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<string>("");

  if (!component) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-4 text-center">
        <p>Select a component to edit its properties</p>
      </div>
    );
  }

  const schema = COMPONENT_SCHEMA[component.type];
  // Merge over defaults so controls always reflect a complete prop set.
  const props = mergeWithDefaults(component.type, component.props);

  const setPath = (path: string, value: unknown) => {
    onUpdate(component.id, setByPath(props, path, value));
  };

  const openMedia = (path: string) => {
    setMediaTarget(path);
    setShowMediaPicker(true);
  };

  const renderField = (field: FieldDef, pathPrefix = "") => {
    const path = pathPrefix ? `${pathPrefix}.${field.key}` : field.key;
    const value = getByPath(props, path);

    switch (field.control) {
      case "text":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Input
              value={(value as string) ?? ""}
              placeholder={field.placeholder}
              onChange={(e) => setPath(path, e.target.value)}
            />
          </div>
        );

      case "textarea":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Textarea
              value={(value as string) ?? ""}
              placeholder={field.placeholder}
              rows={3}
              onChange={(e) => setPath(path, e.target.value)}
            />
          </div>
        );

      case "richtext":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <RichTextEditor
              content={(value as string) ?? ""}
              onChange={(html) => setPath(path, html)}
            />
          </div>
        );

      case "number":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Input
              type="number"
              value={value === undefined || value === null ? "" : String(value)}
              min={field.min}
              max={field.max}
              step={field.step}
              onChange={(e) =>
                setPath(path, e.target.value === "" ? undefined : Number(e.target.value))
              }
            />
          </div>
        );

      case "slider": {
        const num = typeof value === "number" ? value : field.min ?? 0;
        return (
          <div className="space-y-2" key={path}>
            <div className="flex items-center justify-between">
              <Label>{field.label}</Label>
              <span className="text-xs text-muted-foreground">
                {num}
                {field.unit ?? ""}
              </span>
            </div>
            <Slider
              value={[num]}
              min={field.min ?? 0}
              max={field.max ?? 100}
              step={field.step ?? 1}
              onValueChange={(v) => setPath(path, v[0])}
            />
          </div>
        );
      }

      case "select":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Select
              value={value === undefined || value === null ? "" : String(value)}
              onValueChange={(v) => {
                const match = field.options.find((o) => String(o.value) === v);
                setPath(path, match ? match.value : v);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {field.options.map((o) => (
                  <SelectItem key={String(o.value)} value={String(o.value)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );

      case "color": {
        const color = (value as string) || "";
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={color || "#000000"}
                onChange={(e) => setPath(path, e.target.value)}
                className="w-16 h-10 cursor-pointer p-1"
              />
              <Input
                value={color}
                placeholder="e.g. #111111 or empty for theme"
                onChange={(e) => setPath(path, e.target.value)}
                className="flex-1"
              />
              {color && (
                <Button variant="ghost" size="sm" onClick={() => setPath(path, "")}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        );
      }

      case "switch":
        return (
          <div className="flex items-center justify-between gap-3 py-1" key={path}>
            <div>
              <Label>{field.label}</Label>
              {field.help && (
                <p className="text-xs text-muted-foreground mt-0.5">{field.help}</p>
              )}
            </div>
            <Switch
              checked={Boolean(value)}
              onCheckedChange={(checked) => setPath(path, checked)}
            />
          </div>
        );

      case "image":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <div className="flex gap-2">
              <Input
                value={(value as string) ?? ""}
                placeholder="Image URL"
                onChange={(e) => setPath(path, e.target.value)}
                className="flex-1"
              />
              <Button variant="outline" size="icon" onClick={() => openMedia(path)}>
                <ImageIcon className="h-4 w-4" />
              </Button>
            </div>
            {value ? (
              <img
                src={value as string}
                alt=""
                className="w-full h-24 object-cover rounded-md border"
              />
            ) : null}
          </div>
        );

      case "list":
        return <ListEditor key={path} field={field} path={path} />;

      default:
        return null;
    }
  };

  const ListEditor = ({ field, path }: { field: ListFieldDef; path: string }) => {
    const items = (getByPath(props, path) as Record<string, unknown>[]) || [];

    const update = (next: Record<string, unknown>[]) => setPath(path, next);

    return (
      <div className="space-y-2">
        <Label>{field.label}</Label>
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {field.itemLabel ? field.itemLabel(item, index) : `Item ${index + 1}`}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...items];
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      update(next);
                    }}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={index === items.length - 1}
                    onClick={() => {
                      const next = [...items];
                      [next[index + 1], next[index]] = [next[index], next[index + 1]];
                      update(next);
                    }}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => update(items.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {field.itemFields.map((sub) => renderField(sub, `${path}.${index}`))}
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => update([...items, field.newItem()])}
        >
          <Plus className="h-4 w-4 mr-2" />
          {field.addLabel ?? "Add item"}
        </Button>
      </div>
    );
  };

  const contentFields = schema?.fields ?? [];
  const allFields: FieldDef[] = [...contentFields, ...STYLE_FIELDS];

  // Preserve first-seen group order.
  const groups: string[] = [];
  for (const f of allFields) {
    const g = f.group ?? "Content";
    if (!groups.includes(g)) groups.push(g);
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-foreground">
          {schema?.label ?? component.type}
        </h3>
        <Button size="sm" variant="destructive" onClick={() => onDelete(component.id)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-5">
          {groups.map((group) => {
            const fields = allFields.filter((f) => (f.group ?? "Content") === group);
            if (fields.length === 0) return null;
            return (
              <div key={group} className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group}
                  </span>
                  <Separator className="flex-1" />
                </div>
                {fields.map((f) => renderField(f))}
              </div>
            );
          })}
          {contentFields.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No content properties for this component.
            </p>
          )}
        </div>
      </ScrollArea>

      <MediaPicker
        open={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        type="image"
        onSelect={(media) => {
          if (mediaTarget) setPath(mediaTarget, media.url);
          setShowMediaPicker(false);
        }}
      />
    </div>
  );
};

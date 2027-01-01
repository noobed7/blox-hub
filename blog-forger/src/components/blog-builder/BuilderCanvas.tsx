import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import type { DataContext } from "./schema/binding";
import { cn } from "@/lib/utils";
import { GripVertical, Trash2 } from "lucide-react";

interface SortableItemProps {
  component: BlogComponent;
  isSelected: boolean;
  selectedId: string | null;
  onSelect: () => void;
  onDelete: () => void;
  dataContext?: DataContext;
}

const SortableItem = ({ component, isSelected, selectedId, onSelect, onDelete, dataContext }: SortableItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: component.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Create a component with callbacks for nested components
  const componentWithCallbacks = {
    ...component,
    selectedId,
    onSelect: (id: string) => {
      // For nested components, we need to handle selection differently
      // This will be called from within nested drop zones
      const event = new CustomEvent('component-select', { detail: { id } });
      window.dispatchEvent(event);
    },
    onDelete: (id: string) => {
      const event = new CustomEvent('component-delete', { detail: { id } });
      window.dispatchEvent(event);
    },
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative group",
        isDragging && "opacity-50 z-50"
      )}
      onClick={onSelect}
    >
      {/* Drag handle and actions */}
      <div className={cn(
        "absolute left-0 top-0 -translate-x-full pr-2 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1",
        isSelected && "opacity-100"
      )}>
        <button
          {...attributes}
          {...listeners}
          className="p-1.5 rounded bg-muted hover:bg-muted/80 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="p-1.5 rounded bg-destructive/10 hover:bg-destructive/20 text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <ComponentPreview 
        component={componentWithCallbacks} 
        isSelected={isSelected}
        dataContext={dataContext}
      />
    </div>
  );
};

interface BuilderCanvasProps {
  components: BlogComponent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  dataContext?: DataContext;
}

export const BuilderCanvas = ({ components, selectedId, onSelect, onDelete, dataContext }: BuilderCanvasProps) => {
  const { setNodeRef, isOver } = useDroppable({
    id: 'canvas',
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-h-full bg-background rounded-lg border-2 border-dashed border-border transition-colors",
        isOver && "border-primary bg-primary/5",
        components.length === 0 && "flex items-center justify-center"
      )}
    >
      {components.length === 0 ? (
        <div className="text-center p-8">
          <p className="text-muted-foreground text-lg mb-2">
            Drag and drop components here
          </p>
          <p className="text-sm text-muted-foreground">
            Start building your blog by adding components from the left panel
          </p>
        </div>
      ) : (
        <SortableContext
          items={components.map(c => c.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="px-10 space-y-2 py-4">
            {components.map((component) => (
              <SortableItem
                key={component.id}
                component={component}
                isSelected={selectedId === component.id}
                selectedId={selectedId}
                onSelect={() => onSelect(component.id)}
                onDelete={() => onDelete(component.id)}
                dataContext={dataContext}
              />
            ))}
          </div>
        </SortableContext>
      )}
    </div>
  );
};

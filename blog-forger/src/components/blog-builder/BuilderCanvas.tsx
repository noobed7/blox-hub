import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import { getComponentMeta } from "./ComponentPalette";
import type { DataContext } from "./schema/binding";
import { cn } from "@/lib/utils";
import { GripVertical, Trash2, ArrowUp, ArrowDown, Copy, Pencil } from "lucide-react";

interface SortableItemProps {
  component: BlogComponent;
  isSelected: boolean;
  selectedId: string | null;
  onSelect: () => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onEdit: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  label: string;
  dataContext?: DataContext;
  editing?: boolean;
}

const actionBtn =
  "inline-flex items-center justify-center rounded-md min-h-11 min-w-11 lg:min-h-0 lg:min-w-0 lg:p-1.5 bg-muted hover:bg-muted/80 text-foreground disabled:opacity-40 disabled:pointer-events-none";

const SortableItem = ({ component, isSelected, selectedId, onSelect, onDelete, onMove, onDuplicate, onEdit, canMoveUp, canMoveDown, label, dataContext, editing }: SortableItemProps) => {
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
      data-block-id={component.id}
      className={cn(
        "relative group",
        isDragging && "opacity-50 z-50"
      )}
      onClick={onSelect}
    >
      {/* Mobile / touch: action bar above the selected block (no hover needed) */}
      {isSelected && !editing && (
        <div
          className="lg:hidden flex items-center gap-1 mb-1 sticky top-[4.25rem] z-20 rounded-md bg-card border border-border p-1 shadow-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="flex-1 min-w-0 truncate px-2 text-xs font-medium text-muted-foreground">
            {label}
          </span>
          <button type="button" aria-label="Move up" disabled={!canMoveUp} onClick={() => onMove(-1)} className={actionBtn}>
            <ArrowUp className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Move down" disabled={!canMoveDown} onClick={() => onMove(1)} className={actionBtn}>
            <ArrowDown className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Edit block" onClick={onEdit} className={actionBtn}>
            <Pencil className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Duplicate block" onClick={onDuplicate} className={actionBtn}>
            <Copy className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Delete block"
            onClick={onDelete}
            className={cn(actionBtn, "bg-destructive/10 text-destructive hover:bg-destructive/20")}
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Desktop: side handle and actions (hover or selected) */}
      <div className={cn(
        "hidden lg:flex absolute left-0 top-0 -translate-x-full pr-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex-col gap-1",
        isSelected && "opacity-100"
      )}>
        <button
          type="button"
          aria-label="Drag to reorder"
          {...attributes}
          {...listeners}
          className="p-1.5 rounded bg-muted hover:bg-muted/80 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </button>
        <button type="button" aria-label="Move up" disabled={!canMoveUp}
          onClick={(e) => { e.stopPropagation(); onMove(-1); }} className={actionBtn}>
          <ArrowUp className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Move down" disabled={!canMoveDown}
          onClick={(e) => { e.stopPropagation(); onMove(1); }} className={actionBtn}>
          <ArrowDown className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Duplicate block"
          onClick={(e) => { e.stopPropagation(); onDuplicate(); }} className={actionBtn}>
          <Copy className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Delete block"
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
  onMove: (id: string, dir: -1 | 1) => void;
  onDuplicate: (id: string) => void;
  onEdit: (id: string) => void;
  dataContext?: DataContext;
  /** The phone editing panel is open, so the block's action bar would only cover it. */
  editing?: boolean;
}

export const BuilderCanvas = ({ components, selectedId, onSelect, onDelete, onMove, onDuplicate, onEdit, dataContext, editing }: BuilderCanvasProps) => {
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
            Your page is empty
          </p>
          <p className="text-sm text-muted-foreground">
            <span className="lg:hidden">Tap the + button to add your first block.</span>
            <span className="hidden lg:inline">Drag components here from the left panel, or click one to add it.</span>
          </p>
        </div>
      ) : (
        <SortableContext
          items={components.map(c => c.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="px-2 lg:px-10 space-y-2 py-4">
            {components.map((component, i) => (
              <SortableItem
                key={component.id}
                component={component}
                isSelected={selectedId === component.id}
                selectedId={selectedId}
                onSelect={() => onSelect(component.id)}
                onDelete={() => onDelete(component.id)}
                onMove={(dir) => onMove(component.id, dir)}
                onDuplicate={() => onDuplicate(component.id)}
                onEdit={() => onEdit(component.id)}
                canMoveUp={i > 0}
                canMoveDown={i < components.length - 1}
                label={getComponentMeta(component.type)?.label ?? component.type}
                dataContext={dataContext}
                editing={editing}
              />
            ))}
          </div>
        </SortableContext>
      )}
    </div>
  );
};

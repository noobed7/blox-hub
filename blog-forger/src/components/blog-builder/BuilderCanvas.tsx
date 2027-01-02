import { createContext, useContext } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import { getComponentMeta } from "./ComponentPalette";
import { ColumnContext, type ColumnProps } from "./columns";
import { moveTargets, type Place } from "./tree";
import type { DataContext } from "./schema/binding";
import { cn } from "@/lib/utils";
import { GripVertical, Trash2, ArrowUp, ArrowDown, ArrowRightLeft, Copy, Pencil, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface BuilderCanvasProps {
  components: BlogComponent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onMoveTo: (id: string, place: Place, index?: number) => void;
  onDuplicate: (id: string) => void;
  onEdit: (id: string) => void;
  /** "Add a block" inside a column. */
  onAddTo: (place: NonNullable<Place>) => void;
  /** Column that the next added block goes into. */
  addTarget?: Place;
  dataContext?: DataContext;
  /** The phone editing panel is open, so the block's action bar would only cover it. */
  editing?: boolean;
}

const CanvasContext = createContext<BuilderCanvasProps | null>(null);
const useCanvas = () => useContext(CanvasContext)!;

const actionBtn =
  "inline-flex items-center justify-center rounded-md min-h-11 min-w-11 lg:min-h-0 lg:min-w-0 lg:p-1.5 bg-muted hover:bg-muted/80 text-foreground disabled:opacity-40 disabled:pointer-events-none";

interface ActionsProps {
  id: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  iconClass: string;
  /** The side column on computers has no edit button: the panel is already open. */
  withEdit?: boolean;
}

/** The buttons of one block; the same set wherever the block sits. */
const BlockActions = ({ id, canMoveUp, canMoveDown, iconClass, withEdit }: ActionsProps) => {
  const { components, onMove, onMoveTo, onEdit, onDuplicate, onDelete } = useCanvas();
  const targets = moveTargets(components, id);
  const run = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };
  return (
    <>
      <button type="button" aria-label="Move up" disabled={!canMoveUp} onClick={run(() => onMove(id, -1))} className={actionBtn}>
        <ArrowUp className={iconClass} />
      </button>
      <button type="button" aria-label="Move down" disabled={!canMoveDown} onClick={run(() => onMove(id, 1))} className={actionBtn}>
        <ArrowDown className={iconClass} />
      </button>
      {targets.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Move to another column" onClick={(e) => e.stopPropagation()} className={actionBtn}>
              <ArrowRightLeft className={iconClass} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            {targets.map((t) => (
              <DropdownMenuItem key={t.label} className="min-h-11 lg:min-h-0" onSelect={() => onMoveTo(id, t.place, t.index)}>
                {t.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {withEdit && (
        <button type="button" aria-label="Edit block" onClick={run(() => onEdit(id))} className={actionBtn}>
          <Pencil className={iconClass} />
        </button>
      )}
      <button type="button" aria-label="Duplicate block" onClick={run(() => onDuplicate(id))} className={actionBtn}>
        <Copy className={iconClass} />
      </button>
      <button
        type="button"
        aria-label="Delete block"
        onClick={run(() => onDelete(id))}
        className={cn(actionBtn, "bg-destructive/10 text-destructive hover:bg-destructive/20")}
      >
        <Trash2 className={iconClass} />
      </button>
    </>
  );
};

interface SortableItemProps {
  component: BlogComponent;
  place: Place;
  canMoveUp: boolean;
  canMoveDown: boolean;
}

const SortableItem = ({ component, place, canMoveUp, canMoveDown }: SortableItemProps) => {
  const { selectedId, onSelect, dataContext, editing } = useCanvas();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: component.id,
    data: { place },
  });
  const isSelected = selectedId === component.id;
  const nested = place !== null;
  const label = getComponentMeta(component.type)?.label ?? component.type;
  const actions = { id: component.id, canMoveUp, canMoveDown };

  const dragHandle = (className: string) => (
    <button
      type="button"
      aria-label="Drag to reorder"
      {...attributes}
      {...listeners}
      onClick={(e) => e.stopPropagation()}
      className={cn("p-1.5 rounded bg-muted hover:bg-muted/80 cursor-grab active:cursor-grabbing", className)}
    >
      <GripVertical className="h-4 w-4 text-muted-foreground" />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-block-id={component.id}
      className={cn("relative group/block", isDragging && "opacity-50 z-50")}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(component.id);
      }}
    >
      {/* Action bar above the selected block (no hover needed). Blocks in a column
          use it on computers too, where a side column would cover the neighbour. */}
      {isSelected && !editing && (
        <div
          role="toolbar"
          aria-label={`${label} actions`}
          className={cn(
            "flex flex-wrap items-center gap-1 mb-1 sticky top-[4.25rem] z-20 rounded-md bg-card border border-border p-1 shadow-sm",
            !nested && "lg:hidden"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {nested && dragHandle("hidden lg:block")}
          <span className="flex-1 min-w-0 truncate px-2 text-xs font-medium text-muted-foreground">
            {label}
          </span>
          <BlockActions {...actions} iconClass="h-5 w-5 lg:h-4 lg:w-4" withEdit />
        </div>
      )}

      {/* Computers: side handle and actions (hover or selected) */}
      {!nested && (
        <div className={cn(
          "hidden lg:flex absolute left-0 top-0 -translate-x-full pr-2 opacity-0 group-hover/block:opacity-100 focus-within:opacity-100 transition-opacity flex-col gap-1",
          isSelected && "opacity-100"
        )}>
          {dragHandle("")}
          <BlockActions {...actions} iconClass="h-4 w-4" />
        </div>
      )}
      {nested && !isSelected && dragHandle("hidden lg:group-hover/block:block absolute right-1 top-1 z-10")}

      <ComponentPreview component={component} isSelected={isSelected} dataContext={dataContext} />
    </div>
  );
};

/** A sortable list of blocks: the page itself or one column. */
const BlockList = ({ blocks, place, className }: { blocks: BlogComponent[]; place: Place; className: string }) => (
  <SortableContext items={blocks.map((c) => c.id)} strategy={verticalListSortingStrategy}>
    <div className={className}>
      {blocks.map((component, i) => (
        <SortableItem
          key={component.id}
          component={component}
          place={place}
          canMoveUp={i > 0}
          canMoveDown={i < blocks.length - 1}
        />
      ))}
    </div>
  </SortableContext>
);

const Column = ({ parentId, zone, blocks, label }: ColumnProps) => {
  const { onAddTo, addTarget } = useCanvas();
  const place = { parentId, zone };
  const { setNodeRef, isOver } = useDroppable({
    id: `${parentId}-${zone === "leftContent" ? "left" : "right"}`,
    data: { place, column: true },
  });
  const targeted = addTarget?.parentId === parentId && addTarget.zone === zone;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex min-h-[200px] flex-col gap-2 rounded-lg border-2 border-dashed p-2 transition-colors",
        blocks.length === 0 && "justify-center",
        (isOver || targeted) && "border-primary bg-primary/5"
      )}
    >
      {blocks.length === 0 ? (
        <div className="text-center px-4 text-muted-foreground">
          <p className="font-medium mb-1">{label}</p>
          <p className="hidden lg:block text-xs">Drag components here</p>
        </div>
      ) : (
        <BlockList blocks={blocks} place={place} className="space-y-2" />
      )}
      <button
        type="button"
        aria-label={`Add block to ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          onAddTo(place);
        }}
        className="inline-flex min-h-11 items-center justify-center gap-1 rounded-md border border-dashed border-border bg-card/60 px-2 text-sm text-muted-foreground hover:border-primary hover:text-foreground"
      >
        <Plus className="h-4 w-4" /> Add block here
      </button>
    </div>
  );
};

const renderColumn = (props: ColumnProps) => <Column {...props} />;

export const BuilderCanvas = (props: BuilderCanvasProps) => {
  const { components } = props;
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
        <CanvasContext.Provider value={props}>
          <ColumnContext.Provider value={renderColumn}>
            <BlockList blocks={components} place={null} className="px-2 lg:px-10 space-y-2 py-4" />
          </ColumnContext.Provider>
        </CanvasContext.Provider>
      )}
    </div>
  );
};

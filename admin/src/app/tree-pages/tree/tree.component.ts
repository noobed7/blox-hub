import {
    AfterViewInit,
    Component,
    ElementRef,
    HostListener, OnDestroy,
    OnInit,
    QueryList,
    ViewChildren,
} from "@angular/core";

import * as TaskTreeActions from "../store/actions/tree.actions";
import {selectLoading, selectTreeData} from "../store/selectors/tree.selectors";
import {Store} from "@ngrx/store";
import {Observable, Subscription} from "rxjs";
import {cloneDeep} from "lodash-es";
import {TreeNode} from "../models/tree.model";
import {treeData} from "../data/data";
import {UtilityService} from "../utility/utility.service";
import Swal from "sweetalert2";
import {findNodeById} from "../utility/tree.helpers";

@Component({
    selector: "app-tree",
    templateUrl: "./tree.component.html",
    styleUrls: ["./tree.component.scss"],
})
export class TreeComponent implements OnInit, AfterViewInit, OnDestroy {
    @ViewChildren("menuContent") menuContents!: QueryList<ElementRef>;
    treeData$: Observable<TreeNode[]>;
    treeData: TreeNode[] = [];
    loading$: Observable<boolean>;
    private loadingSubscription: Subscription;

    private tempTreeData: TreeNode[] = [];
    private activeMenuIndex: number | null = null;

    // Listen for clicks anywhere in the document to close the menu if clicked outside
    @HostListener("document:click", ["$event"])
    handleClickOutside(event: MouseEvent) {
        if (this.activeMenuIndex !== null) {
            const activeMenuElement =
                this.menuContents.toArray()[this.activeMenuIndex]?.nativeElement;
            if (!activeMenuElement.contains(event.target)) {
                this.closeAllMenus(); // Close the menu if click is outside
            }
        }
    }

    constructor(private store: Store, private _utilityService: UtilityService) {
        this.treeData$ = this.store.select(selectTreeData);
        this.loading$ = this.store.select(selectLoading);
    }

    ngOnInit(): void {
        this.treeData$.subscribe((res) => {
            const filteredTreeData = res ? res.filter((item) => item != null) : [];
            this.treeData = cloneDeep(filteredTreeData);
            this.tempTreeData = cloneDeep(filteredTreeData);
        });
        localStorage.getItem("tree")
            ? this.store.dispatch(
                TaskTreeActions.loadTreeSuccess({
                    tree: JSON.parse(localStorage.getItem("tree")!),
                })
            )
            : this.store.dispatch(
                TaskTreeActions.loadTreeSuccess({
                    tree: treeData
                })
            );

        this.loadingSubscription = this.loading$.subscribe((loading) => {
            if (loading) {
                Swal.fire({
                    title: "Loading...",
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    },
                });
            } else {
                Swal.close();
            }
        });
    }

    onSaveTree() {
        // Get the current tree data from the store.
        // Depending on your implementation, you could use a snapshot or dispatch an action with the tree data.
        this.treeData$.subscribe(tree => {
            this.store.dispatch(TaskTreeActions.saveTreeRequest({tree}));
        }).unsubscribe();
    }

    ngAfterViewInit(): void {
        this.store.subscribe(function (data: unknown) {
            if (data["tree"].tree.entities) {
                const entitiesArray = Object.keys(data["tree"].tree.entities).map(
                    (key) => ({
                        ...data["tree"]!.tree.entities[key],
                    })
                );
                localStorage.setItem("tree", JSON.stringify(entitiesArray));
            }
        });
    }

    ngOnDestroy(): void {
        if (this.loadingSubscription) {
            this.loadingSubscription.unsubscribe();
        }
        this.closeAllMenus();
    }

    // Toggle menu visibility for the clicked menu
    onMenuClick(event: MouseEvent) {
        const clickedMenuIcon = event.currentTarget as HTMLElement;

        // Find the menuContent sibling of the clicked menu icon
        const menuContent = clickedMenuIcon.nextElementSibling as HTMLElement;

        // Find the index of the clicked menu's content in the ViewChildren array
        const menuIndex = this.menuContents
            .toArray()
            .findIndex((menu) => menu.nativeElement.id === menuContent.id);

        if (this.activeMenuIndex !== menuIndex) {
            // Close any previously open menu
            this.closeAllMenus();
            menuContent.classList.remove("d-none"); // Open the current menu
            this.activeMenuIndex = menuIndex;
        } else {
            // If the same menu is clicked again, close it
            menuContent.classList.add("d-none");
            this.activeMenuIndex = null;
        }

        event.stopPropagation(); // Prevent event from bubbling up
    }

    // Add a new node above the selected node
    addNodeBelow(parentId: string | null, rootLevel = false) {
        this.store.dispatch(TaskTreeActions.addNodeBelow({parentId, rootLevel}));
    }

    // Add a new node below the selected node
    moveNodeUp(nodeId: string) {
        this.store.dispatch(TaskTreeActions.moveNodeUp({nodeId}));
    }

    // Move the selected node down
    moveNodeDown(nodeId: string) {
        this.store.dispatch(TaskTreeActions.moveNodeDown({nodeId}));
    }

    // Delete the selected node
    deleteNode(nodeId: string) {
        if (this.treeData.length === 1 && this.treeData[0].id === nodeId) {
            Swal.fire({
                title: 'Cannot delete the last node',
                text: 'At least one node is required in the tree',
                icon: 'error',
            });
            return;
        }
        Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            customClass: {
                confirmButton: 'btn btn-success',
                cancelButton: 'btn btn-danger',
            },
            confirmButtonText: 'Yes, delete it!',
            buttonsStyling: false
        }).then((result) => {
            if (result.value) {
                this.store.dispatch(TaskTreeActions.deleteNode({nodeId}));
                Swal.fire(
                    {
                        title: 'Deleted!',
                        text: 'Your node has been deleted.',
                        icon: 'success',
                        customClass: {
                            confirmButton: "btn btn-success",
                        },
                        buttonsStyling: false
                    }
                )
            }
        })
    }

    // Toggle the expanded state of the selected node
    toggleNode(node: TreeNode, parent: TreeNode | null) {
        // Toggle expanded state for the node
        const updatedNode = {...node, expanded: !node.expanded};

        if (parent) {
            // Update the child node within the parent and dispatch the update
            const updatedChildren = parent.children?.map((child) =>
                child.id === node.id ? updatedNode : child
            );

            const updatedParent = {...parent, children: updatedChildren};

            // Dispatch the action to update the parent node in the store
            this.store.dispatch(
                TaskTreeActions.updateRootLevelTree({
                    changes: updatedParent,
                    id: parent.id,
                })
            );
        } else {
            // If it's a root node, directly dispatch the update for this node
            this.store.dispatch(
                TaskTreeActions.updateRootLevelTree({
                    changes: updatedNode,
                    id: updatedNode.id,
                })
            );
        }
    }

    // Add a new node to the tree
    addNode(parent: TreeNode) {
        const newNode: TreeNode = {
            id: Math.random().toString(36).substr(2, 9),
            name: "New Node",
            isEditing: false,
            expanded: false,
        };
        this.store.dispatch(
            TaskTreeActions.addNode({parentId: parent.id, newNode})
        );
    }

    // Enable editing for the selected node
    nodeEditEnable(node: TreeNode) {
        let data = {...node};
        data.isEditing = true;
        this.store.dispatch(
            TaskTreeActions.updateTree({node: {changes: data, id: data.id}})
        );
        const firstParentId = this._utilityService.getTopLevelParentId(
            node.id,
            this.treeData
        ) as string;
        this.store.dispatch(
            TaskTreeActions.updateChildNode({parentId: firstParentId, child: data})
        );
    }

    // Save the node's name after editing completes
    saveNodeName(node: TreeNode) {
        if (!node.name) {
            Swal.fire({
                title: 'Name cannot be empty',
                icon: 'error',
            });
            return;
        }

        if (node.name.length > 50) {
            Swal.fire({
                title: 'Name cannot exceed 50 characters',
                icon: 'error',
            });
            return;
        }

        this.store.dispatch(
            TaskTreeActions.updateNodeName({nodeId: node.id, newName: node.name})
        );
    }

    isMoveUpDisabled(index: number): boolean {
        return index === 0;
    }

    isMoveDownDisabled(parent: TreeNode | null, index: number): boolean {
        const children = parent ? parent.children! : this.treeData;
        return index === children.length - 1;
    }

    isLastNode(parentNode, node): boolean {
        return parentNode.children[parentNode.children.length - 1] === node;
    }

    isParentLastNode(nodeIndex: number): boolean {
        if (this.treeData.length === 2) {
            return false;
        }
        return nodeIndex === this.treeData.length - 1;
    }

    // Close all menus by adding 'd-none' to all menu elements
    private closeAllMenus() {
        this.menuContents.forEach((menu) =>
            menu.nativeElement.classList.add("d-none")
        );
        this.activeMenuIndex = null;
    }
}
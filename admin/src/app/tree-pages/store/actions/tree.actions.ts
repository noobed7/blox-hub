import {Update} from "@ngrx/entity";
import {createAction, props} from "@ngrx/store";
import {TreeNode} from "app/tree-pages/models/tree.model";

export const loadTreeSuccess = createAction('[tree] Load tree Success', props<{ tree: TreeNode[] }>());

export const updateTree = createAction('[tree] Update tree', props<{ node: Update<TreeNode> }>());

export const updateChildNode = createAction(
    '[Task Tree] Update Child Node',
    props<{ parentId: string; child: TreeNode }>() // assuming TreeNode includes the updated child
);

export const addNodeBelow = createAction(
    '[Task Tree] Add Node Below',
    props<{ parentId: string | null; rootLevel: boolean; }>()
);

export const updateNodeName = createAction(
    '[Task Tree] Update Node Name',
    props<{ nodeId: string; newName: string }>()
);

export const moveNodeUp = createAction(
    '[Task Tree] Move Node Up',
    props<{ nodeId: string }>()
);

export const moveNodeDown = createAction(
    '[Task Tree] Move Node Down',
    props<{ nodeId: string }>()
);

export const deleteNode = createAction(
    '[Task Tree] Delete Node',
    props<{ nodeId: string }>()
);

export const addNode = createAction(
    '[Task Tree] Add Node',
    props<{ parentId: string, newNode: TreeNode }>() // Accept parentId and new node data
);

export const updateRootLevelTree = createAction(
    '[Tree] Update TreeNode',
    props<{ changes: Partial<TreeNode>, id: string }>()
);

export const saveTreeRequest = createAction(
    "[Tree] Save Tree Request",
    props<{ tree: TreeNode[] }>()  // Pass the full tree data from the store
);

export const saveTreeSuccess = createAction(
    "[Tree] Save Tree Success",
    props<{ tree: TreeNode[] }>()
);

export const saveTreeFailure = createAction(
    "[Tree] Save Tree Failure",
    props<{ error: any }>()
);
import {createReducer, on} from '@ngrx/store';
import * as TaskTreeActions from '../actions/tree.actions';
import {createEntityAdapter, Dictionary, EntityAdapter, EntityState} from '@ngrx/entity';
import {TreeNode} from 'app/tree-pages/models/tree.model';
import {
    addNodeAtSameLevelInTree,
    addChildNodeToTree,
    deleteNodeFromTree,
    moveNodeDownInTree,
    moveNodeUpInTree,
    updateChildInTree,
    updateNodeInTree,
    updateNodeNameInTree
} from 'app/tree-pages/utility/tree.helpers';

export const featureKey = 'tree';

export interface State extends EntityState<TreeNode> {
    treeData: TreeNode[];
    loading: boolean;
    error?: any;
}

export const adapter: EntityAdapter<TreeNode> = createEntityAdapter<TreeNode>({
    selectId: (tree: TreeNode) => tree.id
});

export const initialState: State = adapter.getInitialState({
    treeData: [],
    loading: false,
    error: null
})

export const taskTreeReducer = createReducer(
    initialState,
    on(TaskTreeActions.loadTreeSuccess, (state, {tree}) =>
        adapter.setAll(tree, {...state, loading: false, error: null})
    ),
    // Handle the updateTree action
    on(TaskTreeActions.updateTree, (state, {node}) =>
        adapter.updateOne(
            {
                changes: node.changes,
                id: node.id as string
            },
            state
        )
    ),
    // Handle the updateChildNode action
    on(TaskTreeActions.updateChildNode, (state, {parentId, child}) => {
        const parentNode = state.entities[parentId];

        if (!parentNode || !parentNode.children) {
            return state; // If parent or children don't exist, return current state
        }

        // Update the children array using the recursive function
        const updatedChildren = updateChildInTree(parentNode.children, child);
        // Update the parent node with the new children array
        return adapter.updateOne(
            {id: parentId, changes: {...parentNode, children: updatedChildren}},
            state
        );
    }),

    // Add Node Below at same level
    on(TaskTreeActions.addNodeBelow, (state, {parentId, rootLevel}) => {
        const updatedTree = addNodeAtSameLevelInTree(state.entities, parentId, rootLevel);
        console.log(updatedTree, "updatedTree");
        return {
            ...state,
            entities: updatedTree,
            ids: Object.keys(updatedTree)
        };
    }),
    // Update Root Level Tree
    on(TaskTreeActions.updateRootLevelTree, (state, {changes, id}) => {
        const updatedTree = updateNodeInTree(state.entities, id, changes) as Dictionary<TreeNode>;
        return {
            ...state,
            entities: updatedTree
        }
    }),
    // Add child Node
    on(TaskTreeActions.addNode, (state, {parentId, newNode}) => {
        const updatedEntities = addChildNodeToTree(state.entities, parentId, newNode) as Dictionary<TreeNode>;
        return {
            ...state,
            entities: updatedEntities,
            ids: Object.keys(updatedEntities)
        };
    }),
    // Move Node Up
    on(TaskTreeActions.moveNodeUp, (state, {nodeId}) => {
        const updatedEntities = moveNodeUpInTree(state.entities, nodeId);
        return {
            ...state,
            entities: updatedEntities,
            ids: Object.keys(updatedEntities)
        };
    }),
    // Move Node Down
    on(TaskTreeActions.moveNodeDown, (state, {nodeId}) => {
        const updatedEntities = moveNodeDownInTree(state.entities, nodeId);
        return {
            ...state,
            entities: updatedEntities,
            ids: Object.keys(updatedEntities)
        };
    }),
    // Delete Node
    on(TaskTreeActions.deleteNode, (state, {nodeId}) => {
        const updatedTree = deleteNodeFromTree(state.entities, nodeId) as Dictionary<TreeNode>;
        return {
            ...state,
            entities: updatedTree,
            ids: Object.keys(updatedTree)
        };
    }),
    // Update Node Name
    on(TaskTreeActions.updateNodeName, (state, {nodeId, newName}) => {
        const updatedTree = updateNodeNameInTree(state.entities, nodeId, newName) as Dictionary<TreeNode>;
        return {
            ...state,
            entities: updatedTree
        };
    }),

    on(TaskTreeActions.saveTreeRequest, state => ({
        ...state,
        loading: true,
        error: null
    })),
    on(TaskTreeActions.saveTreeSuccess, (state, {tree}) =>
        adapter.setAll(tree, {...state, loading: false})
    ),
    on(TaskTreeActions.saveTreeFailure, (state, {error}) => ({
        ...state,
        loading: false,
        error
    }))
);

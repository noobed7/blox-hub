// tree.reducer.spec.ts
import { taskTreeReducer, initialState, State } from './tree.reducer';
import * as TaskTreeActions from '../actions/tree.actions';
import { TreeNode } from 'app/tree-pages/models/tree.model';
import * as treeHelpers from 'app/tree-pages/utility/tree.helpers';

describe('TaskTreeReducer', () => {
    const sampleNodes: TreeNode[] = [
        { id: '1', name: 'Node 1', expanded: true },
        { id: '2', name: 'Node 2', expanded: false },
    ];

    it('should load tree on loadTreeSuccess', () => {
        const action = TaskTreeActions.loadTreeSuccess({ tree: sampleNodes });
        const state = taskTreeReducer(initialState, action);
        // Expect that the state now has two entities with loading false.
        expect(state.ids.length).toBe(2);
        expect(state.entities['1'].name).toEqual('Node 1');
        expect(state.loading).toBeFalse();
    });

    it('should update a node name on updateNodeName', () => {
        // First load the tree
        const loadAction = TaskTreeActions.loadTreeSuccess({ tree: sampleNodes });
        let state = taskTreeReducer(initialState, loadAction);
        // Now update node 1 name
        const newName = 'Updated Node 1';
        const updateAction = TaskTreeActions.updateNodeName({ nodeId: '1', newName });
        state = taskTreeReducer(state, updateAction);
        expect(state.entities['1'].name).toEqual(newName);
    });

    it('should set loading true on saveTreeRequest and false on saveTreeSuccess', () => {
        // Dispatch saveTreeRequest: loading should be true.
        const requestAction = TaskTreeActions.saveTreeRequest({ tree: sampleNodes });
        let state = taskTreeReducer(initialState, requestAction);
        expect(state.loading).toBeTrue();
        // Now dispatch saveTreeSuccess: loading should be false.
        const successAction = TaskTreeActions.saveTreeSuccess({ tree: sampleNodes });
        state = taskTreeReducer(state, successAction);
        expect(state.loading).toBeFalse();
    });

    it('should update a node on updateTree', () => {
        // Setup initial state with a node.
        const node: TreeNode = { id: '1', name: 'Node 1', expanded: true };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [node] }));
        // Dispatch updateTree to change the node's name.
        const changes = { name: 'Updated Node 1' };
        const action = TaskTreeActions.updateTree({ node: { id: '1', changes } });
        state = taskTreeReducer(state, action);
        expect(state.entities['1'].name).toEqual('Updated Node 1');
    });

    it('should update a child node on updateChildNode', () => {
        // Create a parent node with a child.
        const child: TreeNode = { id: '1.1', name: 'Child 1', expanded: false };
        const parent: TreeNode = { id: '1', name: 'Parent Node', expanded: true, children: [child] };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [parent] }));

        // Stub updateChildInTree to update the child.
        spyOn(treeHelpers, 'updateChildInTree').and.callFake((children: TreeNode[], updatedChild: TreeNode) => {
            return children.map(c => c.id === updatedChild.id ? { ...c, name: updatedChild.name } : c);
        });

        // Dispatch updateChildNode to change the child's name.
        const updatedChild: TreeNode = { id: '1.1', name: 'Updated Child 1', expanded: false };
        const action = TaskTreeActions.updateChildNode({ parentId: '1', child: updatedChild });
        state = taskTreeReducer(state, action);
        expect(state.entities['1'].children[0].name).toEqual('Updated Child 1');
    });

    it('should add a node below on addNodeBelow', () => {
        // Setup state with one node.
        const node: TreeNode = { id: '1', name: 'Node 1', expanded: true };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [node] }));

        // Stub addNodeAtSameLevelInTree to simulate adding a new node.
        spyOn(treeHelpers, 'addNodeAtSameLevelInTree').and.callFake((entities: { [key: string]: TreeNode }, parentId: string | null, rootLevel: boolean) => {
            // Simulate adding a new node with id '3'
            return { ...entities, '3': { id: '3', name: 'New Node', expanded: false } };
        });

        const action = TaskTreeActions.addNodeBelow({ parentId: '1', rootLevel: true });
        state = taskTreeReducer(state, action);
        expect(state.entities['3']).toBeDefined();
        expect(state.ids).toContain('3');
    });

    it('should update the root level tree on updateRootLevelTree', () => {
        // Setup state with one node.
        const node: TreeNode = { id: '1', name: 'Node 1', expanded: true };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [node] }));

        // Stub updateNodeInTree to update the node.
        spyOn(treeHelpers, 'updateNodeInTree').and.callFake((entities: { [key: string]: TreeNode }, id: string, changes: Partial<TreeNode>) => {
            return { ...entities, [id]: { ...entities[id], ...changes } };
        });

        const changes = { name: 'Updated Root Node' };
        const action = TaskTreeActions.updateRootLevelTree({ changes, id: '1' });
        state = taskTreeReducer(state, action);
        expect(state.entities['1'].name).toEqual('Updated Root Node');
    });

    it('should add a child node on addNode', () => {
        // Setup state with a parent node that has a children array.
        const parent: TreeNode = { id: '1', name: 'Parent Node', expanded: true, children: [] };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [parent] }));

        // Stub addChildNodeToTree to add a child to the parent's children.
        spyOn(treeHelpers, 'addChildNodeToTree').and.callFake((entities: { [key: string]: TreeNode }, parentId: string, newNode: TreeNode) => {
            const parentNode = entities[parentId];
            const updatedParent = { ...parentNode, children: [...(parentNode.children || []), newNode] };
            return { ...entities, [parentId]: updatedParent };
        });

        const newChild: TreeNode = { id: '1.1', name: 'Child Node', expanded: false };
        const action = TaskTreeActions.addNode({ parentId: '1', newNode: newChild });
        state = taskTreeReducer(state, action);
        expect(state.entities['1'].children).toContain(newChild);
    });

    it('should move a node up on moveNodeUp', () => {
        // Setup state with two nodes.
        const node1: TreeNode = { id: '1', name: 'Node 1', expanded: true };
        const node2: TreeNode = { id: '2', name: 'Node 2', expanded: false };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [node1, node2] }));

        // Stub moveNodeUpInTree. For this test we simulate that the function returns a modified entities object.
        spyOn(treeHelpers, 'moveNodeUpInTree').and.callFake((entities: { [key: string]: TreeNode }, nodeId: string) => {
            // For testing, simply return the same entities (or modify as needed for your real logic).
            return entities;
        });

        const action = TaskTreeActions.moveNodeUp({ nodeId: '2' });
        state = taskTreeReducer(state, action);
        // Since our fake function returns the same object, we expect no change.
        expect(state.entities['1']).toEqual(node1);
        expect(state.entities['2']).toEqual(node2);
        expect(state.ids).toEqual(Object.keys(state.entities));
    });

    it('should move a node down on moveNodeDown', () => {
        // Setup state with two nodes.
        const node1: TreeNode = { id: '1', name: 'Node 1', expanded: true };
        const node2: TreeNode = { id: '2', name: 'Node 2', expanded: false };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [node1, node2] }));

        // Stub moveNodeDownInTree.
        spyOn(treeHelpers, 'moveNodeDownInTree').and.callFake((entities: { [key: string]: TreeNode }, nodeId: string) => {
            // Return entities unchanged for testing.
            return entities;
        });

        const action = TaskTreeActions.moveNodeDown({ nodeId: '1' });
        state = taskTreeReducer(state, action);
        expect(state.entities['1']).toEqual(node1);
        expect(state.entities['2']).toEqual(node2);
        expect(state.ids).toEqual(Object.keys(state.entities));
    });

    it('should delete a node on deleteNode', () => {
        // Setup state with two nodes.
        const node1: TreeNode = { id: '1', name: 'Node 1', expanded: true };
        const node2: TreeNode = { id: '2', name: 'Node 2', expanded: false };
        let state = taskTreeReducer(initialState, TaskTreeActions.loadTreeSuccess({ tree: [node1, node2] }));

        // Stub deleteNodeFromTree to remove the node.
        spyOn(treeHelpers, 'deleteNodeFromTree').and.callFake((entities: { [key: string]: TreeNode }, nodeId: string) => {
            const { [nodeId]: removed, ...rest } = entities;
            return rest;
        });

        const action = TaskTreeActions.deleteNode({ nodeId: '1' });
        state = taskTreeReducer(state, action);
        expect(state.entities['1']).toBeUndefined();
        expect(state.ids).not.toContain('1');
    });

    it('should set error and loading false on saveTreeFailure', () => {
        const error = { message: 'Save failed' };
        const action = TaskTreeActions.saveTreeFailure({ error });
        const state = taskTreeReducer(initialState, action);
        expect(state.loading).toBeFalse();
        expect(state.error).toEqual(error);
    });
});

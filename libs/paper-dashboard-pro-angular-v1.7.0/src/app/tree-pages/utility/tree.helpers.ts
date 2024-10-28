import { Dictionary } from "@ngrx/entity";
import { TreeNode } from "../models/tree.model";

// Recursive function to delete a node from the tree
export function deleteNodeFromTree(tree: unknown, nodeId: string): Dictionary<TreeNode> | TreeNode[]{
    if (Array.isArray(tree)) {
    // If the tree is an array, map over it and filter out the node with the matching ID
    return tree
        .map(node => {
        if (node.children) {
            // Recursively check the children if present
            return { ...node, children: deleteNodeFromTree(node.children, nodeId) };
        }
        return node;
        })
        .filter(node => node.id !== nodeId); // Remove the node with the matching ID
    } else {
    // If the tree is an object (dictionary), we handle it similarly
    return Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
        const node = tree[key];
        if (node.id === nodeId) {
            // Skip adding this node to acc if its ID matches the one we want to delete
            return acc;
        }

        if (node.children) {
            // Recursively update the children if present
            acc[key] = { ...node, children: deleteNodeFromTree(node.children, nodeId) };
        } else {
            // Add the node as it is if no children or no matching ID
            acc[key] = node;
        }

        return acc;
    }, {});
    }
}
// Recursive function to update node name in the tree
export function updateNodeNameInTree(tree: unknown, nodeId: string, newName: string):Dictionary<TreeNode> | TreeNode[] {
    if (Array.isArray(tree)) {
        // If the tree is an array, we map over it
        return tree.map(node => {
            if (node.id === nodeId) {
                // If the ID matches, update the name
                return { ...node, name: newName, isEditing: false };
            }
    
            if (node.children) {
                // Recursively update the children
                return { ...node, children: updateNodeNameInTree(node.children, nodeId, newName) };
            }
    
            return node;
        });
    } else {
        // If the tree is an object (dictionary), we handle it similarly
        return Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
            const node = tree[key];
            if (node.id === nodeId) {
                // Update the node's name if the ID matches
                acc[key] = { ...node, name: newName , isEditing: false};
            } else if (node.children) {
                // Recursively update the children if present
                acc[key] = { ...node, children: updateNodeNameInTree(node.children, nodeId, newName) };
            } else {
                // If the node doesn't match and has no children, return it as is
                acc[key] = node;
            }
            return acc;
        }, {});
    }
}
// Recursive function to update child node
export function updateChildInTree(children: TreeNode[], updatedChild: TreeNode): TreeNode[] {
    return children.map(child => {
        // If this child is the one to update, return the updated child
        if (child.id === updatedChild.id) {
            return updatedChild;
        }
    
        // If this child has its own children, recurse into them
        if (child.children) {
            return { ...child,children: updateChildInTree(child.children, updatedChild) };
        }
    
        // If this child doesn't match and has no children, return it as is
        return child;
    });
}
// Recursive function to add a node at the same level in the tree
export function addNodeAtSameLevelInTree(tree: { [id: string]: TreeNode },nodeId: string | null,rootLevel: boolean): { [id: string]: TreeNode } {
    // Create a new node
    const newNode: TreeNode = {
        id: generateUniqueId(),
        name: 'New Node',
        isEditing: false,
        children: []
    };

    // Check if nodeId is a root-level node and rootLevel is true
    if (rootLevel && nodeId && Object.keys(tree).includes(nodeId)) {
        // Add new node at the root level after the specified nodeId
        const rootIds = Object.keys(tree);
        const position = rootIds.indexOf(nodeId);
        
        if (position >= 0) {
            // Insert newNode at the specified position below nodeId
            const updatedRootIds = [...rootIds];
            updatedRootIds.splice(position + 1, 0, newNode.id);

            const updatedTree = updatedRootIds.reduce((acc: { [key: string]: TreeNode }, id) => {
                acc[id] = id === newNode.id ? newNode : tree[id];
                return acc;
            }, {});

            return updatedTree;
        }
    }

    // Helper function to locate parent of nodeId and add new node at the same level
    const updateChildrenAtSameLevel = (children: TreeNode[] | undefined): TreeNode[] | undefined => {
        if (!children) return;

        const position = children.findIndex(child => child.id === nodeId);
        if (position >= 0) {
            // Insert new node immediately below the specified nodeId
            const updatedChildren = [...children];
            updatedChildren.splice(position + 1, 0, newNode);
            return updatedChildren;
        }

        // Recurse into each child's children if nodeId isn't found at this level
        return children.map(child => ({
            ...child,
            children: updateChildrenAtSameLevel(child.children)
        }));
    };

    // Traverse top-level nodes to find the correct insertion point
    return Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
        acc[key] = {
            ...tree[key],
            children: updateChildrenAtSameLevel(tree[key].children)
        };
        return acc;
    }, {});
}
// Generate a unique ID for a new node
export function generateUniqueId(): string {
    return Math.random().toString(36).substr(2, 9);
}
// Recursive function to add a child node to the tree
export function addChildNodeToTree(tree: unknown, parentId: string | null, newNode: TreeNode, index: number = -1): { [id: string]: TreeNode } {
    const updateChildren = (children: TreeNode[] | undefined, parentId: string): TreeNode[] | undefined => {
    if (!children) return;

        return children.map(child => {
            if (child.id === parentId) {
            // If the current child is the parent, add the new node
                return {
                    ...child,
                    expanded: true,
                    children: [...(child.children || []), newNode], // Add the new node to the current child's children
                };
            }
            // Recursively update the child's children
            return {
            ...child,
            children: updateChildren(child.children, parentId),
            };
        });
    };

    // Handle the case where parentId is null (add the node at root level)
    if (parentId === null) {
        const rootIds = Object.keys(tree); // Get all root-level IDs
        const updatedRootIds = [...rootIds];
        updatedRootIds.splice(index + 1, 0, newNode.id); // Insert new node at the specified index (or end if index=-1)
    
        // Rebuild the tree with the new node at the root level
        const updatedTree = updatedRootIds.reduce((acc: { [key: string]: TreeNode }, id) => {
            if (id === newNode.id) {
                acc[id] = newNode; // Add the new node at the correct position
            } else {
                acc[id] = tree[id];
            }
            return acc;
        }, {});
    
        return updatedTree;
    }

    // If parentId matches a root-level node's ID, add the new node to its children
    const updatedTree = Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
        if (key === parentId) {      
            // If the parentId matches a root node, add the new node as a child
            acc[key] = {
                ...tree[key],
                expanded: true,
                children: [...(tree[key].children || []), newNode], // Add the new node to the parent's children
            };
        } else {
            // Otherwise, update the children recursively
            acc[key] = {
                ...tree[key],
                children: updateChildren(tree[key].children, parentId),
            };
        }
        return acc;
    }, {});

    return updatedTree;
}
// Recursive function to update a node in the tree
export function updateNodeInTree(tree: unknown, nodeId: string, changes: Partial<TreeNode>): Dictionary<TreeNode> | TreeNode[] {
    if (Array.isArray(tree)) {
    // If the tree is an array, we use map as before
    return tree.map(node => {
        if (node.id === nodeId) {
        return { ...node, ...changes };
        }

        if (node.children) {
        return { ...node, children: updateNodeInTree(node.children, nodeId, changes) };
        }

        return node;
    });
    } else {
    // If the tree is an object (dictionary), we handle it differently
    return Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
        const node = tree[key];
        if (node.id === nodeId) {
        acc[key] = { ...node, ...changes };
        } else if (node.children) {
        acc[key] = { ...node, children: updateNodeInTree(node.children, nodeId, changes) };
        } else {
        acc[key] = node;
        }
        return acc;
    }, {});
    }
}
// Recursive function to move a node up in the tree
export function moveNodeUpInTree(tree: unknown, nodeId: string): { [id: string]: TreeNode } {
    // Handle the case where the node is at the root level
    const rootIds = Object.keys(tree); // Get all top-level ids
    const rootIndex = rootIds.indexOf(nodeId);
    
    if (rootIndex > 0) {
        // If the node is found at the root level and it's not at the top, move it up
        const updatedRootIds = [...rootIds];
        [updatedRootIds[rootIndex - 1], updatedRootIds[rootIndex]] = [updatedRootIds[rootIndex], updatedRootIds[rootIndex - 1]];
    
        // Rebuild the tree based on updatedRootIds
        const updatedTree = updatedRootIds.reduce((acc: { [key: string]: TreeNode }, id) => {
            acc[id] = tree[id];
            return acc;
        }, {});
    
        return updatedTree; // Return the updated tree at the root level
    }

    // Handle moving nodes within the nested entities (children)
    return Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
    const node = tree[key];

    if (node.children && node.children.length > 0) {
        // Recursively try to move the target node up in the children
        const updatedChildren = moveNodeUpInArray(node.children, nodeId);

        // If changes were made in the children, update the node with reordered children
        acc[key] = { ...node, children: updatedChildren };
    } else {
        // If no children, just copy the node as is
        acc[key] = node;
    }

    return acc;
    }, {});
}
// Recursive function to move a node up in an array
export function moveNodeUpInArray(children: TreeNode[], nodeId: string): TreeNode[] {
    const childIndex = children.findIndex(child => child.id === nodeId);

    if (childIndex > 0) {
        // Swap the child with the one above it
        const updatedChildren = [...children];
        [updatedChildren[childIndex - 1], updatedChildren[childIndex]] = [updatedChildren[childIndex], updatedChildren[childIndex - 1]];
    
        return updatedChildren; // Return updated children array with node moved
    }

    // Recursively check in the children of each node, if any
    return children.map(child => {
        if (child.children && child.children.length > 0) {
            // Recursively apply the moveNodeUpInArray function to its children
            return { ...child, children: moveNodeUpInArray(child.children, nodeId) };
        }
        return child; // If no children or no movement needed, return child as is
    });
}
// Recursive function to move a node down in the tree
export function moveNodeDownInTree(tree: unknown, nodeId: string): { [id: string]: TreeNode } {
    // First handle the case where the root level needs to be reordered
    const rootIds = Object.keys(tree); // Get all top-level ids
    const rootIndex = rootIds.indexOf(nodeId);

    if (rootIndex >= 0 && rootIndex < rootIds.length - 1) {
        // If the node is found at the root level and it's not at the bottom, move it down
        const updatedRootIds = [...rootIds];
        [updatedRootIds[rootIndex], updatedRootIds[rootIndex + 1]] = [updatedRootIds[rootIndex + 1], updatedRootIds[rootIndex]];
    
        // Rebuild the tree based on updatedRootIds
        const updatedTree = updatedRootIds.reduce((acc: { [key: string]: TreeNode }, id) => {
            acc[id] = tree[id];
            return acc;
        }, {});
    
        return updatedTree; // Return the updated tree at the root level
    }

    // Now handle moving nodes within the entities (nested nodes)
    return Object.keys(tree).reduce((acc: { [id: string]: TreeNode }, key) => {
        const node = tree[key];
        
        if (node.children && node.children.length > 0) {
            // Recursively try to move the target node within the children
            const updatedChildren = moveNodeDownInArray(node.children, nodeId);
    
            // If changes were made in the children, update the node with reordered children
            acc[key] = { ...node, children: updatedChildren };
        } else {
            // If no children, just copy the node as is
            acc[key] = node;
        }
    
        return acc;
        }, {});
}
// Recursive function to move a node down in an array
export function moveNodeDownInArray(children: TreeNode[], nodeId: string): TreeNode[] {
    const index = children.findIndex(child => child.id === nodeId);

    if (index >= 0 && index < children.length - 1) {
        // Swap with the node below
        const updatedChildren = [...children];
        [updatedChildren[index], updatedChildren[index + 1]] = [updatedChildren[index + 1], updatedChildren[index]];
        
        return updatedChildren; // Return the updated children array with the node moved
    }

    // Recursively check in the children of each node, if any
    return children.map(child => {
        if (child.children && child.children.length > 0) {
            // Recursively apply the moveNodeDownInArray function to its children
            const updatedChild = { ...child, children: moveNodeDownInArray(child.children, nodeId) };
            return updatedChild;
        }
        return child;
    });
}

// Recursive function to find a node by ID in the tree
export function findNodeById(nodeId: string, nodes: TreeNode[]): TreeNode | null {
    for (let node of nodes) {
        if (node.id === nodeId) return node;

        // Ensure node.children is an array before calling findNodeById on it
        if (Array.isArray(node.children) && node.children.length > 0) {
            const childNode = findNodeById(nodeId, node.children);
            if (childNode) return childNode;
        }
    }
    return null;
} 
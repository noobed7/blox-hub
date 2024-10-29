import { Injectable } from "@angular/core";
import { TreeNode } from "../models/tree.model";

@Injectable({
    providedIn: 'root',
  })
  export class UtilityService {

    findTopLevelParent(node: TreeNode, nodeId: string): string | null {
        if (!node.children) {
          return null;
        }
    
        for (let child of node.children) {
          // If the child matches the nodeId, check for further top-level parent
          if (child.id === nodeId) {
            return node.id;
          }
    
          // Recursively search deeper in the tree
          const foundParentId = this.findTopLevelParent(child, nodeId);
    
          // If a parent was found deeper, return the current node's id (top-level)
          if (foundParentId) {
            return node.id;
          }
        }
    
        return null; // No parent found
    }
    
    getTopLevelParentId(nodeId: string, tree: TreeNode[]): string | null {
        for (let topNode of tree) {
          // Check if the node is the top-level parent itself
          if (topNode.id === nodeId) {
            return null; // Top-level node doesn't have a parent
          }
    
          const parentId = this.findTopLevelParent(topNode, nodeId);
          if (parentId) {
            return parentId;
          }
        }
    
        return null; // No parent found
    }
  }
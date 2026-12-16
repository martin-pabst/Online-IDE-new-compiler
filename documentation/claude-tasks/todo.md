  * Short-circuit &&/||, the ternary operator, and constant conditions like if (true) are not modelled in flow analysis
  * teachers can mark workspace files as "write protected" and "hidden". These can contain automatic tests. 
    * The homework module can execute tests for student's homework workspaces automatically...
  * teachers can add problem descriptions as pdf files to a workspace.
  * Teachers can write and publish libraries...
  * Better object graph renderer...
  * write a better graph plotting component:
    * use canvas
    * edge identifer gives clue to the direction on which an edge leaves the node:
      * left, links, first, previous, vorher, vorg -> left
      * right, rechts, zweit, nächst, nachh, nachf -> right
      * parent, list, elter, root, -> up
      * child, kind, data, inhalt, content -> down
    * nodes have color, caption
    * edges have color, caption
    * component knows location of all nodes in previous render pass 
      * -> animates transition to new locations
      * -> tries to look at same objects as in previous render pass...
    * panning with left mosuse down
    * tooltips on hover
  * use dynagraph for server status page: https://dygraphs.com/2.2.0/gallery/#g/range-selector
  * use graphviz for plotting the object graph? https://graphviz.org/




Existing problems I left alone
Lambdas and anonymous classes can't call private methods of their enclosing class, although Java allows it. This also affects ordinary classes.
Code completion offers nothing on an empty line inside a method.
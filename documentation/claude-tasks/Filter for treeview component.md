# Filter for teeview component
The treeview component (@src\tools\components\treeview\Treeview.ts) often has many entries. It would be handy if there was a way to filter them.

## GUI
  * Ad a filter icon-button right to the "collapse all"-icon-button.
  * If the filter button is clicked, 
    * the treeview-caption is replaced by an input element (from now on named "filter input"). It gets keyboard focus. 
    * The filter button is replaces by an icon button which symbolizes cancel. Please look for an appropriate icon. color should be blue.
  * If the user clicks the cancel button or if he presses ESC inside the filter input, then the filter is exited and the treeview header line appears as before: No filter input, but caption is shown; no cancel-icon but filter icon.
  * If the filter input is empty, the treeview is unfiltered.
  * with every change of the filter input, the treeview is filtered accordingly.
  * If there is a not-empty text (from now on named "filter text") inside the filter input, the treeview is filterd in the following way:
    * if a folder-node contains the filter text (case insensitive comparison!) then this folder node alongside all ancester nodes (parent-folder, parents parent-folder, ...) are shown.
    * if a non-folder-node contains the filter text (case insenstitie comparison!) then this node alonside all ancester nodes is shown.
  * if the filter is active and the user creates a new node or a new folder node, then
    * the filter is canceled
    * all ancestor-nodes of the new nodes are open
    * all other folder-nodes are closed
    * the treeview scrolls in a way that the new node is visible and it's name can be edited.

Please ask me questions until you are 98% shure what i need. 


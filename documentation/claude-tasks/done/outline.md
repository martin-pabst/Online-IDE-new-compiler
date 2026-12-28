# outline
This task is about adding an outline panel to the online-ide.

## location
In the right panel of the full ide and the embedded ide we have tabs "output" and "class diagram". The outline panel is located inside a third tab.

## functinality
  * There already is an outline treeview inside the modal window to manage the libraries used by a workspace. Please use this treeview. There's a code panel next to this treeview. We don't need it for the current purpose (but leave it in the "manage libraries" window).
  * When the user selects a class/enum/interface/method in the outline, then open the sourcecode containing it's declaration in the main editor window, scroll to it's declaration and set the cursor to the start of the declaration.
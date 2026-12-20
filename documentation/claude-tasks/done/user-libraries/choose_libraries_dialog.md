# better Details in "choose library for workspace" modal window
## current state
![alt text](image.png)
### upper part
In the upper part of the Details panel you see attributes 
  * Name
  * Version
  * Zuletzt veröffentlicht (last published)
  * Autor/in (author)
  * Veröffentlicht für (published for, e.g. "privat")
  * Beschreibung (description)

### lower part
In the lower Part you see Class- and method declarations in text format togther with their javadoc.

## plan
### upper part
  * Give this upper part a two column layout so that it needs less vertical space.
### lower part
  * Give the lower part also a two column layout with the same horizontal divider as the lower part. Best would be to use grid layout for both.
  * Outline-view: In the left column show a outline with nodes for public classes/enums/interfaces and subnodes for their methods, public subclasses, enum values and so on.
  * Use Icons 
    * symbol-class for classes
    * symbol-enum for enums
    * symbol-interface for interfaces
    * symbol-enum-memberr for enum-values
    * symbol-method for methods
    * symbol-property for public fields
    * symbol-constant for public final fields
  * If the user selects a node in the tree, then in show it's declaration together with it's javadoc in the right column. The look of the right column should be as the current look (syntax-highlighting, non-proportional code font, ...)

### Important detail:
In the next task i plan an outline-panel for the online-IDE's main window. Please make the Outline-view a reusable component which can parse Java or Python sourcecode and display a outline-tree. For Java use the Lexer/Parser that's already there so that the outline panel in the online-IDE's main window could reuse the ast of the compiler. 



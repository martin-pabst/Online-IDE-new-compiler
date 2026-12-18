# mark elements in the visual debugger
The visual debugger already highlights the this-object in the object graph by setting a green border. The user should be able to highlight other elements as well using static methods of the VisualDebugger class. 

The following methods should be added to the VisualDebugger class:

  * static VisualDebugger setObjectBorder(Object object, int color)
  * static VisualDebugger addObjectRibbon(Object object, int color, String corner)
  * static VisualDebugger removeObjectBorder(Object object)
  * static VisualDebugger removeObjectRibbon(Object object, String corner)
  * static VisualDebugger setArrayElementsBorder(int indexFrom, int indexTo, int color)
  * static VisualDebugger fillArrayElements(int indexFrom, int indexTo, int color)
  * static VisualDebugger removeBorderFromArrayElements(int indexFrom, int indexTo)
  * static VisualDebugger removeFillFromArrayElements(int indexFrom, int indexTo)

## Ribbon
  * A ribbon is a colored 45°-line at the corner of an object. The corner is specified by a string: "top-left", "top-right", "bottom-left", "bottom-right". The ribbon is drawn on top of the border and fill. 
  * If h is the height of the object rectangle, and the top-left corner ist at (x, y), then to draw the top-left ribbon: 
    * let d = h * 0.15 (distance from the corner)
    * let w = h * 0.02 (width of the ribbon)
    * fill a polygon with the points (x + d, y), (x + d + w, y), (x, y + d + w), (x, y + d)

Please add constants
  * static String VisualDebugger.topRight = "top-right";
  * static String VisualDebugger.topLeft = "top-left";
  * static String VisualDebugger.bottomRight = "bottom-right";
  * static String VisualDebugger.bottomLeft = "bottom-left";

At program start all borders, fills and ribbons are removed. The methods should return null (Java) or the Class itself (Python) to allow method chaining.




# Online-IDE 2D Graphics Library

## Technical reference and practical guide

This document describes the browser-side Java 2D graphics API implemented by the
Online-IDE. It starts from the two central classes
[`Shape`](../../../src/compiler/java/runtime/graphics/ShapeClass.ts) and
[`World`](../../../src/compiler/java/runtime/graphics/WorldClass.ts), then covers
the complete core 2D surface:

- the graphics world and coordinate system;
- actors, animation, keyboard, gamepad and mouse events;
- transformations and visibility;
- filled and unfilled geometric primitives;
- text, bitmaps and turtles;
- groups and collision detection;
- sprites, sprite animation and tiled backgrounds;
- the built-in GUI controls.

The specialized Robot, Java Kara, Java Hamster, GNG and Processing APIs are not
part of the core hierarchy described here, even though they also draw in two
dimensions.

The LearnJ documentation chapters used as conceptual references are:

- [A.6 - 2D graphics](https://www.learnj.de/doku.php?id=api:documentation:grafik:start)
- [A.7 - Games](https://www.learnj.de/doku.php?id=api:documentation:spiele:start)

## 1. Architectural overview

### 1.1 From Java declarations to browser pixels

The public Java classes are backed by TypeScript runtime classes. Their
`__javaDeclarations` arrays define the Java class hierarchy, constructors,
fields and methods visible to the Online-IDE compiler.

The drawing backend is PixiJS. The runtime generally:

1. creates a `PIXI.Graphics`, `PIXI.Sprite`, `PIXI.Text` or `PIXI.Container`;
2. attaches that display object to the Pixi stage owned by `World`;
3. keeps a local initial hit polygon in object coordinates;
4. transforms that polygon into current world coordinates when hit-testing or
   collision testing is needed;
5. invalidates the cached world transform and hit polygon after transformations.

This division is important:

- PixiJS rendering determines what the user sees.
- The explicit hit polygon determines most `containsPoint` and collision
  behavior.
- Java methods still run through the IDE interpreter and therefore participate
  in stepping, scheduling and exceptions.

### 1.2 Core inheritance hierarchy

```mermaid
classDiagram
    Object <|-- BaseWorld
    BaseWorld <|-- World

    Object <|-- Actor
    Actor <|-- Shape
    Shape <|-- FilledShape
    Shape <|-- Group
    Shape <|-- Sprite
    Shape <|-- Bitmap
    FilledShape <|-- Rectangle
    FilledShape <|-- RoundedRectangle
    FilledShape <|-- Circle
    FilledShape <|-- Ellipse
    FilledShape <|-- Arc
    FilledShape <|-- Sector
    FilledShape <|-- Polygon
    FilledShape <|-- Line
    FilledShape <|-- Text
    FilledShape <|-- Turtle
    FilledShape <|-- GuiComponent
    Polygon <|-- Triangle
    GuiComponent <|-- GuiTextComponent
    GuiTextComponent <|-- Button
    GuiTextComponent <|-- Checkbox
    GuiTextComponent <|-- RadioButton
    GuiTextComponent <|-- TextField

    World o-- "0..n" Shape
    Group o-- "0..n" Shape
```

Supporting Java-visible types include `Color`, `Position`, `CollisionPair`,
`TileImage`, the `MouseListener` and `GuiChangeListener` interfaces, and the
enums `Direction`, `Alignment`, `ScaleMode`, `RepeatType` and `SpriteLibrary`.

### 1.3 One world per interpreter

An interpreter stores at most one active 2D `World` under the key
`"WorldClass"`.

- Creating a shape before creating a world automatically creates an 800 by 600
  world.
- Constructing another plain `World` reuses the existing world and changes its
  resolution.
- Every shape stores the world that it belongs to.
- Runtime reset destroys the Pixi application, removes listeners, clears actor
  state and deletes the stored world.

This means ordinary programs should not attempt to create independent, parallel
2D worlds. Use one world plus groups or coordinate transforms instead.

### 1.4 Java-side registration lifecycle

The compiler invokes actor and shape listener registration after a derived
class constructor has completed. At that point the runtime can safely determine
which of the following methods were overridden:

- `act()` / `act(double deltaTime)`;
- keyboard callbacks;
- shape mouse callbacks.

Only non-empty overrides are registered. Merely inheriting an empty base
implementation does not create a periodic actor or mouse listener.

## 2. Coordinate systems and transforms

### 2.1 Screen-like world coordinates

By default:

- the origin is at the top-left;
- `x` increases to the right;
- `y` increases downward;
- `new World(800, 600)` makes the initial visible world span
  `0 <= x <= 800` and `0 <= y <= 600`.

The drawing canvas is resized to fit the IDE panel without changing this logical
coordinate extent. Consequently, resizing the IDE pane can scale the displayed
pixels but does not itself redefine the Java coordinates.

```java
World world = new World(800, 600);
world.setBackgroundColor(0x101020);
```

### 2.2 Shape-local, group and world coordinates

Three coordinate concepts should be kept separate:

1. **Initial/local shape coordinates**

   The vertices used to draw a shape and its initial hit polygon.

2. **Parent/group coordinates**

   A shape's Pixi local transform is relative to its direct parent. Adding a
   shape to a group reparents its display object while preserving its world
   position.

3. **World coordinates**

   The coordinates exposed to Java hit tests, mouse handlers and collision
   methods. The runtime obtains them by applying the current transform chain.

Most mutating shape methods accept world-coordinate values where that is the
naturally visible interpretation:

- `move(dx, dy)` is a delta;
- `moveTo(x, y)` targets the shape's center, except for class-specific documented
  positioning methods such as `Rectangle.moveTo`, `Text.moveTo` and
  `Turtle.moveTo`;
- mouse callbacks receive current world coordinates;
- `containsPoint(x, y)` receives world coordinates.

### 2.3 Shape transforms

```java
shape.move(30, 10);
shape.rotate(15);                // around the shape center
shape.rotate(15, 400, 300);      // around an explicit center
shape.scale(1.5);                // relative scaling around the center
shape.setScale(2.0);             // absolute scale relative to initial size
shape.scale(0.5, 100, 100);
shape.mirrorX();
shape.mirrorY();
```

Transformation details:

- Positive y movement moves downward.
- `rotate` accepts degrees. LearnJ defines positive shape rotation as clockwise
  for its screen-like coordinate system.
- The implicit transformation center is the shape's defined center, not
  necessarily the point used by its constructor.
- `defineCenter` and `defineCenterRelative` can change the center used by
  rotation, scaling and `moveTo`.
- `defineCenterRelative(x, y)` expects normalized values within the shape's
  bounding box: `(0, 0)` is the top-left and `(1, 1)` the bottom-right.
- `getTopLeftX()` / `getTopLeftY()` return the transformed point corresponding
  to the top-left of the initial bounds. For a rotated shape this is a
  transformed initial corner, not necessarily the minimum x/y of the visible
  bounding box.
- Transformation methods returning `This` can be chained, where the compiler's
  `This` type preserves the concrete subclass type.

### 2.4 World transforms: camera-like behavior

A `World` transform moves, rotates or scales the stage and therefore affects the
whole scene:

```java
world.move(-2, 0);                  // scene appears to move by (-2, 0)
world.rotate(1, 400, 300);
world.scale(1.01, 400, 300);
world.setCoordinateSystem(0, 0, 1600, 1200);
world.flipY();
```

LearnJ describes this as scrolling or zooming the world coordinate system. It
is useful for a camera without having to alter every shape individually.

`world.setCoordinateSystem(left, top, width, height)` maps the requested
rectangle onto the physical drawing area. After world transformations, the
visible bounds can be queried with:

```java
double left = world.getLeft();
double top = world.getTop();
double width = world.getWidth();
double height = world.getHeight();
```

The values are rounded at the Java API boundary.

Call `shape.setStatic(true)` for HUD objects, score text or controls that should
remain fixed while the world transforms. The world compensates for later world
transform operations on static shapes. Call `setStatic(false)` to return a
shape to normal world-camera behavior.

### 2.5 Following a shape

```java
world.follow(player, 80, 0, 3000, 0, 2000);
```

The simpler overload uses one margin for all sides. The longer overload accepts:

```text
marginTop, marginRight, marginBottom, marginLeft,
xMin, xMax, yMin, yMax
```

`follow` moves the world only when the shape approaches the requested viewport
margin and only while the permitted world bounds allow it. It performs one
camera update per call. For continuous tracking, invoke it repeatedly from an
actor's `act` method.

## 3. `World`

[`WorldClass.ts`](../../../src/compiler/java/runtime/graphics/WorldClass.ts)
implements the visible Java `World` class. The inherited
[`BaseWorldClass.ts`](../../../src/compiler/java/runtime/graphics/BaseWorldClass.ts)
owns global mouse-listener and pointer-lock functionality.

### 3.1 Construction and access

```java
World world = new World();
World world2 = new World(1280, 720);

World current = World.getWorld();
World fromShape = shape.getWorld();
```

| Method | Purpose |
|---|---|
| `World()` | Create or reuse the world, using 800 by 600. |
| `World(int width, int height)` | Create/reconfigure the logical world size. |
| `static World getWorld()` | Return the active world or throw if none exists. |
| `Shape.getWorld()` | Return the world of a shape; for ordinary 2D shapes this is the active world. |
| `static void clear()` | Destroy all currently top-level shapes tracked by the world. |

`clear` operates on shapes that are not children of a group. Destroying a group
also destroys all of its children, so grouped scenes are cleared through their
top-level groups.

### 3.2 Appearance and cursor

```java
world.setBackgroundColor(new Color(20, 30, 40));
world.setBackgroundColor(0x202030);
world.setBackgroundColor("#202030");
world.setCursor("pointer");
```

The cursor string is assigned to the browser canvas CSS cursor property, so
normal CSS values such as `default`, `pointer`, `crosshair`, `move`,
`not-allowed` and `progress` are available.

### 3.3 Scene membership

```java
Shape[] topLevel = world.getAllShapes();
```

`getAllShapes()` returns a copy of the current top-level shape array.
Shapes contained by groups are not separately included. Traverse `Group` objects
when a full scene tree is required.

The default group API is intended for automatic collection of subsequently
created graphics:

```java
Group<Shape> scene = new Group<>();
world.setDefaultGroup(scene);
Group<Shape> currentDefault = world.getDefaultGroup();

world.setDefaultGroup(null);
```

### 3.4 World-level mouse input

```java
class Tracker implements MouseListener {
    public void onMouseMove(double x, double y) {
        println(x + ", " + y);
    }

    // Other interface methods may be empty in a concrete implementation.
    public void onMouseDown(double x, double y, int button) {}
    public void onMouseUp(double x, double y, int button) {}
    public void onMouseEnter(double x, double y) {}
    public void onMouseLeave(double x, double y) {}
}

world.addMouseListener(new Tracker());
```

World listeners observe the whole graphics area, whereas shape callbacks only
run for events associated with that shape.

Pointer lock supports first-person-style relative mouse input:

```java
world.lockPointer();
world.unlockPointer();
```

While pointer lock is active, the mouse manager passes `movementX` and
`movementY` as relative deltas instead of absolute world coordinates. Browser
permission and user-gesture rules still apply.

## 4. `Actor`: animation and input

[`ActorClass.ts`](../../../src/compiler/java/runtime/graphics/ActorClass.ts)
is the common lifecycle base for actors and every `Shape`.

### 4.1 Periodic updates

```java
class Ball extends Circle {
    double vx = 3;
    double vy = 2;

    Ball() {
        super(100, 100, 20);
    }

    public void act() {
        move(vx, vy);
    }
}
```

The actor manager normally drives `act()` 30 times per second. A time-aware
variant receives milliseconds:

```java
public void act(double deltaTime) {
    move(100 * deltaTime / 1000.0, 0);
}
```

Do not rely on frame-independent scaling by guessing the IDE slider speed. The
act loop and `deltaTime` are the correct game-loop interface; LearnJ A.6 explains
the same update-loop model.

The global frequency can be changed:

```java
Actor.setActFrequency(60);
```

Only the `30` Hz mode is tied directly to the Pixi tick path. Other frequencies
use a JavaScript interval. The actor manager skips a tick if the previous actor
thread is still running, and it resumes pending work after that thread ends.

Only one active actor thread is used for the actor callbacks in each tick.
Actors are invoked sequentially in registration order. Do not assume parallel
execution of `act` methods.

### 4.2 Actor lifecycle

| Method | Meaning |
|---|---|
| `isActing()` | Whether this actor is currently eligible for periodic calls. |
| `stopActing()` | Suspend future `act` calls without destroying the object. |
| `restartActing()` | Make the actor eligible again. |
| `destroy()` | Remove/unregister the actor. For a shape, also remove its display object safely. |
| `isDestroyed()` | Whether destruction has been requested. |

Shape destruction is deferred through the actor manager for safe container
cleanup at the next actor-management cycle. User code should nevertheless
treat a destroyed shape as unusable immediately; collision code normally
ignores destroyed instances.

### 4.3 Keyboard callbacks

Every actor can override:

```java
public void onKeyDown(String key) {}
public void onKeyUp(String key) {}
public void onKeyTyped(String key) {}
```

- `onKeyDown` is called once when a key becomes pressed.
- `onKeyUp` is called once when it is released.
- `onKeyTyped` follows browser/OS keyboard repeat semantics.

For continuous polling, use:

```java
if (isKeyDown("ArrowLeft")) {
    move(-4, 0);
}
boolean released = isKeyUp(" ");
```

The key is a browser keyboard key string, so examples commonly use names such
as `"ArrowLeft"`, `"ArrowUp"`, `"a"` or `" "`.

### 4.4 Gamepad

The same actor base exposes:

```java
boolean present = isGamepadConnected(0);
boolean pressed = isGamepadButtonDown(0, 2);
double axis = getGamepadAxisValue(0, 0);
```

Indices select the browser gamepad and its buttons/axes. Values are browser
gamepad values; a missing browser gamepad manager or disconnected device yields
safe false/zero results.

## 5. `Shape`: common graphics behavior

[`ShapeClass.ts`](../../../src/compiler/java/runtime/graphics/ShapeClass.ts)
defines the operation shared by every ordinary 2D graphics object.

### 5.1 Position and direction

```java
double cx = shape.getCenterX();
double cy = shape.getCenterY();
double angle = shape.getAngle();

shape.moveTo(300, 200);
shape.setX(300);
shape.setY(200);
shape.setAngle(45);
```

`angle` is the cumulative Java shape rotation in degrees. It is independent of
the mutable local direction used by:

```java
shape.defineDirection(0);       // direction angle
shape.forward(20);              // move along that direction
```

`forward` computes a movement from the logical direction:

```text
dx = distance * cos(direction)
dy = -distance * sin(direction)
```

Thus `0` points along increasing x and positive direction angles move toward
decreasing y. Use `rotate` for the visible object plus its tracked logical
direction; use `defineDirection` when only the `forward` heading is to be set.

### 5.2 Visibility, ordering and tint

```java
shape.setVisible(false);
shape.setVisible(true);
boolean visible = shape.isVisible();

Shape.setDefaultVisibility(false);
Shape.setDefaultVisibility(true);

shape.bringToFront();
shape.sendToBack();
```

Visibility is preferable to an alpha value of zero when an object should not be
rendered or receive normal mouse events.

Tinting is available for display objects that support Pixi tint:

```java
shape.tint(0xff8080);
shape.tint("#ff8080");
shape.tint(new Color(255, 128, 128));
```

Passing `null` as a `Color` to `tint(Color)` restores the neutral white tint.
Later render operations of a concrete shape determine how consistently tint
remains visually observable.

### 5.3 Outside view, copies and hit polygons

```java
if (shape.isOutsideView()) {
    shape.destroy();
}

Shape copy = shape.copy();
```

`isOutsideView` tests whether the Pixi bounds are completely outside the
current visible world rectangle. Every concrete shape implements an
appropriate `copy()` override, including deep copying for groups.

For a custom silhouette, a shape may replace its collision/hit-test polygon:

```java
shape.setHitPolygon(new double[][] {
    {100, 100},
    {140, 100},
    {120, 150}
});
```

The argument is interpreted in world coordinates and converted to the shape's
local frame. Use this for concave/custom hit areas or for precise input regions.
For ordinary built-in geometry the constructor already establishes the hit
polygon.

### 5.4 Mouse callbacks on shapes

A subclass can override:

```java
public void onMouseDown(double x, double y, int button) {}
public void onMouseUp(double x, double y, int button) {}
public void onMouseEnter(double x, double y) {}
public void onMouseLeave(double x, double y) {}
public void onMouseMove(double x, double y) {}
```

The coordinates are world coordinates. With the browser event model used by the
runtime:

| `button` | Mouse button |
|---:|---|
| `0` | Left |
| `1` | Middle |
| `2` | Right |

Mouse handling uses the shape's `containsPoint` implementation and therefore
usually follows the transformed hit polygon rather than just a rectangular
bounding box.

Default behavior:

- invisible shapes do not receive mouse callbacks;
- only a mouse position inside the shape qualifies, except enter/leave tracking;
- normal mouse movement can generate `onMouseEnter`/`onMouseLeave`.

Two options alter this:

```java
shape.reactToMouseEventsWhenInvisible(true);
shape.startTrackingEveryMouseMovement();
shape.stopTrackingEveryMouseMovement();
```

The first permits callbacks for an invisible shape. The second forwards every
mouse movement (and qualifying button callbacks) while tracking is enabled,
including positions outside the shape. This is useful for drag and drop after a
mouse-down.

## 6. `FilledShape`: fill, border and opacity

[`FilledShapeClass.ts`](../../../src/compiler/java/runtime/graphics/FilledShapeClass.ts)
adds fill and border properties to the classes based on drawn geometry.

### 6.1 Individual colors

```java
shape.setFillColor(0x20a0ff);
shape.setFillColor("#20a0ff");
shape.setFillColor("rgba(32, 160, 255, 0.5)");
shape.setFillColor(new Color(32, 160, 255));

shape.setBorderColor(0xffffff);
shape.setBorderWidth(3);
shape.setAlpha(0.75);
```

All setters have integer, string and `Color` variants as applicable. Fill and
border overloads that include alpha accept a double in the range 0 to 1.

- `null` fill means "draw only the border".
- `null` border means "draw no border".
- alpha `0` is fully transparent; alpha `1` is opaque.
- `setAlpha` affects both fill alpha and border alpha.
- for a performance-oriented fully hidden object, prefer
  `setVisible(false)` to transparency.

Getters:

```java
Color fill = shape.getFillColor();
int fillRgb = shape.getFillColorAsInt();
Color border = shape.getBorderColor();
int borderRgb = shape.getBorderColorAsInt();
double width = shape.getBorderWidth();
double alpha = shape.getAlpha();
```

### 6.2 Future-object defaults

```java
FilledShape.setDefaultFillColor("#8080ff");
FilledShape.setDefaultFillColor(0x8080ff, 1.0);
FilledShape.setDefaultBorder(3, 0xffffff, 1.0);
```

Defaults apply to subsequently constructed shapes. They do not retrofit
existing instances. At runtime reset the default fill is `0x8080ff` and the
default border is absent; the reset border width is 10.

### 6.3 Color API

[`ColorClass.ts`](../../../src/compiler/java/runtime/graphics/ColorClass.ts)
stores red, green and blue components plus alpha.

```java
Color orange = new Color(255, 128, 0);
Color translucent = new Color(255, 128, 0, 0.4);

int rgb = Color.fromRGB(255, 128, 0);
String rgba = Color.fromRGBA(255, 128, 0, 0.4);
int hslRgb = Color.fromHSL(30, 80, 50);
String hsla = Color.fromHSLA(30, 80, 50, 0.4);

int random = Color.randomColor();
int dark = Color.randomColor(20);
int bounded = Color.randomColor(40, 220);
```

The constructor validates RGB channels to `0..255` and alpha to `0..1`.
Predefined named colors from the IDE `ColorHelper` are exposed as static
`Color` fields, allowing expressions such as `Color.red` and `Color.blue`.

`toInt()` returns packed `0xRRGGBB`; `toString()` returns an RGB hex string.
`Color` equality compares RGB channels. Alpha is metadata for this class but is
not included by the implementation of `equals`.

## 7. Geometric primitives

### 7.1 Quick selection table

| Java class | Constructor geometry | Extra mutable properties |
|---|---|---|
| `Circle` | center x/y, radius | radius |
| `Ellipse` | center x/y, x radius, y radius | radii |
| `Rectangle` | left, top, width, height | width, height |
| `RoundedRectangle` | left, top, width, height, corner radius | width, height |
| `Triangle` | three vertices | all three vertices |
| `Polygon` | open/closed flag plus x/y pairs | points, open/close |
| `Line` | two endpoints | both endpoints |
| `Arc` | center, inner/outer radii, start/end angles | radii and angles |
| `Sector` | center, radius, start/end angles | radius, angles and radial sides |

Every class has an empty constructor with implementation-defined convenient
defaults and a subtype-specific `copy()` method. The explicit constructors are
preferred for production code.

### 7.2 `Circle` and `Ellipse`

```java
Circle c = new Circle(400, 300, 100);
c.setRadius(80);
double r = c.getRadius();

Ellipse e = new Ellipse(400, 300, 150, 60);
e.setRadiusX(120);
e.setRadiusY(45);
```

`Circle` uses a fast circle-to-circle collision path before falling back to
polygon collision for other shape types. `Circle.containsPoint` and
`Ellipse.containsPoint` test the analytical geometry after inverse-transforming
the query point.

### 7.3 `Rectangle` and `RoundedRectangle`

```java
Rectangle box = new Rectangle(100, 80, 200, 120);
box.setWidth(240);
box.setHeight(80);
box.moveTo(50, 40);       // subclass overload targets the transformed left/top

RoundedRectangle card =
    new RoundedRectangle(100, 80, 200, 120, 18);
```

The rectangle hit polygon consists of four corners. The rounded rectangle hit
polygon samples its four corner arcs, so collision and mouse tests approximate
the rounded contour rather than using the full rectangular bounding box.

The inherited `Shape.moveTo(x, y)` targets a center. The rectangle subclasses
intentionally declare their own `moveTo(x, y)` methods which target the
transformed first/top-left point. Be aware of this semantic difference when
refactoring from a general `Shape` variable to a concrete rectangle variable.

### 7.4 `Polygon`, `Triangle` and `Line`

```java
Polygon path = new Polygon(
    false,
    100, 100,
    180, 140,
    220, 100
);

path.addPoint(260, 180);
path.addPoints(new double[] { 300, 120, 340, 180 });
path.close();              // close visually
path.open();               // remove the closing path

Polygon area = new Polygon(
    true,
    new double[] { 100, 100, 220, 100, 160, 210 }
);
```

The `closeAndFill` constructor argument determines polygon fill behavior. A
separate open/close state controls a closing segment. For an open polygon,
`containsPoint` is a proximity-to-polyline test; for a filled polygon it is an
inside-polygon test.

Coordinates can be added, inserted or moved at a given index:

```java
polygon.insertPoint(150, 200, 1);
polygon.movePointTo(180, 220, 1);
polygon.setPoints(new double[] { 0, 0, 100, 0, 50, 80 });
```

`Triangle` specializes `Polygon`:

```java
Triangle triangle =
    new Triangle(100, 100, 250, 120, 160, 260);
triangle.setPoints(100, 100, 250, 120, 160, 260);
```

`Line` is an open two-point `FilledShape`, although its relevant visual
property is the border color/width, not a fill:

```java
Line segment = new Line(50, 50, 300, 250);
segment.setBorderWidth(5);
segment.setBorderColor(0xffffff);
segment.setPoints(80, 60, 320, 280);
```

### 7.5 `Arc` and `Sector`

```java
Arc ringSegment =
    new Arc(400, 300, 80, 140, 10, 130);

ringSegment.setInnerRadius(100);
ringSegment.setOuterRadius(160);
ringSegment.setStartAngle(20);
ringSegment.setEndAngle(160);

Sector sector =
    new Sector(400, 300, 150, 0, 90);

sector.setRadius(180);
sector.drawRadii(true);
```

Angles use degrees in constructors and setters. The runtime renders with
inverse-transformed screen angles, so in normal top-left coordinates positive
angles follow the visual conventions used by LearnJ's examples.

An arc's hit polygon traces its outer edge and then its inner edge. A sector's
hit polygon includes the center and can therefore distinguish the wedge area.

## 8. Groups and compound objects

[`GroupClass.ts`](../../../src/compiler/java/runtime/graphics/GroupClass.ts)
implements a generic, nestable `Shape` list.

```java
Rectangle body = new Rectangle(100, 100, 160, 80);
Circle wheel = new Circle(130, 190, 25);

Group<Shape> car = new Group<>(body, wheel);
car.move(20, 0);
car.rotate(10);
car.scale(1.2);
```

### 8.1 Membership rules

| Operation | Effect |
|---|---|
| `add(shape)` | Move a shape into this group. |
| `add(shape1, shape2, ...)` | Add several shapes in order. |
| `remove(shape)` | Reparent the child back to the world stage. |
| `remove(index)` | Remove by index. |
| `empty()` | Remove all children without destroying them. |
| `destroyAllChildren()` | Destroy every current child. |
| `destroy()` on group | Destroy the group and its children. |

Only one parent group is possible at a time. Adding a child to another group
automatically removes it from its previous group. Nested groups are supported,
but a cycle is rejected: a group cannot contain an ancestor group.

World position is preserved while adding or removing a child. The runtime
converts the child's transform to the new parent's coordinate system. The
group center is recomputed from member centers.

### 8.2 Collection operations

```java
int count = group.size();
Shape first = group.get(0);
int index = group.indexOf(first);
```

Destroying a shape that belongs to a group removes it from that group.
Prefer `Group` over a raw array or `ArrayList` when the code needs automatic
membership cleanup, group transforms and optimized collision queries.

### 8.3 Static bitmap rendering

```java
group.renderAsStaticBitmap();
```

This renders the compound group's current pixels to a sprite, destroys the
former children and stores the generated sprite as the group's only child.
The operation is useful for large, stable assemblies but turns their individual
objects into a single bitmap, so later access to the original children is no
longer possible.

## 9. Collision detection

Collision is a first-class graphics feature rather than a separate physics
engine. It answers geometric overlap questions based on rendered bounds and
hit polygons.

### 9.1 Broad phase and narrow phase

Most shape collision tests:

1. reject impossible cases with `null` or destroyed shapes;
2. compare axis-aligned transformed bounding boxes;
3. transform any dirty hit polygons to world coordinates;
4. perform exact polygon-boundary/intersection tests.

If either shape has no hit polygon (`null` in the runtime), a bounding-box
overlap is treated as sufficient.

### 9.2 Pairwise collision

```java
boolean overlap = a.collidesWith(b);
```

Groups are supported on either side of this operation. Their member shapes are
checked, rather than treating the group as one polygonal silhouette.

The specialized `Circle` versus `Circle` path uses center distance and radii
instead of its 16-point approximation polygon.

### 9.3 Collections and convenience queries

```java
Shape[] fromGroup = player.getCollidingShapes(enemies);
Shape[] fromList = player.getCollidingShapes(enemyList);
Shape[] reverseQuery = enemies.getCollidingShapes(player);

boolean anything = player.collidesWithAnyShape();
boolean red = player.collidesWithFillColor(0xff0000);
boolean byName = player.collidesWithFillColor("red");
boolean byColor = player.collidesWithFillColor(Color.red);

Shape first = player.getFirstCollidingShape();
Sprite firstSprite = player.getFirstCollidingSprite(imageIndex);
```

`collidesWithAnyShape` and the `getFirst...` methods are convenient world-scan
operations. They walk top-level shapes and recurse into groups. They also skip
the querying shape and destroyed shapes.

They are useful for teaching and small scenes, but explicit groups and type
references are preferable for a large game:

- they avoid scanning irrelevant scene objects;
- they provide known generic element types;
- they expose all colliding members.

### 9.4 Group-to-group collision

```java
CollisionPair<Sprite, Circle>[] hits =
    enemies.getCollisionPairs(projectiles, true);

for (CollisionPair<Sprite, Circle> hit : hits) {
    Sprite enemy = hit.shapeA;
    Circle projectile = hit.shapeB;
    enemy.destroy();
    projectile.destroy();
}
```

`getCollisionPairs` returns each detected pair with public `shapeA` and
`shapeB` fields. The third argument requests at most one reported match for
each shape from the second group, while iterating the first group. It is
intended to reduce duplicate work in common projectile/target scenarios.

### 9.5 Resolving penetration

```java
Direction side = player.directionRelativeTo(wall);
player.moveBackFrom(wall, false);
```

`directionRelativeTo` chooses a side from transformed bounding boxes,
preferring the direction implied by the shape's most recent movement when
available. Its values are:

- `Direction.top`
- `Direction.right`
- `Direction.bottom`
- `Direction.left`

`moveBackFrom` replays the last `move(dx, dy)` backwards with a binary search
until collision is resolved. The boolean selects which side of the boundary is
retained:

- `keepColliding == false`: finish at a non-colliding position;
- `keepColliding == true`: finish at the nearest searched colliding position.

## 10. `Sprite`: image-based graphics

[`SpriteClass.ts`](../../../src/compiler/java/runtime/graphics/SpriteClass.ts)
represents a Pixi sprite backed by the built-in or a user-defined sprite sheet.

### 10.1 Construction and image selection

```java
Sprite ship = new Sprite(
    400, 300,
    SpriteLibrary.Ship_1,
    0
);

ship.setImage(SpriteLibrary.Ship_2, 3);
ship.setImageIndex(4);
int image = ship.getImageIndex();
```

The x/y constructor values are the sprite center. Omitting the image index
uses index 0. The scale mode overload selects interpolation:

- `ScaleMode.nearest_neighbour`: sharp pixel-art scaling (the default);
- `ScaleMode.linear`: smoothed interpolation.

The full sprite catalog is presented by the Online-IDE sprite library UI linked
from LearnJ A.7.

A sprite can rasterize another shape:

```java
Sprite snapshot = new Sprite(compoundShape);
Sprite smoothSnapshot =
    new Sprite(compoundShape, ScaleMode.linear);
```

This produces a render texture and derives a convex hit polygon from the
source shape. It is an image copy, not a live proxy.

### 10.2 Sprite dimensions and alpha

```java
double width = sprite.getWidth();
double height = sprite.getHeight();
sprite.setAlpha(0.6);
```

The normal `Shape.scale` and `setScale` methods can be used to resize a sprite;
the getters report its currently displayed dimensions.

### 10.3 Frame animation

```java
Sprite explosion = new Sprite(
    300, 240, SpriteLibrary.Explosion_1, 0
);

explosion.playAnimation(
    0, 63,
    RepeatType.loop,
    15
);
```

The index range overload supports ascending and descending ranges. The array
overload allows arbitrary frame order:

```java
sprite.playAnimation(
    new int[] {0, 1, 2, 1},
    RepeatType.backAndForth,
    12
);
```

| `RepeatType` | End behavior |
|---|---|
| `once` | Hide, then destroy the sprite. |
| `onceWithoutDestroying` | Hide but keep the sprite object. |
| `loop` | Restart at the first frame. |
| `backAndForth` | Reverse at the last frame and repeat. |

Animation is tied to the Pixi ticker, independent from Java interpreter slider
speed:

```java
sprite.pauseAnimation();
sprite.resumeAnimation();
sprite.stopAnimation();
```

`destroy()` automatically stops an active animation.

### 10.4 Tiling and scrolling

```java
sprite.makeTiling(1600, 800);
sprite.makeTiling(1600, 800, 4, 4);

TileImage tile = sprite.getTileImage();
tile.move(-2, 0);
tile.scale(1.01);
tile.mirrorX();
tile.mirrorY();
```

`makeTiling` changes the sprite into a `PIXI.TilingSprite` of the requested
size. The optional gap values create spacing between repeated source textures.
All normal shape transforms then apply to the tiled area as a whole.

The `TileImage` handle changes only the repeated texture coordinates, which is
the basis for cyclic background scrolling.

### 10.5 Background cover image

```java
background.setAsBackgroundImage();
```

The method preserves aspect ratio, scales the sprite large enough to cover the
currently visible world, centers it and sends it to the back. If aspect ratios
differ, part of the image can extend beyond one viewport dimension rather than
being distorted.

### 10.6 Pixel inspection

```java
int rgb = sprite.getPixelColor(12, 20);
double alpha = sprite.getPixelAlpha(12, 20);
```

Coordinates are integer pixel coordinates of the current display size. The
runtime caches the extracted pixel array on first access and rejects
out-of-range coordinates. Packed color values are `0xRRGGBB`, and alpha is in
the `0..1` range.

## 11. `Text`

[`TextClass.ts`](../../../src/compiler/java/runtime/graphics/TextClass.ts)
is both a drawn shape and a `FilledShape`: its fill acts as text color and its
border acts as text stroke.

```java
Text label = new Text(40, 20, 24, "Score: 0", "Arial");
label.setAlignment(Alignment.left);
label.setStyle(true, false);
label.setFillColor(0xffffff);
label.setBorderColor(null);
label.setFontsize(28);
label.setText("Score: 10");
```

| Method | Notes |
|---|---|
| `setText(String)` / `setText(double)` | Numeric values are converted to their Java string representation. |
| `setFontsize(double)` | Zero is normalized to 10. |
| `setAlignment(Alignment)` | Left, center and right determine the text anchor relative to the constructor x coordinate. |
| `setStyle(boolean bold, boolean italic)` | Controls the Pixi text style. |
| `getWidth()` / `getHeight()` | Measured displayed dimensions. |
| `moveTo(x, y)` | Moves the text's original anchor point, not the `Shape` center. |

The `Alignment` enum also declares `top` and `bottom`, but the current `Text`
anchor switch implements `left`, `center` and `right`.

## 12. `Bitmap`

[`BitmapClass.ts`](../../../src/compiler/java/runtime/graphics/BitmapClass.ts)
is a low-level pixel buffer rendered as a nearest-neighbor sprite. It is
appropriate for cellular automata, Mandelbrot-style renderers, drawing programs
and direct image processing.

```java
Bitmap bitmap = new Bitmap(
    320, 240,              // pixel resolution
    50, 50,                // display left/top
    640, 480               // displayed width/height
);

bitmap.setColor(10, 10, 0xff0000);
bitmap.setColor(11, 10, "#00ff00", 0.5);
bitmap.fillAll(0x202020, 1.0);

Color color = bitmap.getColor(10, 10);
int rgb = bitmap.getColorAsInt(10, 10);
double alpha = bitmap.getAlpha(10, 10);
boolean match = bitmap.isColor(10, 10, 0xff0000);

bitmap.downloadAsPngFile("drawing.png");
```

The first two constructor values are resolution; the remaining four are display
geometry. Increasing display size does not increase pixel storage.

Important implementation properties:

- pixel coordinates are `x` then `y`;
- writes update the GPU texture asynchronously, batched by a short timer;
- `screenCoordinatesToBitmapCoordinates(x, y)` returns a `Position` for mapping
  current world/screen input into pixel indices;
- `getResolutionX()` and `getResolutionY()` expose storage dimensions;
- `downloadAsPngFile` uses browser download behavior.

Unlike `FilledShape`, `Bitmap` extends `Shape` directly. Per-pixel alpha belongs
to the bitmap data; there is no object-wide filled-shape alpha property.

## 13. `Turtle`

[`TurtleClass.ts`](../../../src/compiler/java/runtime/graphics/TurtleClass.ts)
is a drawable path plus a small direction marker.

```java
Turtle turtle = new Turtle(100, 100);
turtle.setBorderColor(0xffffff);
turtle.setBorderWidth(3);

turtle.forward(100);
turtle.turn(90);
turtle.penUp();
turtle.forward(30);
turtle.penDown();
turtle.forward(70);
```

Core controls:

| Method | Effect |
|---|---|
| `forward(length)` | Move along the turtle heading; draw when the pen is down. |
| `turn(angleInDeg)` | Change the turtle-specific heading. |
| `penUp()` / `penDown()` | Add or suppress path segments. |
| `moveTo(x, y)` | Teleport, represented as a non-drawing segment. |
| `clear()` | Reset the recorded path. |
| `closeAndFill(true)` | Close the complete path and apply the fill. |
| `showTurtle(boolean)` | Show or hide the directional marker. |
| `getTurtleAngle()` | Read the turtle heading, in degrees. |
| `getLastSegmentLength()` | Length of the final movement segment. |

The runtime coalesces collinear turtle movements with unchanged line style and
also throttles redrawing, which is useful for turtle programs producing many
points. Border color is the pen color. Fill is used when the path is explicitly
closed and filled.

`collidesWithBorderColor` supports testing a turtle trail against a matching
border color. `collidesWith(Shape)` uses a line-aware collision path for the
turtle silhouette/path.

## 14. GUI controls

GUI classes inherit from `FilledShape`, so they support common transforms,
visibility, fill/border styling, collision and copying. They are implemented in
[`graphics/gui`](../../../src/compiler/java/runtime/graphics/gui).

### 14.1 Shared hierarchy

- `GuiComponent`
  - event notification: override `onChange(String newValue)`;
  - external notification: `addChangeListener(GuiChangeListener listener)`;
  - component dimensions: `getWidth()`, `getHeight()`;
- `GuiTextComponent`
  - text, font size, bold/italic and text-color APIs.

A class can either override `onChange` or implement the listener interface:

```java
class SubmitListener implements GuiChangeListener {
    public void onChange(Object source, String newValue) {
        println(source + " changed to " + newValue);
    }
}

button.addChangeListener(new SubmitListener());
```

`GuiChangeListener` receives the source object and therefore works with several
controls in one listener. Overridden component `onChange` receives only the new
value.

Hiding a GUI component unregisters its internal mouse and keyboard listeners;
showing it registers them again.

### 14.2 `Button`

```java
Button save = new Button(100, 100, 20, "Save");
boolean down = save.isDown();
```

`onChange`/listeners receive `"clicked"` after a complete press-and-release
inside the button. The fill color determines the visual background, while
the text color is configured through `GuiTextComponent`.

### 14.3 `Checkbox`

```java
Checkbox enabled =
    new Checkbox(100, 150, 24, 18, "Enabled", true);

enabled.setCrossColor(0x0000aa);
boolean checked = enabled.isChecked();
enabled.setChecked(false);
```

A user click toggles the value and emits `"true"` or `"false"`.

### 14.4 `RadioButton`

```java
RadioButton easy =
    new RadioButton(100, 200, 20, 18, "Easy", 1);
RadioButton hard =
    new RadioButton(100, 240, 20, 18, "Hard", 2);

easy.connectTo(hard);
easy.select();

int selected = easy.getIndexOfSelectedRadiobutton();
String selectedText = easy.getTextOfSelectedRadiobutton();
```

`connectTo` creates a mutually exclusive group in which selecting one button
clears the others. `onChange` on connected members receives the selected button
index as a string. Programmatic methods are also available to set an index,
select the button and inspect its current index/state.

### 14.5 `TextField`

```java
TextField input =
    new TextField(100, 300, 260, 18, "Initial text");

input.setPadding(8);
String value = input.getText();
```

The runtime implements text editing itself using Pixi graphics and keyboard
listeners:

- click placement;
- selection;
- cursor blink;
- horizontal scrolling;
- copy/paste support where browser permissions allow it.

The visual width is supplied by the constructor. `getText` is inherited from
`GuiTextComponent`.

## 15. Mouse, keyboard and Java scheduling

### 15.1 Event source categories

There are four distinct registration paths:

1. **Actor keyboard callbacks**

   Registered by `ActorManager` for overridden actor methods.

2. **Shape mouse callbacks**

   Registered only for non-empty overrides and dispatched after hit testing.

3. **World `MouseListener`**

   Registered explicitly with `world.addMouseListener`.

4. **GUI internal listeners**

   Registered by GUI components to implement their own interaction.

All Java callbacks are added to interpreter threads. They therefore retain
IDE stepping, stopping and exception behavior rather than executing arbitrary
Java outside the scheduler.

### 15.2 Mouse coordinate modes

Normal mouse events:

```text
viewport offset -> normalized graphics-area coordinate
                -> inverse world stage transform
                -> Java x/y
```

Thus callbacks always correspond to the currently transformed world, even if
the world is scrolled or zoomed.

With pointer lock:

```text
browser movementX / movementY -> Java x/y as relative deltas
```

Do not mix absolute and relative-coordinate assumptions within one control
scheme.

### 15.3 Two common input approaches

For object-local behavior, subclass a shape and override callbacks:

```java
class Draggable extends Rectangle {
    boolean dragging = false;

    Draggable() {
        super(100, 100, 80, 80);
    }

    public void onMouseDown(double x, double y, int button) {
        if (button == 0) {
            dragging = true;
            startTrackingEveryMouseMovement();
        }
    }

    public void onMouseMove(double x, double y) {
        if (dragging) moveTo(x, y);
    }

    public void onMouseUp(double x, double y, int button) {
        dragging = false;
        stopTrackingEveryMouseMovement();
    }
}
```

Note that this example calls the rectangle overload of `moveTo`, positioning
its transformed top-left rather than its center. For arbitrary shapes, use
`move(dx, dy)` or store the previous x/y.

For global behavior, implement `MouseListener` and register it on `World`.

## 16. Object copying

Every core concrete shape has a type-specific `copy()` that:

1. constructs a new instance of the same public class;
2. copies transform, center, hit polygon state, scale and relevant visual data;
3. renders it;
4. returns the copy.

Group copying is recursive: copied members are added to a new copied group.
Sprite copies preserve the current library and image index. Rasterized
`Sprite(Shape)` objects are image snapshots, not references to the source
shape.

As with all graphics construction, copy creation participates in the Java
interpreter's constructor/callback path. Java code can use the result
synchronously as an ordinary method return; the callback complexity is
runtime implementation detail.

## 17. Recommended implementation patterns

### 17.1 Time-based movement

Prefer the time-aware callback when physical speed should be independent of
configured actor frequency:

```java
class Projectile extends Circle {
    double vx = 240; // world units per second
    double vy = 0;

    public void act(double deltaTime) {
        move(vx * deltaTime / 1000.0,
             vy * deltaTime / 1000.0);
    }
}
```

### 17.2 Use groups for game object sets

```java
Group<Shape> obstacles = new Group<>();
Group<Circle> coins = new Group<>();

obstacles.add(wallA, wallB, wallC);
coins.add(coinA, coinB, coinC);
```

This provides:

- shared transforms;
- automatic destruction removal;
- typed collision result arrays;
- efficient collision-pair processing.

### 17.3 Keep HUD elements static

```java
Text score = new Text(20, 20, 20, "0");
score.setStatic(true);

World.getWorld().follow(player, 100, 0, 4000, 0, 2000);
```

Static is a camera-space property, not an actor state. It does not stop
`act()` and it does not prevent direct transforms on the shape.

### 17.4 Prefer visibility to transparent opacity

```java
shape.setVisible(false);       // skipped drawing and default mouse handling
shape.setVisible(true);
```

Use `setAlpha` when partially transparent pixels are visually required. Use
visibility for on/off state.

### 17.5 Destroy short-lived objects

```java
if (effect.isOutsideView()) {
    effect.destroy();
}
```

Explicit destruction:

- prevents further actor callbacks;
- removes group membership;
- removes shape mouse listeners;
- frees Pixi objects at the runtime's safe cleanup point;
- prevents unnecessary scene scanning.

## 18. Performance considerations

1. **Groups reduce boilerplate and collision scope.**
   Use `getCollisionPairs` instead of a full nested loop where practical.

2. **Hit tests start with bounding boxes.**
   Keep custom hit polygons reasonably small.

3. **Tiling is preferable to many repeated background sprites.**
   `makeTiling` renders the repeated pattern through one tiling sprite.

4. **Static bitmaps can collapse compound scenes.**
   `Group.renderAsStaticBitmap` reduces draw complexity at the cost of mutating
   the compound representation destructively.

5. **Bitmap updates are texture-batched.**
   Many writes in one tick are uploaded together.

6. **Sprite animation uses Pixi's ticker.**
   It is not an `act()` method and does not block the Java actor scheduler.

7. **World transforms move the camera-like stage.**
   They are normally cheaper than manually transforming every object.

8. **Pixel extraction is cached but expensive on first use.**
   Avoid calling `Sprite.getPixelColor` for large random grids when direct image
   metadata or a `Bitmap` better represents the task.

## 19. Current runtime caveats and compatibility notes

These points are useful when a program behaves differently from a simplified
class diagram:

1. **The Java-facing world is a singleton.**
   A second plain `World` constructor reuses and resizes the existing one.

2. **Top-level and grouped objects differ.**
   `World.getAllShapes`, `clear` and world-wide convenience collision scans
   begin from top-level objects and then recurse where implemented. Programmatic
   iteration should account for nested groups explicitly.

3. **Rectangle positioning is specialized.**
   `Rectangle.moveTo` and `RoundedRectangle.moveTo` target the transformed
   top-left/first hit-polygon point; generic `Shape.moveTo` targets the center.
   `Text.moveTo` targets its original anchor and `Turtle.moveTo` teleports the
   turtle while preserving its trail semantics.

4. **`Direction` is bounding-box based.**
   It is useful for common platform-style responses, not exact convex contact
   normals.

5. **Circle collisions are specially optimized.**
   General polygons use explicit intersection logic and may include touching
   boundaries as collisions.

6. **Sprite scale mode is set at construction.**
   There is no Java method to switch `ScaleMode` in place.

7. **A one-shot sprite animation hides the sprite first.**
   `RepeatType.once` additionally destroys it, while
   `onceWithoutDestroying` leaves a hidden reusable object.

8. **Mouse button numbering is DOM-style in the current runtime.**
   Shape handlers and the world listener receive `0/1/2` for left/middle/right.
   Some older LearnJ prose has used one-based numbering for a global
   `MouseListener`; new code should follow the implementation-visible
   zero-based values above.

9. **World transforms compensate static shapes.**
   Marking an already transformed object static does not establish an
   independent screenshot of prior state; it controls compensation for
   subsequent world transforms.

10. **GUI API and DOM input are intentionally lightweight.**
    These controls are Pixi objects rather than browser form elements. They
    participate in the IDE world transform, shape ordering and collision model.

## 20. LearnJ chapter mapping

| LearnJ topic | Relevant implementation/API |
|---|---|
| A.6 World and coordinates | `World`, `getLeft/Top/Width/Height`, `setCoordinateSystem`, `flipY` |
| A.6 graphics primitives | `FilledShape`, geometry classes, `Text`, `Bitmap`, `Turtle` |
| A.6 hierarchy | `Object -> Actor -> Shape -> FilledShape` and GUI/group/sprite branches |
| A.6 transformations | `Shape.move/rotate/scale`, world transforms |
| A.6 grouping | `Group<T>`, compound copies and transforms |
| A.6 mouse/keyboard | shape callbacks, `Actor` callbacks, `MouseListener` |
| A.6 animation | `act`, `act(deltaTime)`, actor manager |
| A.6 GUI | `Button`, `Checkbox`, `RadioButton`, `TextField` |
| A.7 sprites | `Sprite`, `SpriteLibrary`, scaling and image selection |
| A.7 sprite animation | `playAnimation`, `RepeatType`, `pause/resume/stop` |
| A.7 camera/scrolling | `World.move/rotate/scale`, `setStatic`, `follow` |
| A.7 collisions | hit polygons, pair/group queries, convenience scans |

## 21. Primary source index

Core runtime:

- [WorldClass.ts](../../../src/compiler/java/runtime/graphics/WorldClass.ts)
- [BaseWorldClass.ts](../../../src/compiler/java/runtime/graphics/BaseWorldClass.ts)
- [ActorClass.ts](../../../src/compiler/java/runtime/graphics/ActorClass.ts)
- [ShapeClass.ts](../../../src/compiler/java/runtime/graphics/ShapeClass.ts)
- [FilledShapeClass.ts](../../../src/compiler/java/runtime/graphics/FilledShapeClass.ts)
- [ActorManager.ts](../../../src/compiler/java/runtime/graphics/ActorManager.ts)
- [MouseManager2D.ts](../../../src/compiler/java/runtime/graphics/MouseManager2D.ts)

Shapes:

- [CircleClass.ts](../../../src/compiler/java/runtime/graphics/CircleClass.ts)
- [EllipseClass.ts](../../../src/compiler/java/runtime/graphics/EllipseClass.ts)
- [RectangleClass.ts](../../../src/compiler/java/runtime/graphics/RectangleClass.ts)
- [RoundedRectangleClass.ts](../../../src/compiler/java/runtime/graphics/RoundedRectangleClass.ts)
- [PolygonClass.ts](../../../src/compiler/java/runtime/graphics/PolygonClass.ts)
- [TriangleClass.ts](../../../src/compiler/java/runtime/graphics/TriangleClass.ts)
- [LineClass.ts](../../../src/compiler/java/runtime/graphics/LineClass.ts)
- [ArcClass.ts](../../../src/compiler/java/runtime/graphics/ArcClass.ts)
- [SectorClass.ts](../../../src/compiler/java/runtime/graphics/SectorClass.ts)
- [GroupClass.ts](../../../src/compiler/java/runtime/graphics/GroupClass.ts)
- [SpriteClass.ts](../../../src/compiler/java/runtime/graphics/SpriteClass.ts)
- [TextClass.ts](../../../src/compiler/java/runtime/graphics/TextClass.ts)
- [BitmapClass.ts](../../../src/compiler/java/runtime/graphics/BitmapClass.ts)
- [TurtleClass.ts](../../../src/compiler/java/runtime/graphics/TurtleClass.ts)

Support types:

- [ColorClass.ts](../../../src/compiler/java/runtime/graphics/ColorClass.ts)
- [CollisionPairClass.ts](../../../src/compiler/java/runtime/graphics/CollisionPairClass.ts)
- [PositionClass.ts](../../../src/compiler/java/runtime/graphics/PositionClass.ts)
- [MouseListenerInterface.ts](../../../src/compiler/java/runtime/graphics/MouseListenerInterface.ts)
- [gui](../../../src/compiler/java/runtime/graphics/gui)
- [SystemModule.ts](../../../src/compiler/java/runtime/system/SystemModule.ts)

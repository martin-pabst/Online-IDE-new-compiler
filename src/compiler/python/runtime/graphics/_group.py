"""Group: several shapes which are moved, rotated, scaled (and collide) together."""
from . import _runtime as rt
from ._geometry import bounds_overlap
from ._shape import Shape


class CollisionPair:
    """Two colliding shapes (see Group.get_collision_pairs): shape_a of the first group, shape_b of the second.
    It can be unpacked: for a, b in group1.get_collision_pairs(group2): ..."""

    __slots__ = ("shape_a", "shape_b")

    def __init__(self, shape_a, shape_b):
        self.shape_a = shape_a
        self.shape_b = shape_b

    def __iter__(self):
        return iter((self.shape_a, self.shape_b))

    def __repr__(self) -> str:
        return f"CollisionPair({self.shape_a!r}, {self.shape_b!r})"


class Group(Shape):
    """A group of shapes: Group(shape1, shape2, ...). Transformations of the group transform all its shapes,
    collision methods test its shapes. A shape belongs to at most one group. A group behaves like a list:
    len(group), group[0], for shape in group: ..., shape in group."""

    __slots__ = ("_children",)

    def __init__(self, *shapes):
        super().__init__()
        self._children = []
        self._hit = None
        for shape in _flatten(shapes):
            self.add(shape)

    # ---------------- members ------------------------------------------------------------------------------

    def add(self, *shapes) -> None:
        """Adds shapes to the group (they are removed from their previous group)."""
        for shape in _flatten(shapes):
            self._add(shape)

    def _add(self, shape) -> None:
        if shape is None:
            return
        if not isinstance(shape, Shape):
            raise TypeError(f"Only shapes can be added to a group, not {shape!r}.")
        if shape._destroyed:
            raise RuntimeError("A destroyed shape can't be added to a group.")
        if shape is self or (isinstance(shape, Group) and shape._contains_recursively(self)):
            raise RuntimeError("A group can't contain itself (directly or indirectly).")
        if shape._parent is self:
            return
        if shape._parent is not None:
            shape._parent.remove(shape)
        world_matrix = shape._world_matrix().copy()
        siblings = shape._world._children
        if shape in siblings:
            siblings.remove(shape)
        self._children.append(shape)
        shape._parent = self
        shape._set_local(self._world_matrix().copy().invert().append(world_matrix))
        # the center of the group is the average of the centers of its shapes
        count = len(self._children)
        old_x, old_y = self._world_matrix().apply(*self._center)
        shape_x, shape_y = shape._world_matrix().apply(*shape._center)
        x = (old_x * (count - 1) + shape_x) / count
        y = (old_y * (count - 1) + shape_y) / count
        self._center = self._world_matrix().apply_inverse(x, y)
        self._geometry_changed()

    def remove(self, shape_or_index) -> None:
        """Removes a shape (or the shape with the given index) from the group; it stays in the world."""
        if isinstance(shape_or_index, int) and not isinstance(shape_or_index, bool):
            shape = self.get(shape_or_index)
        else:
            shape = shape_or_index
        if shape not in self._children:
            return
        self._children.remove(shape)
        self._release(shape)
        count = len(self._children)
        if count > 0:
            old_x, old_y = self._world_matrix().apply(*self._center)
            shape_x, shape_y = shape._world_matrix().apply(*shape._center)
            self._center = self._world_matrix().apply_inverse((old_x * (count + 1) - shape_x) / count,
                                                              (old_y * (count + 1) - shape_y) / count)
        self._geometry_changed()

    def _release(self, shape) -> None:
        """shape isn't a member anymore: it becomes a shape of the world (at the same position)"""
        world_matrix = shape._world_matrix().copy()
        shape._parent = None
        shape._set_local(world_matrix)
        shape._world._children.append(shape)

    def empty(self) -> None:
        """Removes all shapes from the group (they stay in the world)."""
        children, self._children = self._children, []
        for shape in children:
            self._release(shape)
        self._geometry_changed()

    def destroy_all_children(self) -> None:
        """Destroys all shapes of the group."""
        while self._children:
            self._children[-1].destroy()
        self._geometry_changed()

    def get(self, index: int):
        if not -len(self._children) <= index < len(self._children):
            raise IndexError(f"There's no shape with index {index} in a group with {len(self._children)} shapes.")
        return self._children[index]

    def index_of(self, shape) -> int:
        """index of the shape in the group, -1 if it isn't a member"""
        for i, child in enumerate(self._children):
            if child is shape:
                return i
        return -1

    def size(self) -> int:
        return len(self._children)

    def __len__(self) -> int:
        return len(self._children)

    def __iter__(self):
        return iter(list(self._children))

    def __getitem__(self, index):
        return self._children[index]

    def __contains__(self, shape) -> bool:
        return any(child is shape for child in self._children)

    def __bool__(self) -> bool:
        return True

    def _contains_recursively(self, shape) -> bool:
        for child in self._children:
            if child is shape or (isinstance(child, Group) and child._contains_recursively(shape)):
                return True
        return False

    # ---------------- transformation -----------------------------------------------------------------------

    def _invalidate(self) -> None:
        super()._invalidate()
        for child in self._children:
            child._invalidate()

    def _geometry_changed(self) -> None:
        self._bounds_world = None
        self._initial_size = None
        self._changed()

    def _world_bounds(self):
        box = None
        for child in self._children:
            if child._destroyed:
                continue
            b = child._world_bounds()
            if b is None:
                continue
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        return box

    def _initial_bounds(self):
        """top left corner of the bounding box of the shapes (local coordinates)"""
        box = self._world_bounds()
        if box is None:
            return self._center
        m = self._world_matrix()
        from ._geometry import bounds
        corners = [m.apply_inverse(x, y) for x, y in ((box[0], box[1]), (box[2], box[1]), (box[2], box[3]), (box[0], box[3]))]
        left, top, right, bottom = bounds(corners)
        return left, top

    def _hit_world_points(self):
        return None

    # ---------------- collisions ---------------------------------------------------------------------------

    def _delegates_collision(self) -> bool:
        return True

    def contains_point(self, x: float, y: float) -> bool:
        return any(child.contains_point(x, y) for child in self._children if not child._destroyed)

    def collides_with(self, other_shape) -> bool:
        """Does a shape of the group collide with the other shape?"""
        if other_shape is None or other_shape is self or self._destroyed or other_shape._destroyed:
            return False
        box1, box2 = self._world_bounds(), other_shape._world_bounds()
        if box1 is None or box2 is None or not bounds_overlap(box1, box2):
            return False
        return any(child.collides_with(other_shape) for child in list(self._children)
                   if child is not other_shape and not child._destroyed)

    def get_colliding_shapes(self, shapes) -> list:
        """group.get_colliding_shapes(shape): the shapes of the group which collide with the shape.
        With a group or list as argument: the shapes of it which collide with this group."""
        if shapes is None:
            return []
        if isinstance(shapes, Shape) and not isinstance(shapes, Group):
            other = shapes
            box1, box2 = self._world_bounds(), other._world_bounds()
            if box1 is None or box2 is None or not bounds_overlap(box1, box2):
                return []
            return [child for child in list(self._children) if child is not other and other.collides_with(child)]
        return super().get_colliding_shapes(shapes)

    def get_collision_pairs(self, other_group: "Group", max_one_collision_per_shape: bool = False) -> list:
        """All pairs (shape of this group, shape of other_group) which collide, as list of CollisionPair.
        max_one_collision_per_shape: each shape of other_group appears in at most one pair."""
        if other_group is None:
            return []
        box1, box2 = self._world_bounds(), other_group._world_bounds()
        if box1 is None or box2 is None or not bounds_overlap(box1, box2):
            return []
        pairs = []
        used = set()
        others = list(other_group._children)
        for shape_a in list(self._children):
            for shape_b in others:
                if id(shape_b) in used:
                    continue
                if shape_a.collides_with(shape_b):
                    pairs.append(CollisionPair(shape_a, shape_b))
                    if max_one_collision_per_shape:
                        used.add(id(shape_b))
                        break
        return pairs

    # ---------------- life cycle ---------------------------------------------------------------------------

    def destroy(self) -> None:
        """Destroys the group and all its shapes."""
        for child in list(self._children):
            child.destroy()
        super().destroy()

    def _after_copy(self, original: "Group") -> None:
        self._children = []
        center = self._center
        for child in original._children:
            if not child._destroyed:
                self._add(child.copy())
        self._center = center

    def render_as_static_bitmap(self) -> None:
        """Replaces the shapes of the group by one image (faster drawing of many shapes that don't change)."""
        from ._sprite import Sprite
        x, y = self.get_center_x(), self.get_center_y()
        sprite = Sprite(self)
        self.destroy_all_children()
        self._add(sprite)
        self.define_center(x, y)

    # ---------------- drawing ------------------------------------------------------------------------------

    def _render(self, canvas, stage) -> None:
        if not self._visible or self._destroyed:
            return
        for child in list(self._children):
            child._render(canvas, stage)

    def _describe(self) -> str:
        return f"{len(self._children)} shapes, center=({self.get_center_x():g}, {self.get_center_y():g})"


def _flatten(shapes) -> list:
    """add(shape1, shape2), add([shape1, shape2])"""
    result = []
    for shape in shapes:
        if isinstance(shape, (list, tuple, set)):
            result.extend(shape)
        else:
            result.append(shape)
    return result

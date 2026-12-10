import { expect, test } from 'vitest';

import { TurtleClass } from '../compiler/java/runtime/graphics/TurtleClass';

function createTurtle() {
    let turtle = new TurtleClass();
    turtle.lineElements.push({
        x: 10,
        y: 20,
        color: 0,
        alpha: 1,
        lineWidth: 1
    });
    turtle.render = () => {};
    turtle.moveTurtleTo = () => {};
    return turtle;
}

test('setPos and moveTo move without drawing and keep the pen state', () => {
    let turtle = createTurtle();
    turtle.penIsDown = true;

    turtle._startPath();
    expect(turtle._setPos(30, 40)).toBe(turtle);

    expect(turtle.getPosition()).toMatchObject({ x: 30, y: 40, color: null });
    expect(turtle.penIsDown).toBe(true);
    expect(turtle.newTurtleX).toBe(30);
    expect(turtle.newTurtleY).toBe(40);
    expect(turtle.activePath).toEqual([
        { x: 10, y: 20 },
        { x: 30, y: 40 }
    ]);

    turtle._moveTo(50, 60);
    expect(turtle.getPosition()).toMatchObject({ x: 50, y: 60, color: null });
    expect(turtle.penIsDown).toBe(true);
});

test('left turns like turn and right turns in the opposite direction', () => {
    let turtle = createTurtle();

    turtle._left(30);
    expect(turtle._getTurtleAngleDeg()).toBe(30);
    turtle._right(10);
    expect(turtle._getTurtleAngleDeg()).toBe(20);

    let reference = createTurtle();
    reference._turn(30);
    reference._turn(-10);
    expect(turtle.turtleAngleDeg).toBe(reference.turtleAngleDeg);
});

test('fillPath stores an independently colored closed path', () => {
    let turtle = createTurtle();
    turtle.fillColor = 0x123456;
    turtle.fillAlpha = 0.4;
    turtle.borderColor = 0xabcdef;
    turtle.borderAlpha = 0.7;
    turtle.borderWidth = 3;

    turtle._startPath();
    turtle._moveTo(20, 40);
    turtle._moveTo(50, 20);
    expect(turtle._fillPath()).toBe(turtle);

    expect(turtle.activePath).toBeUndefined();
    expect(turtle.filledPathParts).toEqual([{
        points: [
            { x: 10, y: 20 },
            { x: 20, y: 40 },
            { x: 50, y: 20 }
        ],
        fillColor: 0x123456,
        fillAlpha: 0.4,
        closingLineColor: 0xabcdef,
        closingLineAlpha: 0.7,
        closingLineWidth: 3
    }]);

    turtle.fillColor = 0xff0000;
    expect(turtle.filledPathParts[0].fillColor).toBe(0x123456);

    turtle._closeAndFill(true);
    expect(turtle.isFilled).toBe(true);
    expect(turtle.filledPathParts).toHaveLength(1);
    turtle._closeAndFill(false);
    expect(turtle.isFilled).toBe(false);
    expect(turtle.filledPathParts).toHaveLength(1);
});

test('dots keep their drawing data and clear removes all extra geometry', () => {
    let turtle = createTurtle();
    turtle.borderColor = 0x00ff00;
    turtle.borderAlpha = 0.5;

    expect(turtle._dot(12)).toBe(turtle);
    expect(turtle.dots).toEqual([{
        x: 10,
        y: 20,
        diameter: 12,
        color: 0x00ff00,
        alpha: 0.5
    }]);

    turtle._startPath();
    turtle._moveTo(20, 30);
    turtle._fillPath();
    turtle._clear();

    expect(turtle.dots).toEqual([]);
    expect(turtle.filledPathParts).toEqual([]);
    expect(turtle.activePath).toBeUndefined();
});

// compile has to be imported first (it imports the Interpreter before the JavaCompiler, see CLAUDE.md)
import { compile } from "./CompletionTestHarness";
import { describe, expect, it } from "vitest";
import type { ClassDiagramClass } from "../compiler/common/classdiagram/ClassDiagramProvider";
import { CompilerWorkspace } from "../compiler/common/module/CompilerWorkspace";
import { JavaClassDiagramProvider } from "../compiler/java/classdiagram/JavaClassDiagramProvider";

async function getClasses(code: string, withSystemClasses: boolean = false) {
    let { compiler, file } = await compile(code);
    let workspace = new class extends CompilerWorkspace {
        getFiles() { return [file]; }
    }("test");
    let classes = await new JavaClassDiagramProvider(compiler).getClasses(workspace, { withSystemClasses });
    let byName = (name: string) => classes.find(c => c.identifier == name);
    return { classes, byName };
}

/** relations of a class as "type target" */
function relations(c: ClassDiagramClass): string[] {
    return c.relations.map(r => r.type + " " + r.target.identifier);
}

describe("JavaClassDiagramProvider", () => {

    it("classes and interfaces without main class and enums", async () => {
        let { classes } = await getClasses(`
            println("x");
            class A { }
            interface I { }
            enum E { e1 }
        `);
        expect(classes.map(c => c.identifier)).toEqual(["A", "I"]);
    });

    it("records: stereotype, components as fields, no implicit members, no arrow to Record", async () => {
        let { byName, classes } = await getClasses(`
            interface Shape { double area(); }
            record Circle(double r, String name) implements Shape {
                public double area() { return 3 * r * r; }
            }
        `, true);
        let circle = byName("Circle");
        expect(circle.stereotype).toBe("record");
        expect(circle.fields.map(f => f.visibility + " " + f.type + " " + f.identifier)).toEqual(["private double r", "private String name"]);
        expect(circle.methods.map(m => m.identifier)).toEqual(["area"]);
        expect(relations(circle)).toEqual(["realization Shape"]);
        expect(classes.map(c => c.identifier)).not.toContain("Record");
    });

    it("heading, fields and methods", async () => {
        let { byName } = await getClasses(`
            abstract class A {
                private int x;
                protected String[] names;
                A(int x) { this.x = x; }
                public abstract void f(int a, String b);
                public int g() { return x; }
            }
            interface I { int h(); }
        `);
        let a = byName("A");
        expect(a.stereotype).toBe("abstract");
        expect(a.isAbstract).toBe(true);
        expect(a.isSystemClass).toBe(false);
        expect(a.position).toBeDefined();
        expect(a.fields.map(f => f.visibility + " " + f.type + " " + f.identifier)).toEqual(["private int x", "protected String[] names"]);
        expect(a.methods.map(m => m.identifier + ":" + m.returnType + ":" + m.isConstructor + ":" + m.isAbstract + ":" + m.returnsNothing))
            .toEqual(["A:undefined:true:false:false", "f:void:false:true:true", "g:int:false:false:false"]);
        expect(a.methods[1].parameters).toEqual([{ identifier: "a", type: "int" }, { identifier: "b", type: "String" }]);

        let i = byName("I");
        expect(i.stereotype).toBe("interface");
        expect(i.fields).toBeUndefined();
        expect(i.methods[0].isAbstract).toBe(true);
    });

    it("inheritance, realization and interfaces extending interfaces", async () => {
        let { byName } = await getClasses(`
            interface I { }
            interface J extends I { }
            class A implements J { }
            class B extends A implements I { }
        `);
        expect(relations(byName("J"))).toEqual(["inheritance I"]);
        expect(relations(byName("A"))).toEqual(["realization J"]);
        expect(relations(byName("B"))).toEqual(["inheritance A", "realization I"]);
    });

    it("compositions: arrays, collections (also interface types) and generic classes, each only once", async () => {
        let { byName } = await getClasses(`
            class Ball { }
            class Player { }
            class Coach { }
            class Box<T> { T content; }
            class Game {
                Ball ball;
                Ball[] balls;
                ArrayList<Player> players;
                List<Coach> coaches;
                Box<String> box;
                int[] numbers;
                Object o;
            }
            class Sub<T> extends Box<T> { }
        `);
        expect(relations(byName("Game"))).toEqual(["composition Ball", "composition Player", "composition Coach", "composition Box"]);
        expect(relations(byName("Sub"))).toEqual(["inheritance Box"]);
    });

    it("system classes only on request, as generic declarations, also super interfaces of interfaces", async () => {
        let code = `
            class Mover extends Actor { }
            class Keeper { }
            class Zoo {
                List<Keeper> keepers;
                HashMap<String, Keeper> keeperMap;
            }
            interface Sortable extends Comparable<Sortable> { }
        `;
        let { classes } = await getClasses(code);
        expect(classes.some(c => c.isSystemClass)).toBe(false);

        let withSystemClasses = await getClasses(code, true);
        let byName = withSystemClasses.byName;
        let systemClasses = withSystemClasses.classes.filter(c => c.isSystemClass).map(c => c.identifier);
        expect(systemClasses).toEqual(expect.arrayContaining(["Actor", "HashMap", "Comparable"]));
        // List<Keeper> is a collection: composition with Keeper, not with List
        expect(systemClasses).not.toContain("List");
        expect(relations(byName("Zoo"))).toEqual(["composition Keeper", "composition HashMap"]);
        expect(relations(byName("Sortable"))).toEqual(["inheritance Comparable"]);
        expect(byName("Actor").position).toBeUndefined();
        expect(byName("HashMap").fields).toBeDefined();   // generic declaration (a class), not HashMap<String, Keeper>
    });

});

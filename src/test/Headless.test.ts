import { describe, expect, it } from "vitest";
import { compileJava, runJava } from "../headless/index";
import { NRWListClass } from "../compiler/java/runtime/modules/nrw/NRWListClass";

/**
 * The headless API (src/headless/index.ts, built by `npm run build-headless`):
 * compile and run Java with the NRW classes, without editor or DOM. Questworld
 * judges students' code with it. The built bundle itself is checked by
 * scripts/headless-smoke.mjs in plain Node.
 */
describe("headless compileJava", () => {
    it("returns an executable for a correct program", async () => {
        const r = await compileJava(`List<String> l = new List<String>();\nl.append("a");`);
        expect(r.errors).toEqual([]);
        expect(r.executable).toBeDefined();
    });

    it("returns errors with line and column and no executable", async () => {
        const r = await compileJava(`int a = 1;\nString s = a;`);
        expect(r.executable).toBeUndefined();
        expect(r.errors.length).toBeGreaterThan(0);
        expect(r.errors[0].line).toBe(2);
        expect(r.errors[0].column).toBeGreaterThan(0);
        expect(r.errors[0].message).not.toBe("");
    });
});

describe("headless runJava", () => {
    it("runs a program and captures its output", async () => {
        const r = await runJava(`Queue<String> q = new Queue<String>();\nq.enqueue("A");\nq.enqueue("B");\nprintln(q.front());\nq.dequeue();\nSystem.out.println(q.front());`);
        expect(r.status).toBe("ok");
        expect(r.compileErrors).toEqual([]);
        expect(r.output).toBe("A\nB\n");
        expect(r.steps).toBeGreaterThan(0);
    });

    it("records the NRW operations in call order", async () => {
        const r = await runJava(`
            Stack<Integer> s = new Stack<Integer>();
            s.push(1);
            s.push(2);
            s.pop();
            List<Integer> l = new List<Integer>();
            l.append(3);
            l.toFirst();
            l.remove();
            Queue<Integer> q = new Queue<Integer>();
            q.enqueue(4);
            q.dequeue();
        `);
        expect(r.status).toBe("ok");
        expect(r.ops).toEqual([
            { cls: "Stack", method: "push" },
            { cls: "Stack", method: "push" },
            { cls: "Stack", method: "pop" },
            { cls: "List", method: "append" },
            { cls: "List", method: "toFirst" },
            { cls: "List", method: "remove" },
            { cls: "Queue", method: "enqueue" },
            { cls: "Queue", method: "dequeue" },
        ]);
    });

    it("works with methods and classes declared in the program", async () => {
        const r = await runJava(`
            println(sum(3));
            int sum(int n) {
                List<Integer> l = new List<Integer>();
                for (int i = 1; i <= n; i++) l.append(i);
                int s = 0;
                l.toFirst();
                while (l.hasAccess()) { s += l.getContent(); l.next(); }
                return s;
            }
        `);
        expect(r.status).toBe("ok");
        expect(r.output).toBe("6\n");
    });

    it("reports compile errors without running", async () => {
        const r = await runJava(`println(undefinedVariable);`);
        expect(r.status).toBe("error");
        expect(r.compileErrors.length).toBeGreaterThan(0);
        expect(r.steps).toBe(0);
        expect(r.output).toBe("");
    });

    it("reports an uncaught exception and keeps the output before it", async () => {
        const r = await runJava(`println("before");\nint[] a = new int[1];\na[3] = 1;\nprintln("after");`);
        expect(r.status).toBe("error");
        expect(r.exception).toBeDefined();
        expect(r.output).toBe("before\n");
    });

    it("stops an endless loop at the step budget", async () => {
        const r = await runJava(`int i = 0;\nwhile (true) { i++; }`, { maxSteps: 5000 });
        expect(r.status).toBe("stopped");
        expect(r.steps).toBeGreaterThan(5000);
        expect(r.steps).toBeLessThan(5000 + 2000);
    });

    it("records at most maxOps operations", async () => {
        const r = await runJava(`Queue<Integer> q = new Queue<Integer>();\nfor (int i = 0; i < 50; i++) q.enqueue(i);`, { maxOps: 10 });
        expect(r.status).toBe("ok");
        expect(r.ops).toHaveLength(10);
    });

    it("gives the same result for the same program", async () => {
        const src = `Stack<String> s = new Stack<String>();\ns.push("x");\nprintln(s.top());`;
        const a = await runJava(src);
        const b = await runJava(src);
        expect(b).toEqual(a);
    });

    it("records only what the program calls, not the library's internal calls", async () => {
        // NRW List.append is implemented with insert.
        const r = await runJava(`List<Integer> l = new List<Integer>();\nl.append(1);\nl.append(2);`);
        expect(r.ops).toEqual([{ cls: "List", method: "append" }, { cls: "List", method: "append" }]);
    });

    it("removes its observers from the NRW classes after a run", async () => {
        const proto = NRWListClass.prototype as unknown as Record<string, unknown>;
        const natives = ["_append", "_insert", "_remove", "_toFirst", "_next"];
        const before = natives.map((n) => proto[n]);
        await runJava(`List<Integer> l = new List<Integer>();\nl.append(1);`);
        expect(natives.map((n) => proto[n])).toEqual(before);
        // A second run wraps once again, not twice.
        const second = await runJava(`List<Integer> l = new List<Integer>();\nl.toFirst();`);
        expect(second.ops).toEqual([{ cls: "List", method: "toFirst" }]);
    });
});

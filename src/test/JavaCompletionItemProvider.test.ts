/**
 * Tests of code completion (JavaCompletionItemProvider and JavaCompletionService) without browser, see
 * CompletionTestHarness.ts. § marks the cursor position. Code is written with 3 spaces indentation like in the IDE.
 *
 * Tests of known bugs which aren't fixed yet are named "known bug: ..." and marked with { fails: true }, so they
 * pass as long as the bug exists. When you fix such a bug, vitest reports the test as failing: then make it a
 * normal test.
 */
import { describe, expect, test } from 'vitest';
import { GenerateGetterAndSetterQuickfixHelper } from '../compiler/java/monacoproviders/quickfix/GenerateGetterAndSetterQuickfix';
import { compile, complete, createModelLikeIDE, dedent, expectCompletions } from './CompletionTestHarness';

describe("completion after dot", () => {

    test("members of String variable", async () => {
        let r = await complete(`
            String s = "abc";
            s.§
        `);
        expectCompletions(r, { contains: ["length()", "substring(int beginIndex)", "charAt(int index)"], notContains: ["println", "String"] });
    });

    test("members are filtered by text after dot", async () => {
        let r = await complete(`
            String s = "abc";
            s.su§
        `);
        expect(r.visibleLabels).toEqual(["substring(int beginIndex)", "substring(int beginIndex, int endIndex)"]);
    });

    test("compilation one keystroke behind (as in IDE while typing)", async () => {
        let r = await complete(`
            String s = "abc";
            s.§
        `, { notYetCompiled: 1 });
        expectCompletions(r, { contains: ["length()", "substring(int beginIndex)"] });
    });

    test("method call chain", async () => {
        let r = await complete(`
            String s = "abc";
            s.substring(1).§
        `);
        expectCompletions(r, { contains: ["length()"] });
    });

    test("dot at the beginning of the line (method chain over several lines)", async () => {
        let r = await complete(`
            List<String> l = new ArrayList<>();
            l.stream()
               .§
        `);
        expectCompletions(r, { contains: ["count()"] });
    });

    test("static members of class", async () => {
        let r = await complete(`Math.§`);
        expectCompletions(r, { contains: ["PI", "sqrt(double a)"], notContains: ["toString()"] });

        r = await complete(`String.§`);
        expectCompletions(r, { contains: ["valueOf(int i)", "class"], notContains: ["length()"] });
    });

    test("class literal only after class identifier, not after instance", async () => {
        let r = await complete(`
            String s = "abc";
            s.§
        `);
        expectCompletions(r, { notContains: ["class"] });
    });

    test("overloads with equal parameter names get an item each", async () => {
        let r = await complete(`double d = Math.ab§`);
        expectCompletions(r, { contains: ["abs(int a)", "abs(long a)", "abs(float a)", "abs(double a)"], visibleOnly: true });
    });

    test("members of interface type include Object methods", async () => {
        let r = await complete(`
            List<String> l = new ArrayList<>();
            l.§
        `);
        expectCompletions(r, { contains: ["add(String e)", "size()", "toString()"] });
    });

    test("array has only length", async () => {
        let r = await complete(`
            int[] a = new int[3];
            a.§
        `);
        expect(r.labels).toEqual(["length"]);
    });

    test("this. shows private members, own members first; super. only members of base class", async () => {
        let r = await complete(`
            class A {
               private int geheim;
               void f() {
                  this.§
               }
            }
        `);
        expectCompletions(r, { contains: ["geheim", "f()", "toString()"] });
        expect(r.item("f()").sortText < r.item("toString()").sortText).toBe(true);

        r = await complete(`
            class A {
               protected int p;
               void f() {}
            }
            class B extends A {
               void g() {
                  super.§
               }
            }
        `);
        expectCompletions(r, { contains: ["p", "f()"], notContains: ["g()"] });
    });

    test("enum constants", async () => {
        let r = await complete(`
            enum Farbe { ROT, GRUEN }
            Farbe.§
        `);
        expectCompletions(r, { contains: ["ROT", "GRUEN", "values()"] });
    });

    test("left bracket after cursor is not inserted twice", async () => {
        let r = await complete(`
            String s = "abc";
            s.su§(1);
        `);
        expect(r.apply("substring(int beginIndex)")).toBe(dedent(`
            String s = "abc";
            s.substring(1);
        `));
    });

    test("identifier right of cursor is replaced", async () => {
        let r = await complete(`
            String s = "abc";
            s.sub§string(1);
        `);
        expect(r.apply("substring(int beginIndex)")).toBe(dedent(`
            String s = "abc";
            s.substring(1);
        `));
    });

    test("lambda parameter in expression lambda with return value", async () => {
        let r = await complete(`
            List<String> l = new ArrayList<>();
            long n = l.stream().filter(s -> s.st§).count();
        `);
        expectCompletions(r, { contains: ["startsWith(String otherString)"], visibleOnly: true });
    });

    test("parameter of void expression lambda", async () => {
        let code = `
            List<String> l = new ArrayList<>();
            l.forEach(e -> e.§);
        `;
        expectCompletions(await complete(code), { contains: ["length()"] });
        expectCompletions(await complete(code, { notYetCompiled: 1 }), { contains: ["length()"] });
    });

});

describe("completion of identifiers", () => {

    test("local variable in method", async () => {
        let r = await complete(`
            class A {
               void f() {
                  int zahl = 1;
                  za§
               }
            }
        `);
        expect(r.visibleLabels).toEqual(["zahl"]);
    });

    // assertEquals, fail, ... are callable without "Assertions."; offered in test methods
    test("assertion methods in test methods", async () => {
        let assertions = ["assertEquals(int expected, int actual, String message)", "assertTrue(boolean condition, String message)",
            "assertCodeReached(String message)", "fail(String message)"];
        expectCompletions(await complete(`
            class A {
               @Test
               void f() {
                  §
               }
            }
        `, { triggerCharacter: null }), { contains: assertions });
        expectCompletions(await complete(`
            class A {
               @Test
               void f() {
                  int x = 1;
                  assertE§
               }
            }
        `), { contains: assertions });
        expectCompletions(await complete(`
            class A {
               @BeforeEach
               void f() {
                  assertE§
               }
            }
        `), { contains: assertions });
        expectCompletions(await complete(`
            class A {
               void f() {
                  §
               }
            }
        `, { triggerCharacter: null }), { notContains: assertions });
        expectCompletions(await complete(`ass§`), { notContains: assertions });
    });

    test("assertion method: applying inserts the call", async () => {
        let r = await complete(`
            class A {
               @Test
               void f() {
                  assertT§
               }
            }
        `);
        expect(r.apply("assertTrue(boolean condition, String message)")).toContain("assertTrue(");
    });

    // The symbol tables of a class's static and instance initializer span the whole class, like those of its methods,
    // so the innermost table at the cursor has to win.
    const classWithInitializers = (cursorIn: "static" | "instance" | "method") => `
            class A {
               static int x;
               static {
                  int staticLocal = 1;
                  x = staticLocal;${cursorIn == "static" ? "\n                  §" : ""}
               }
               int y;
               {
                  int instanceLocal = 2;
                  y = instanceLocal;${cursorIn == "instance" ? "\n                  §" : ""}
               }
               void m() {
                  int methodLocal = 3;
                  y = methodLocal;${cursorIn == "method" ? "\n                  §" : ""}
               }
            }
        `;

    test("local variable in static initializer block", async () => {
        let r = await complete(classWithInitializers("static"), { triggerCharacter: null });
        expectCompletions(r, { contains: ["staticLocal"], notContains: ["instanceLocal", "methodLocal"] });
    });

    test("local variable in instance initializer block", async () => {
        let r = await complete(classWithInitializers("instance"), { triggerCharacter: null });
        expectCompletions(r, { contains: ["instanceLocal"], notContains: ["staticLocal", "methodLocal"] });
    });

    test("array literal of a field initializer is no instance initializer block", async () => {
        let r = await complete(`
            class A {
               static int k = 3;
               int[] a = { k, §
            }
        `, { triggerCharacter: null });
        // statement snippets would follow the "{" of an instance initializer block
        expectCompletions(r, { contains: ["k"], notContains: ["if(){}", "for(){}"] });

        r = await complete(`
            class A {
               static int k = 3;
               int[] a = { k, § };
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["k"], notContains: ["if(){}", "for(){}"] });
    });

    test("local variable in method of class with initializer blocks", async () => {
        let r = await complete(classWithInitializers("method"), { triggerCharacter: null });
        expectCompletions(r, { contains: ["methodLocal"], notContains: ["staticLocal", "instanceLocal"] });
    });

    test("local variables declared after the cursor are not offered", async () => {
        let r = await complete(`
            class A {
               void f(int p) {
                  int vorher = 1;
                  §
                  int nachher = 2;
               }
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["p", "vorher"], notContains: ["nachher"] });
    });

    test("instance field is not offered in static method", async () => {
        let r = await complete(`
            class A {
               int feld;
               static void f() {
                  fe§
               }
            }
        `);
        expect(r.visibleLabels).toEqual([]);
    });

    test("fields in field initializer, only static ones for static fields", async () => {
        let r = await complete(`
            class A {
               int feld = 3;
               int b = fe§
            }
        `);
        expectCompletions(r, { contains: ["feld"], visibleOnly: true });

        r = await complete(`
            class A {
               int feld = 3;
               static int b = fe§
            }
        `);
        expectCompletions(r, { notContains: ["feld"] });
    });

    test("statement snippets in main program", async () => {
        let r = await complete(`
            int i = 0;
            wh§
        `);
        expect(r.visibleLabels).toEqual(["while(Bedingung){Anweisungen}"]);
    });

    test("main program: its variables and methods, but neither this nor the methods of Object", async () => {
        let r = await complete(`
            int value = 0;
            void increment() { value++; }
            §
        `);
        expectCompletions(r, { contains: ["value", "increment()"], notContains: ["this", "super", "notify()", "toString()", "toJson()"] });
    });

    test("method of the main program: this", async () => {
        let r = await complete(`
            int value = 0;
            void set(int newValue) {
               th§
            }
        `);
        expectCompletions(r, { contains: ["value", "newValue", "this"], notContains: ["super", "notify()"] });

        r = await complete(`
            int value = 0;
            void set(int value) {
               this.§
            }
        `);
        expectCompletions(r, { contains: ["value", "set(int value)"], notContains: ["notify()", "toJson()"] });
    });

    test("statement snippets can be switched off", async () => {
        let r = await complete(`
            int i = 0;
            wh§
        `, { settings: { "editor.contextSensitiveHelp.StructureStatements": "false" } });
        expect(r.visibleLabels).toEqual([]);
    });

    test("return in method", async () => {
        let r = await complete(`
            class A {
               int f() {
                  re§
               }
            }
        `);
        expectCompletions(r, { contains: ["return"], visibleOnly: true });
    });

    test("for loop snippet", async () => {
        let r = await complete(`
            while(true) {
               fo§
            }
        `);
        expect(r.apply("for(int i = 0; i < 10; i++){}")).toBe(dedent(`
            while(true) {
               for(int i = 0; i < 10; i++){

               }
            }
        `));
    });

    test("counting for loop uses a free variable", async () => {
        let r = await complete(`
            int i = 0;
            fo§
        `);
        expectCompletions(r, { contains: ["for(int j = 0; j < 10; j++){}"], notContains: ["for(int i = 0; i < 10; i++){}"] });
    });

    test("for-each loop over collections and arrays", async () => {
        let r = await complete(`
            List<String> namen = new ArrayList<>();
            double[] werte = new double[3];
            fo§
        `);
        expectCompletions(r, { contains: ["for(String string : namen){}", "for(double d : werte){}"] });
        expect(r.apply("for(String string : namen){}")).toBe(dedent(`
            List<String> namen = new ArrayList<>();
            double[] werte = new double[3];
            for(String string : namen){

            }
        `));
    });

    test("break and continue only inside loops, case and default only inside switch", async () => {
        let r = await complete(`
            while(true) {
               §
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["break", "continue"], notContains: ["case", "default"] });

        r = await complete(`
            int x = 1;
            switch(x) {
               §
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["break", "case", "default"], notContains: ["continue"] });

        r = await complete(`
            int x = 1;
            §
        `, { triggerCharacter: null });
        expectCompletions(r, { notContains: ["break", "continue", "case", "default"] });
    });

    test("else only after closing brace", async () => {
        let r = await complete(`
            if (true) {
            }
            el§
        `);
        expectCompletions(r, { contains: ["else {}", "else if(){}"], visibleOnly: true });

        r = await complete(`
            int x = 1;
            el§
        `);
        expectCompletions(r, { notContains: ["else {}", "else if(){}"] });
    });

    test("literals in expressions, instanceof after expressions", async () => {
        let r = await complete(`boolean b = tr§`);
        expectCompletions(r, { contains: ["true"], visibleOnly: true });

        r = await complete(`
            Object o = "a";
            if (o ins§
        `);
        expectCompletions(r, { contains: ["instanceof"], visibleOnly: true });

        r = await complete(`
            int x = 1;
            §
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["while(Bedingung){Anweisungen}", "new"], notContains: ["true", "null", "instanceof"] });
    });

    test("this only in non-static context", async () => {
        let code = (modifier: string) => `
            class A {
               ${modifier}void f() {
                  th§
               }
            }
        `;
        expectCompletions(await complete(code("")), { contains: ["this"], visibleOnly: true });
        expectCompletions(await complete(code("static ")), { notContains: ["this"] });
    });

    test("super(...) in constructor", async () => {
        let r = await complete(`
            class A {
               A(int x) {}
            }
            class B extends A {
               B() {
                  su§
               }
            }
        `);
        expectCompletions(r, { contains: ["super(int x)"], visibleOnly: true });
    });

    test("no completion inside string, char and text block literals and comments", async () => {
        for (let code of [
            `String s = "ab§c";`,
            `char c = 'a§';`,
            `String s = """\n   ab§\n   """;`,
            `int zahl = 1;\n// za§`,
            `int zahl = 1;\n/* za§ */`,
            `int zahl = 1;\n/**\n * za§\n */`
        ]) {
            let r = await complete(code);
            expect(r.items, code).toBeUndefined();
        }
    });

    test("completion right after closed literal", async () => {
        let r = await complete(`
            String s = "abc" + "d";
            §
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["s"] });
    });

    test("line beginning with annotation", async () => {
        let r = await complete(`
            class A {
               @Test void f() { int zahl = 1; za§ }
            }
        `);
        expectCompletions(r, { contains: ["zahl"], visibleOnly: true });
    });

    test("console: no class declarations and statement snippets", async () => {
        let code = `
            int i = 0;
            §
        `;
        expectCompletions(await complete(code, { triggerCharacter: null }), { contains: ["class", "while(Bedingung){Anweisungen}", "println"] });
        expectCompletions(await complete(code, { triggerCharacter: null, console: true }),
            { contains: ["println", "i"], notContains: ["class", "while(Bedingung){Anweisungen}"] });
    });

    test("expression field of the visual debugger: this without dot, no statements", async () => {
        let code = `
            class A {
               int x;
               void f() {
                  th§
               }
            }
        `;
        expect((await complete(code)).apply("this")).toContain("this.");
        let r = await complete(code, { expressionEditor: true });
        expectCompletions(r, { contains: ["this"] });
        expect(r.apply("this")).not.toContain("this.");
        expectCompletions(await complete(code, { triggerCharacter: null, expressionEditor: true }),
            { contains: ["true", "null", "x"], notContains: ["println", "var", "while(Bedingung){Anweisungen}"] });
    });

});

describe("completion after new and in class headers", () => {

    test("instantiable classes after new, generic class with diamond", async () => {
        let r = await complete(`ArrayList<String> l = new Arr§`);
        expectCompletions(r, { contains: ["ArrayList"], notContains: ["Arrays"], visibleOnly: true });
        expect(r.apply("ArrayList")).toBe(`ArrayList<String> l = new ArrayList<>()`);
    });

    test("interfaces and abstract classes only as anonymous class after new, no non-instantiable classes", async () => {
        let r = await complete(`List<String> l = new Li§`);
        expectCompletions(r, { contains: ["LinkedList", "List<String>() {...}"], notContains: ["List"], visibleOnly: true });

        r = await complete(`Object o = new Ma§`);
        expectCompletions(r, { contains: ["Map<K, V>() {...}"], notContains: ["Math", "Map"], visibleOnly: true });

        // Number has no constructor, Object3d is abstract and final
        r = await complete(`Object o = new §`);
        expectCompletions(r, { contains: ["Actor() {...}", "Runnable() {...}"], notContains: ["Number() {...}", "Object3d() {...}"] });
    });

    test("classes of expected type first, then other classes, then other interfaces and abstract classes", async () => {
        let r = await complete(`List<String> l = new §`);
        expect(r.item("ArrayList").sortText < r.item("Object").sortText).toBe(true);
        expect(r.item("List<String>() {...}").sortText < r.item("Object").sortText).toBe(true);
        expect(r.item("Object").sortText < r.item("Runnable() {...}").sortText).toBe(true);

        r = await complete(`Comparator<String> c = new §`);
        expect(r.apply("Comparator<String>() {...}")).toBe(dedent(`
            Comparator<String> c = new Comparator<String>() {
               public int compare(String object1, String object2) {
                  // TODO: Methode implementieren
                  return 0;
               }
            }
        `));
    });

    test("anonymous class: a stub for each method to implement, TODO comments are placeholders", async () => {
        let r = await complete(`Iterator<String> it = new §`);
        expect(r.item("Iterator<String>() {...}").insertText).toContain("\t\t${1:// TODO: Methode implementieren}\n\t\treturn false;");
        expect(r.apply("Iterator<String>() {...}")).toBe(dedent(`
            Iterator<String> it = new Iterator<String>() {
               public boolean hasNext() {
                  // TODO: Methode implementieren
                  return false;
               }

               public String next() {
                  // TODO: Methode implementieren
                  return null;
               }
            }
        `));

        // no methods to implement: empty body, suggest methods to override
        r = await complete(`Actor a = new §`);
        expect(r.item("Actor() {...}").command?.id).toBe("editor.action.triggerSuggest");
        expect(r.apply("Actor() {...}")).toBe(dedent(`
            Actor a = new Actor() {

            }
        `));
    });

    test("anonymous class of abstract class: constructor parameters are placeholders", async () => {
        let r = await complete(`
            Figur f = new §
            abstract class Figur {
               Figur(int x, int y) { }
               abstract byte b();
               protected abstract double flaeche(double faktor);
               void zeichne() { }
            }
        `);
        let item = r.item("Figur(int x, int y) {...}");
        expect(item.insertText.startsWith("Figur(${1:x}, ${2:y}) {")).toBe(true);
        expect(item.command?.id).toBe("editor.action.triggerParameterHints");
        expect(r.apply("Figur(int x, int y) {...}")).toBe(dedent(`
            Figur f = new Figur(x, y) {
               public byte b() {
                  // TODO: Methode implementieren
                  return (byte) 0;
               }

               protected double flaeche(double faktor) {
                  // TODO: Methode implementieren
                  return 0.0;
               }
            }
            abstract class Figur {
               Figur(int x, int y) { }
               abstract byte b();
               protected abstract double flaeche(double faktor);
               void zeichne() { }
            }
        `));
    });

    test("anonymous class: type variables the expected type doesn't determine are placeholders that change together", async () => {
        let r = await complete(`Object o = new §`);
        expect(r.item("Comparator<T>() {...}").insertText).toContain("Comparator<${1:T}>() {\n\tpublic int compare(${1:T} object1, ${1:T} object2) {");

        r = await complete(`
            Object o = new §
            abstract class MyMap<K, V> {
               abstract V get(K key);
               abstract <K> K other(K k, V v);
            }
        `);
        let insertText = r.item("MyMap<K, V>() {...}").insertText;
        expect(insertText).toContain("public ${2:V} get(${1:K} key)");
        // the method's own type parameter K hides the class's K
        expect(insertText).toContain("public <K> K other(K k, ${2:V} v)");
    });

    test("anonymous class: type arguments from expected supertype, generated code compiles", async () => {
        let code = `
            Comparable<String> c = new §
            abstract class MyList<E> implements Comparable<E> {
               abstract <U> U map(Function<E, U> f);
               abstract E get(int i);
            }
        `;
        let r = await complete(code);
        let applied = r.apply("MyList<String>() {...}");
        expect(applied).toContain("public <U> U map(Function<String, U> f) {");
        expect(applied).toContain("public String get(int i) {");
        expect(applied).toContain("public int compareTo(String object) {");
        let { module } = await compile(applied.replace(/^}$/m, "};"));
        expect(module.errors.filter(e => e.level == "error").map(e => e.message)).toEqual([]);
    });

    test("identifier ending with new is no keyword new", async () => {
        let r = await complete(`
            int renew = 1;
            int x = renew §
        `);
        expect(r.items).toBeUndefined();
    });

    test("extends/implements after class header", async () => {
        let r = await complete(`class A §`);
        expect(r.labels).toEqual(["extends", "implements", "{}"]);

        r = await complete(`class A ext§`);
        expect(r.visibleLabels).toEqual(["extends"]);

        r = await complete(`interface I §`);
        expect(r.labels).toEqual(["extends", "{}"]);
    });

    test("only interfaces after implements, only classes after extends", async () => {
        let r = await complete(`class A implements Co§`);
        expectCompletions(r, { contains: ["Comparable", "Collection"], notContains: ["Color", "Console"], visibleOnly: true });

        r = await complete(`class A extends Co§`);
        expectCompletions(r, { contains: ["Color"], notContains: ["Comparable"], visibleOnly: true });
    });

});

describe("completion in class body", () => {

    test("getter", async () => {
        let r = await complete(`
            class A {
               int x;
               g§
            }
        `);
        expectCompletions(r, { contains: ["int getX()", "int gibX()"], visibleOnly: true });
        expect(r.apply("int getX()")).toBe(dedent(`
            class A {
               int x;
               public int getX() {
                  return x;
               }
            }
        `));
    });

    test("setter with code preview as documentation", async () => {
        let r = await complete(`
            class A {
               int x;
               s§
            }
        `);
        expect(r.apply("void setX(int x)")).toBe(dedent(`
            class A {
               int x;
               public void setX(int x) {
                  this.x = x;
               }
            }
        `));
        expect(r.documentation("void setX(int x)")).toContain("this.x = x;");
    });

    test("getter after typed type, static accessors", async () => {
        let r = await complete(`
            class A {
               static int anzahl;
               int g§
            }
        `);
        expect(r.apply("int getAnzahl()")).toBe(dedent(`
            class A {
               static int anzahl;
               int getAnzahl() {
                  return anzahl;
               }
            }
        `));

        r = await complete(`
            class A {
               static int anzahl;
               s§
            }
        `);
        expect(r.apply("void setAnzahl(int anzahl)")).toContain("public static void setAnzahl(int anzahl) {\n      A.anzahl = anzahl;\n   }");
    });

    test("getter in inner class", async () => {
        let r = await complete(`
            class O {
               class A {
                  int x;
                  g§
               }
            }
        `);
        expect(r.apply("int getX()")).toContain("\n      public int getX() {\n         return x;\n      }");
    });

    test("no getter/setter if it exists, no setter for final fields", async () => {
        let r = await complete(`
            class A {
               int x;
               final int y = 1;
               int getX() { return x; }
               §
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["void setX(int x)", "int getY()"], notContains: ["int getX()", "void setY(int y)"] });
    });

    test("constructor", async () => {
        let r = await complete(`
            class A {
               int x;
               String s;
               A§
            }
        `);
        expect(r.apply("A(){...}")).toBe(dedent(`
            class A {
               int x;
               String s;
               public A(int x, String s) {
                  this.x = x;
                  this.s = s;

               }
            }
        `));
    });

    test("constructor initializes final fields without initializer", async () => {
        let r = await complete(`
            class A {
               final int x;
               final int y = 1;
               A§
            }
        `);
        expect(r.apply("A(){...}")).toContain("public A(int x) {\n      this.x = x;\n");
    });

    test("constructor calls constructor of base class with arguments", async () => {
        let r = await complete(`
            class A {
               A(int x) {}
            }
            class B extends A {
               int y;
               B§
            }
        `);
        expect(r.apply("B(){...}")).toContain("\n   public B(int x, int y) {\n      super(x);\n      this.y = y;\n\n   }");
    });

    test("no constructor snippet if class has constructor", async () => {
        let r = await complete(`
            class A {
               int x;
               A() {}
               A§
            }
        `);
        expectCompletions(r, { notContains: ["A(){...}"] });
    });

    test("override method of library class", async () => {
        let r = await complete(`
            class A extends Actor {
               ac§
            }
        `);
        expect(r.apply("override act()")).toBe(dedent(`
            class A extends Actor {
               public void act() {

               }
            }
        `));
    });

    test("override concrete method of own base class, but no final methods", async () => {
        let r = await complete(`
            class A {
               void f() {}
               final void g() {}
            }
            class B extends A {
               §
            }
        `, { triggerCharacter: null });
        expectCompletions(r, {
            contains: ["override f()", "override toString()"],
            notContains: ["override g()", "override getClass()", "override wait()", "override notify()"]
        });
    });

    test("no implement item for abstract method which a base class implements as final method", async () => {
        // Object3d declares abstract scaleX, Camera3d implements it as final method
        let r = await complete(`
            class A extends Camera3d {
               sc§
            }
        `);
        expectCompletions(r, { notContains: ["implement scaleX(angleDeg)", "override scaleX(angleDeg)"] });
    });

    test("implement interface method", async () => {
        let r = await complete(`
            class A implements Comparable<A> {
               co§
            }
        `);
        expect(r.apply("implement compareTo(object)")).toBe(dedent(`
            class A implements Comparable<A> {
               public int compareTo(A object) {

               }
            }
        `));
    });

    test("annotations before method, field and class", async () => {
        let r = await complete(`
            class A {
               @§
               void f() {}
            }
        `);
        expectCompletions(r, { contains: ["@Override", "@Test", "@BeforeEach", "@AfterEach", "@BeforeAll", "@AfterAll"] });

        r = await complete(`
            class A {
               @§
               int x;
            }
        `);
        expect(r.labels).toEqual(["@Inject"]);

        r = await complete(`
            @§
            class A {
            }
        `);
        expectCompletions(r, { contains: ["@Test", "@Instance"] });

        r = await complete(`
            class A {
               @Ov§
               void f() {}
            }
        `);
        expect(r.visibleLabels).toEqual(["@Override"]);
    });

});

describe("completion with records", () => {

    test("record header: types in the component list, implements and {} after it", async () => {
        let r = await complete(`record Point(§`);
        expectCompletions(r, { contains: ["int", "String", "double"] });

        r = await complete(`record Point(int x, Str§`);
        expectCompletions(r, { contains: ["String"], visibleOnly: true });

        r = await complete(`record Point(int x, int y) §`);
        expect(r.labels).toEqual(["implements", "{}"]);

        r = await complete(`record Point(int x, int y) implements Compa§`);
        expectCompletions(r, { contains: ["Comparable"], notContains: ["Color"], visibleOnly: true });

        r = await complete(`record Pair<A, B>(A a, B b) §`);
        expect(r.labels).toEqual(["implements", "{}"]);
    });

    test("record body is a class body: no getters, setters and constructor, but a compact constructor", async () => {
        let r = await complete(`
            record Point(int x, int y) {
               §
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["Point {...}", "public", "record"], notContains: ["int getX()", "void setX(int x)", "Point(){...}", "while(Bedingung){Anweisungen}"] });
        expect(r.apply("Point {...}")).toContain("   public Point {\n");
    });

    test("compact constructor body is a method body: parameters and statements", async () => {
        let r = await complete(`
            record Point(int x, int y) {
               Point {
                  §
               }
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["x", "y", "if(){}"], notContains: ["Point {...}"] });
    });

    test("methods of a record: components, accessors", async () => {
        let r = await complete(`
            record Point(int x, int y) {
               int sum() {
                  return §
               }
            }
        `, { triggerCharacter: null });
        expectCompletions(r, { contains: ["x", "y", "x()", "y()"] });

        r = await complete(`
            record Point(int x, int y) { }
            Point p = new Point(1, 2);
            p.§
        `);
        expectCompletions(r, { contains: ["x()", "y()", "toString()", "equals(Object other)"], notContains: ["x", "y"] });
    });

    test("record and final class snippets in the main program, record in class bodies", async () => {
        let r = await complete(`
            int i = 0;
            rec§
        `);
        expectCompletions(r, { contains: ["record"], visibleOnly: true });
        expect(r.apply("record")).toContain("record Bezeichner(int x) {");

        r = await complete(`
            int i = 0;
            fin§
        `);
        expectCompletions(r, { contains: ["final", "final class"], visibleOnly: true });

        r = await complete(`
            class A {
               rec§
            }
        `);
        expectCompletions(r, { contains: ["record"], visibleOnly: true });
    });

});

describe("getter/setter quickfix", () => {

    test("quickfix inserts getter and setter with indentation of class body", async () => {
        let code = dedent(`
            class A {
               private int x;
               private final int y = 1;
            }
        `);
        let { module } = await compile(code);
        GenerateGetterAndSetterQuickfixHelper.start(module);
        let model = createModelLikeIDE(code);
        try {
            let titles = module.quickfixes.map(q => q.provideCodeAction(model)?.title);
            expect(titles).toEqual(["Getter-Methode für x ergänzen", "Setter-Methode für x ergänzen",
                "Getter- und Setter-Methode für x ergänzen", "Getter-Methode für y ergänzen"]);
            let action = module.quickfixes[2].provideCodeAction(model);
            model.applyEdits((<any[]>action!.edit!.edits).map(e => ({ range: model.validateRange(e.textEdit.range), text: e.textEdit.text })));
            expect(model.getValue()).toBe(dedent(`
                class A {
                   private int x;
                   private final int y = 1;

                   public int getX() {
                      return x;
                   }

                   public void setX(int x) {
                      this.x = x;
                   }
                }
            `));
        } finally {
            model.dispose();
        }
    });

});

describe("streams and collectors", () => {

    test("static methods of Collectors", async () => {
        let r = await complete(`Collectors.§`);
        expectCompletions(r, { contains: ["toList()", "counting()", "joining()"], notContains: ["filter"] });
    });

    test("methods of Stream after stream()", async () => {
        let r = await complete(`
            List<String> l = new ArrayList<>();
            l.stream().§
        `);
        expectCompletions(r, { contains: ["count()", "toList()", "distinct()", "findFirst()"] });
    });

    test("type of a chained call after map with lambda function", async () => {
        let r = await complete(`
            List<String> l = new ArrayList<>();
            l.stream().map(s -> s.length()).findFirst().get().§
        `);
        expectCompletions(r, { contains: ["intValue()"], notContains: ["substring(int beginIndex)"] });
    });

    test("type of collect with groupingBy", async () => {
        let r = await complete(`
            List<String> l = new ArrayList<>();
            l.stream().collect(Collectors.groupingBy(s -> s.length())).get(3).get(0).§
        `);
        expectCompletions(r, { contains: ["substring(int beginIndex)"] });
    });

    test("methods of IntStream", async () => {
        let r = await complete(`IntStream.range(0, 3).§`);
        expectCompletions(r, { contains: ["sum()", "average()", "boxed()", "summaryStatistics()"] });
    });

});

describe("sprite libraries", () => {

    test("former names of sprite libraries aren't offered", async () => {
        let r = await complete(`
            SpriteLibrary s = SpriteLibrary.§
        `);
        expectCompletions(r, { contains: ["Platforms"], notContains: ["Plattforms"] });
    });

});

# Rewriting CodeGenerator / InnerClassCodeGenerator

Review of 2026-12-11 (state of commit 7fb61686). Line numbers refer to that state. Every bug listed as "verified" was
reproduced with a temporary test (`src/test/java/Tmp*.java`, one two-file test `src/test/Tmp*.test.ts`), deleted
afterwards. None of them is fixed yet.

## 1. Summary

`CodeGenerator` (346 lines) and `InnerClassCodeGenerator` (945 lines) are the top of the inheritance chain
`BinopCastCodeGenerator → TermCodeGenerator → StatementCodeGenerator → InnerClassCodeGenerator → CodeGenerator`. The
chain splits one big class into files, but the split of the top two files doesn't follow responsibilities. Only 3 of
the 20 methods in `InnerClassCodeGenerator` are about inner classes. The others compile method declarations,
constructors, field initializers and dependency injection fields.

What makes them hard to read:

1. **Four copies of the recursive walk over the type declarations** (`CodeGenerator.ts:57-318`), each with its own
   small differences. Two of the differences are bugs (B6, B8).
2. **Members are created during code generation**: standard constructors, `toJson`/`fromJson`,
   `hasOuterClassParameter`. Code generation runs one module after the other, so other modules may be compiled before
   these members exist. `TermCodeGenerator` contains workarounds for this, and `toJson`/`fromJson` still depend on
   the order of the files (B7).
3. **`compileMethodDeclaration` is 195 lines long** (`InnerClassCodeGenerator.ts:702-896`). It handles 8 concerns.
   The implicit `super()` call is inserted afterwards at a remembered index (`splice`). Lambdas call the method with a
   fake AST node.
4. **The same JavaScript idioms are written out by hand in many places, with different spellings**:
   - class objects: `classes.X`, `classes["X"]` and `classes["p.X"]`, of which only the last one is correct for
     nested types (B3, B5);
   - constructor calls in both calling conventions: 3 copies here, 1 in `TermCodeGenerator`;
   - function stubs on runtime classes: 3 copies;
   - "store the outer object": 2 copies;
   - saving and restoring the state of the body being compiled: 3 copies, and they don't save all of it (B10).
5. **`compileAnonymousInnerClass` and `compileLambdaFunction` duplicate their scaffolding**: provisional runtime
   class, final runtime class, `Object.assign`, captured variables, hook.
6. **Leftovers**: dead code, commented-out code, comments that describe old behavior, fields that are written but
   never read.

Many of the bugs found along the way (section 2) have one root cause: something is compiled without the context in
which it will run. Initializer blocks are compiled without the stack frame they run in (B11, B12). A lambda body is
compiled with the enclosing method's loop labels (B10). Members are created after other modules have already been
compiled (B7). The structural suggestions in section 3 remove these causes.

## 2. Bugs found along the way

### 2.1 Verified

| # | Java code | Java | this IDE | cause |
|---|---|---|---|---|
| B1 | `class B extends A { int y = 7; B() { super.foo(); } }`, `A() { x = 5; }` | x = 5, y = 7 | x = 0, y = 0 | `checkIfSuperconstructorCallPresent` (`:917`) counts every call on `super` as `super(...)` (it checks `identifier == ''` only for `this`). So no implicit `super()` is inserted, and `StatementCodeGenerator.ts:108` waits for a `super(...)` that never comes, so the field initializers never run. |
| B2 | `class Outer { class D extends Base { } ... new D(5, 6) }`, `Base(int v, int w)` | v = 5, w = 6 | v = the `Outer` object, w = 5 | `buildStandardConstructors` takes the arguments from stack position 1 on (`:502-503`), but a non-static inner class has the outer object there. The comment "0 is thread, 1 is callback" is wrong too: position 0 holds `this`. |
| B3 | `class O { enum Dir { UP, DOWN } int n() { return Dir.values().length; } }` | 2 | `TypeError: Cannot read properties of undefined (reading '_mn$values$Dir_I$')`; `O.Dir.UP` is `null` | (a) `JavaExecutable` (`:41`) only collects the static initializers of top-level types (`module.ast.innerTypes`). (b) The generated code reads `classes["Dir"]`, but the class object registry uses the path `"O.Dir"` as key (`JavaTypeStore.populateClassObjectRegistry`). |
| B4 | `class O { static class N { static ArrayList<Integer> l = new ArrayList<>(); } }` | `O.N.l != null` | `null` | Same as B3 (a). Constant initial values only work because `compileFieldDeclaration` also stores them directly in the runtime class. Once the initializer runs, `classes.N.$f_l = ...` (`:618`) would throw (B3 b). |
| B5 | `class O { static class B { B(int v) {…} } static class D extends B { int z = 1; } }`, `new O.D(4)` | | `TypeError: Cannot read properties of undefined (reading 'prototype')` | The standard constructor reads `let baseKlass = classes.B` (`:520`): it uses the identifier instead of the path. |
| B6 | `interface I { static class C { ArrayList<Integer> l = new ArrayList<>(); } }` | `new I.C().l != null` | `null` | The instance walk (`CodeGenerator.ts:62`) skips interfaces with `continue` *before* recursing, so classes nested in an interface get neither instance initializers nor standard constructors. |
| B7 | file 1: `Q q = Q.fromJson("{}");`, file 2: `class Q { int x; }` | compiles | error "no matching method" if file 1 is compiled first; compiles if file 2 comes first | `insertJsonMethods` adds the methods while the code generator of file 2 runs. |
| B8 | `class D1 {} class D1 {} class D2 { void m() { int i = "x"; } }` | 2 errors | only the duplicate error: D2 isn't compiled at all | The walks use `return` instead of `continue` when a declaration has no `resolvedType` (`CodeGenerator.ts:65, 142, 171`), so all following siblings are skipped. |
| B9 | `interface J { int X = 5; }` | allowed (implicitly `public static final`) | error "Interfaces können nur statische konstante (final) Attribute besitzen", reported on the whole interface, plus a follow-up error at `J.X` | Interface fields don't become `static final` implicitly. The check exists twice: `CodeGenerator.ts:202` (on `cdef`, i.e. the whole interface) and `InnerClassCodeGenerator.ts:592`. |
| B10 | `for (...) { Runnable r = () -> { break; }; }` | error "break outside switch or loop" | no error; the jump targets a label of the enclosing method | `breakStack`/`continueStack` (and `synchronizedBlockCount`) are not saved when the compiler enters a lambda body. Only `flow` and `snippetsToInsertAfterSuperConstructorCall` are. |
| B11 | `static { int s = 0; for (int i = 1; i <= 4; i++) s += i; sum = s; }` | sum = 10 | sum = 7 | `compileStaticInitializerBlock` compiles in the symbol table of the class, which has no stack frame. `JavaSymbolTable.addSymbol` then skips `getStackFrame()?.addSymbol(...)`, so every local variable keeps `stackframePosition` undefined, and all of them share one slot. |
| B12 | `class K { int a, b; { int t = 7; a = t; } K(int p) { b = p; } }`, `new K(5)` | b = 5 | b = 7 | `compileInstanceInitializerBlock` gives the block a stack frame of its own (`t` at position 1), but its code is copied into every constructor, where position 1 is the first parameter. |

The places outside the two files that address class objects by identifier (B3 b): `TermCodeGenerator.ts:1067, 1617`,
`StatementCodeGenerator.ts:144`, `JUnitTestFramework.ts:119, 130` (`BinopCastCodeGenerator.ts:982, 1117` only use
boxed library types, which are top-level).

### 2.2 Found by reading (not verified)

* `insertJsonMethods` (`CodeGenerator.ts:95`): `hasParameterlessConstructor` is the result of `filter`, which is
  always truthy, so the check never applies. `fromJson` doesn't call a constructor anyway (`JsonTool.ts:138`,
  "todo: call constructor"). Decide whether the rule is needed at all. `doesExtendSystemClass` only checks
  `SystemModule`, not the other library modules (gng, nrw, …); `isLibraryType` would cover all of them. The
  method names `_mn$toJson$string$` and `"_mn$fromJson$" + klass.identifier + "$string"` repeat the name mangling
  by hand; use `method.getInternalName("native")` instead.
* `compileFieldDeclaration`: the branch `else if (field.isFinal() && snippet.type == this.stringNonPrimitiveType &&
  snippet.constant)` (`:612`) is unreachable, because `snippet.constant` is undefined there. `JavaField.initialValueIsConstant`
  is written in 7 places (5 of them here, 2 in `LibraryDeclarationParser`) and read nowhere. `JavaField.initialValue` is only read in the same method, so it can be a
  local variable.
* `compileEnumValueConstruction`: if the arguments of an enum value don't compile, the value is skipped without
  incrementing the ordinal. `cantFindConstructor` is reported on the whole enum instead of on the value, and `field`
  (`:250`) may be `undefined`. All of this only happens after other errors.
* `compileAnonymousInnerClass` calls the `async` method `compileMethods` without `await` (`:71`). It works only
  because `interruptIfNeeded = false` means that the function never awaits.
* The Disassembler (`Disassembler.ts:291-304`) reads `step.lambdaObject` and `step.innerClass`. The code generator
  sets `lambdaObject<n>` (never `lambdaObject`) and, for anonymous classes, `$AnonymousInnerClass<n>`. Only
  lambdas that capture something are shown.
* The fake method node of a lambda (`:312`) has no `parentTypeScope`. `compileMethodDeclaration` reads
  `methodNode.parentTypeScope["isMainClass"]` (`:704`) if the method is called `$main`, which would crash for a
  functional interface whose method is called `$main`. This is unrealistic, but it shows how fragile fake nodes are.
* The comment in `compileClassesEnumsAndInterfaces` (`CodeGenerator.ts:47-48`) says static fields are compiled first
  so that they can be used as `case` constants. No code reads field constants: `case` labels accept final fields via
  `Expr.isFinalField`. The real ordering constraint is that a class's instance initializer must exist before its
  constructors are compiled.

### 2.3 Deviations from Java (to decide, maybe deliberate; fixed, see section 10)

* An enum constructor without modifier (`F(int n) { … }`) gives the error `enumConstructorsMustBePrivate`. In Java it
  is implicitly private, and only `public`/`protected` are errors. The parser gives methods without a modifier the
  visibility `public`, so the check can't tell the two cases apart.
* A class nested in an interface needs an explicit `static` (`interface I { class C {} }` → "Zum Instanzieren eines
  Objekts der Klasse C wird ein Objektkontext der Klasse I benötigt"). In Java it is implicitly static. This is a
  TypeResolver issue.

## 3. Structural suggestions

### 3.1 Members are built by the TypeResolver, not by the code generator

`MemberBuilder` runs for all new or changed modules before any of them is code-generated. Move to it:

* the `JavaMethod` objects of the standard constructors (copies of the base class constructors). Base classes must
  come before derived classes, as in `buildRuntimeClassesAndTheirFields`, which already loops until all runtime
  classes exist;
* `hasOuterClassParameter` of all constructors (today set in `buildStandardConstructors` and in
  `compileMethodDeclaration`);
* `toJson`/`fromJson`, both the method objects and their native implementations. The runtime classes exist at that
  point;
* the checks of declarations that don't need code: constructors in interfaces, abstract methods with a body, interface
  methods with a body, enum constructor visibility, interface fields (make them implicitly `static final`, which fixes
  B9), and the warning "method imitates constructor".

Fixes B7. The workarounds in `TermCodeGenerator.invokeConstructor` can go: `if (method.classEnumInterface !=
klassType) callingConvention = 'java'` (`:730-733`) and the comment "we can't rely on method.hasOuterClassParameter"
(`:742-744`).

One point needs a decision. Today a standard constructor reuses the base constructor unchanged (native calling
convention included) if the class's compiled instance initializer is empty (`:491`). The compiled initializer can be
empty even when fields have initializers: constant primitive values are stored in the prototype instead. Callers have
to know the calling convention, so `MemberBuilder` has to decide it from the AST: no instance initializer blocks, no
field initializers, no `@Inject`, no outer class. That is slightly more conservative (more constructors use the java
calling convention), but it is never wrong.

What stays in the code generator is `compileStandardConstructor(method)`: it generates the code of a constructor that
`MemberBuilder` flagged as a standard constructor.

### 3.2 One walk over the type declarations

Replace the four recursive walks with one list:

```ts
type TypeDeclaration = { node: ASTClassDefinitionNode | ASTEnumDefinitionNode | ASTInterfaceDefinitionNode,
                         type: JavaClass | JavaEnum | JavaInterface };

async start() {
    this.module.programsToCompileToFunctions = [];
    // outer before inner; anonymous classes and declarations without resolvedType are skipped (continue, not return!);
    // creates each symbol table once, with the symbol table of the enclosing type as parent
    const declarations = this.collectTypeDeclarations(this.module.ast);

    for (const d of declarations) this.inScopeOf(d, () => this.compileStaticPart(d));
    for (const d of declarations) if (!(d.type instanceof JavaInterface)) this.inScopeOf(d, () => this.compileInstancePart(d));
    for (const d of declarations) await this.inScopeOf(d, () => this.compileMethods(d));   // awaits between methods
    if (this.module.hasDependencyInjectionAnnotations) {
        for (const d of declarations) if (d.type instanceof JavaClass) this.inScopeOf(d, () => this.compileDIInstance(d));
    }
}
```

`inScopeOf` pushes `d.node.symbolTable` and pops it in a `finally`. Pushing only the type's own table is enough,
because symbol lookup follows the `parent` links (`JavaSymbolTable.findSymbolIntern`), not `symbolTableStack`.
`hiddenWhenDebugging` of the main class is set in `collectTypeDeclarations`.

This replaces about 130 lines (the 4 walks plus the 3 recursion calls in the DI walk) with about 40. It fixes B6 and
B8, and the long method names (`compileInstanceFieldsInitializersAndStandardConstructorsRecursively`, …) go away.

Related, outside the code generator: `JavaExecutable.#setupStaticInitializationSequence` and
`#setupDIInitializationSequence` must collect nested types as well (B3 a, B4). That only works together with 4.1
(class objects by path), because the static initializers of nested types would otherwise throw.

### 3.3 The state of the body being compiled is saved in one place

Methods, lambda bodies and initializer blocks are compiled in the middle of other bodies. Today
`compileMethodDeclaration`, `compileInstanceInitializerBlock` and `compileStaticInitializerBlock` each save and
restore part of the state by hand. `compileMethodDeclaration` also has a second restore path for the early return
(`:758-760`). One helper:

```ts
/**
 * Compiles a method body, lambda body or initializer block. Everything that belongs to the enclosing body
 * is saved before and restored afterwards.
 */
protected compileBody<T>(parameters: JavaParameter[], method: JavaMethod | undefined, compile: () => T): T {
    const saved = [this.flow, this.breakStack, this.continueStack, this.synchronizedBlockCount,
                   this.snippetsToInsertAfterSuperConstructorCall] as const;
    this.flow = new FlowAnalyzer(parameters);
    this.breakStack = []; this.continueStack = []; this.synchronizedBlockCount = 0;
    this.snippetsToInsertAfterSuperConstructorCall = undefined;
    try {
        const result = compile();
        this.flow.end(method, this.module.errors);
        return result;
    } finally {
        [this.flow, this.breakStack, this.continueStack, this.synchronizedBlockCount,
         this.snippetsToInsertAfterSuperConstructorCall] = saved;
    }
}
```

Fixes B10. Alternative with more churn: put these fields into one `BodyState` object that is swapped as a whole, so
that new per-body state can't be forgotten.

**Initializer blocks (B11, B12) need a design decision.** Their local variables need a stack frame, but:

* The static initializer is one `Program` (`buildInitializer`). Give it a symbol table with a stack frame and compile
  all static field initializers and static blocks of the class in it. This is a small change.
* The instance initializer is copied into every constructor, and each constructor has a stack frame of its own with a
  different number of parameters. Options:
  1. compile the instance initializer as a program of its own (`$init`, with frame `[this, locals]`), which each
     constructor calls with the java calling convention after the `super(...)` call (+1 step per object creation);
  2. compile the initializer once per constructor, inside the constructor's symbol table (errors would then be
     reported once per constructor and would have to be filtered);
  3. place the locals of initializer blocks behind the largest frame of all constructors (needs the constructors'
     frame sizes before the bodies are compiled; fragile).

  Recommendation: option 1. It also removes `snippetsToInsertAfterSuperConstructorCall` (the constructor calls `$init`
  after the explicit `super(...)` instead of having the field initializers spliced in) and shortens the generated code
  of classes with several constructors.

### 3.4 `compileMethodDeclaration` in parts

Today: bookkeeping → symbol table → full speed → constructor prologue → body → constructor epilogue with implicit
`super()` spliced in at a remembered index → `Program` → synchronized prologue (`unshift`) → implicit return →
`link` → stubs on the runtime class → callbacks. Proposal:

```ts
compileMethodDeclaration(node: ASTMethodDeclarationNode, classContext: JavaClass | JavaEnum | JavaInterface) {
    const method = node.method;
    if (!method) return;
    this.registerDeclaration(node, method);      // method declaration ranges, annotations, usage positions
    if (!node.statement) return;                 // declaration checks are done in MemberBuilder (3.1)
    method.program = this.compileMethodBody(method, node.statement, classContext, node.range);
    node.program = method.program;
    this.installJavaStubs(classContext.runtimeClass, method, node.statement.isEmpty);
    method.callbackAfterCodeGeneration.forEach(callback => callback());
}

/** for declared methods and lambda functions alike: no fake AST node needed */
compileMethodBody(method: JavaMethod, body: ASTStatementNode, classContext, range: IRange): Program {
    const symbolTable = this.pushAndGetNewSymbolTable(range, true, method.isStatic ? classContext.staticType : classContext, method);
    ...                                          // invisible outer parameter, parameters
    const code = this.compileBody(method.parameters, method, () => [
        ...(method.isSynchronized ? this.enterSynchronizedMethod() : []),
        ...(method.isFullSpeedMethod() ? [`${Helpers.enterFullspeedMode}();\n`] : []),
        ...(method.isConstructor ? this.constructorPrologue(method, classContext, body) : []),
        ...this.compileStatementOrTerm(body) ?? [],
        ...this.methodEpilogue(method, range)    // exit full speed, return this / implicit return incl. leaving synchronized
    ]);
    this.popSymbolTable();
    ...                                          // new Program, link
}
```

* `constructorPrologue` returns `[store outer object, implicit super() call, instance initializer]`. The implicit
  `super()` call depends only on the base class, not on the body, so it can be generated in front of the body. That
  removes `insertPositionForImplicitSuperCall` and the `splice`.
* Replace `checkIfSuperconstructorCallPresent`'s `[boolean, boolean]` with a function `explicitConstructorCall(body):
  "this" | "super" | undefined` that also checks `identifier == ""` for `super` (fixes B1). `StatementCodeGenerator.ts:108`
  should use the same function instead of its own copy of the test.
* `installJavaStubs` is the only place that creates function stubs (today: 3 copies, `:557`, `:863`, `:869`).
  Instance methods get the stub under the runtime name, the internal name and the bridge names. Static methods get
  it without the callback parameter.
* Use `method.isConstructor` throughout (today `methodNode.isConstructor` and `method.isConstructor` are mixed).

`buildStandardConstructors` then generates its code from the same parts: `storeOuterObject()`,
`constructorCall(...)` (section 4), instance initializer, return of `this`. This fixes B2: the parameters of the
super call start after the invisible outer parameter, and they are read from the symbol table instead of being
counted by hand. Delete the commented-out `__programs` code (`:548-555`) and the `debugger` comment (`:476`).

### 3.5 Lambdas, method references and anonymous classes

1. **One runtime class, built at once.** Both methods first create a provisional class, compile the methods into it,
   then build the final class and copy statics and prototype over with `Object.assign` (`:56-95`, `:330-372`). The
   final class can be created at the start if its constructor reads the names of the captured fields from an array
   that is filled after the methods have been compiled:

   ```ts
   /**
    * Runtime class of a lambda function or an anonymous class. Its constructor stores the enclosing object (lambda
    * functions only) and the values of the captured local variables of the enclosing method. Which variables are
    * captured is only known after the methods have been compiled: the caller fills capturedFields then.
    */
   private buildCapturingRuntimeClass(klass: JavaClass, withOuterObject: boolean): string[] {
       const capturedFields: string[] = [];
       klass.runtimeClass = class extends klass.getExtends()!.runtimeClass! {
           static type = klass;
           constructor(...args: any[]) {
               super();
               if (withOuterObject) this[Helpers.outerClassAttributeIdentifier] = args.shift();
               capturedFields.forEach((name, i) => this[name] = args[i]);
           }
       };
       return capturedFields;
   }
   ```

2. **Captured variables in one place**: `capturedVariables(klass, range)` returns the variables (and calls
   `flow.onRead` for them) plus their field names. Today this is spelled out twice with two `filter(...).map(...)`
   each.
3. **One helper for values stored on the step**: `stepConstant(name, () => value)` returns the hook and the
   expression `this.<name><n>`. It replaces the three counters (`innerclassCounter`, `lambdaCounter`,
   `methodReferenceCounter`) and three naming schemes. It can also set what the Disassembler reads, consistently for
   all three cases (2.2).
4. **The lambda method without a fake node**: `compileLambdaFunction` calls `compileMethodBody` (3.4) directly.
5. **Synthetic AST nodes**: `compileMethodReference` builds 7 kinds of AST literals inline (symbol, method call,
   parameter, cast, return, new object, type node, `:135-238`). Move the builders to a small helper (or to
   `ASTNodeFactory`), so that `compileMethodReference` only contains the decisions documented in its comment.
6. `isStatementExpression` and `InnerClassCodeGenerator.assignmentOperators` (`:407-427`) are about the AST, not about
   code generation, and `assignmentOperators` duplicates `TermParser.assignmentOperators`. Move
   `isStatementExpression` to the parser side and use the existing list.
7. `compileAnonymousInnerClass` calls the synchronous part of the method compilation (3.2: only the top-level loop is
   `async`).

### 3.6 Files

With 3.1–3.5 done, the code can be redistributed so that the class names say what's inside:

| file | content |
|---|---|
| `MemberCodeGenerator.ts` (new, extends `StatementCodeGenerator`) | field declarations, initializer blocks, explicit and standard constructors, methods, stubs (`compileMethodBody`, `compileBody`) |
| `InnerClassCodeGenerator.ts` (extends `MemberCodeGenerator`) | only what its name says: anonymous classes, lambdas, method references (lambdas are compiled to inner classes) |
| `CodeGenerator.ts` | entry point, walk over the type declarations, static part, enum values, DI instances |
| `MemberBuilder.ts` (TypeResolver) | standard constructor declarations, `toJson`/`fromJson`, declaration checks (3.1) |

The runtime-class helpers that need no generator state (`installJavaStubs`, `buildCapturingRuntimeClass`) can be
plain functions in a module of their own.

Open point, not tried: `JavaReplCodeGenerator` extends `StatementCodeGenerator` and throws `Method not implemented.`
for lambdas and anonymous classes. If it extended `InnerClassCodeGenerator` instead, the console might support lambdas.
Captured variables live on the console's own stack frame, so this needs testing.

## 4. Helpers for generated JavaScript

These are small and independent, so do them first. Each one removes repeated code and gives one place to get things
right.

| helper | replaces | fixes |
|---|---|---|
| `classObject(type)` → `` `${Helpers.classes}["${type.pathAndIdentifierAsDotSeparatedString}"]` `` | the 3 spellings in `CodeGenerator.ts:224, 248, 252`, `InnerClassCodeGenerator.ts:520, 618, 623` and the places listed under 2.1 | B3 b, B5 |
| `THIS` = `Helpers.elementRelativeToStackbase(0)` | 13 occurrences in `InnerClassCodeGenerator` | – |
| `storeOuterObject()` | `:516`, `:767` | – |
| `constructorCall(object, constructor, args)` → `Code` or `Expr`, for both calling conventions (native: direct call; java: `(t, undefined, …)`, `STEP`, result from the stack) | standard constructor super call (`:505-529`), implicit `super()` (`:813-827`), DI initializer (`CodeGenerator.ts:292-309`) | – |
| `enumClass = classObject(javaEnum)` local variable | 4 × `${Helpers.classes}["${javaEnum.identifier}"]` in `compileEnumValueConstruction` | B3 b |

Note: the standard constructor calls the base constructor via `baseKlass.prototype.<name>.call(obj, …)` rather than
`obj.<name>(…)`. The copy has the same runtime name as the base constructor (copies keep their `declaration`), so
`obj.<name>` would call the copy itself. This is not obvious from the code; `constructorCall` needs a parameter for it
and a comment.

With `constructorCall`, the DI initializer (`CodeGenerator.ts:260-318`) shrinks to about 15 lines. It could also use
`invokeConstructor`, like `compileEnumValueConstruction` does, if it is given a node for the range.

## 5. Small cleanups

* **`compileFieldDeclaration` (93 lines)**: the static and the instance branch do the same 4 things (compile the
  initial value, detect a constant, store a value in the runtime class or its prototype, generate the assignment).
  Merge them and keep only the real differences as variables: target object (`classObject(classContext)` or
  `THIS`), holder (`runtimeClass` or `runtimeClass.prototype`), and when a constant can skip the assignment.
  Static fields always need the assignment, presumably because the static initializer resets the static state at
  every program start, while the runtime class lives longer than one run. The code doesn't say so; add a comment.
  Remove the dead branch and `initialValueIsConstant` (2.2).
* `classOfCurrentlyCompiledStaticInitialization` is set and reset by hand around one call (`:600-602`). Pass it
  through `compileBody`'s state or a `try/finally` helper.
* `registerUsagePosition`: `if (isConstructor) { register(class); register(method) } else { register(method) }`
  (`:712-717`) → `if (isConstructor) register(class); register(method);`.
* `compileStaticInitializerBlock` and `compileInstanceInitializerBlock` differ only in the symbol table (and that
  difference is B11). Merge them into `compileInitializerBlock` (see 3.3).
* The visibility of the methods is arbitrary (`private`, `protected`, public mixed). Make the entry points of the
  walk and the helpers `private`. Keep public only what other classes call (`compileLambdaFunction`,
  `compileAnonymousInnerClass` via the abstract declarations in `BinopCastCodeGenerator`).
* `progressManager` is declared in `BinopCastCodeGenerator` but only used by `compileMethods`. Pass it to
  `CodeGenerator` only.
* The JSDoc "Compiles expressions like new MyAbstractClass(…)" (`:43-48`) sits above the field `innerclassCounter`,
  so it documents the field instead of `compileAnonymousInnerClass`.
* Commented-out code and comments that only describe old states: `// this.compileMainProgram();`,
  `// let outerClass = …`, `// oldClass.__programs = [];`, `// this.currentSymbolTable.addSymbol(field);`,
  the "The following line is not necessary …" block (`:733-735`), `// let getBaseClass …` (`:519`),
  `// undefined für callback` (German).
* `CodeGenerator.ts:47-48`: correct the comment about the order of the phases (2.2).
* `compileEnumValueConstruction`: report `cantFindConstructor` on the value, guard `field`, keep the ordinal of
  following values (2.2).

## 6. Suggested order

Each step with `npx tsc` and the full test suite (about 15 s).

1. Regression tests for B1–B12 as `/**::` blocks (`ClassBasicsTest`, `NamedInnerClassesTest`,
   `InnerClassAndLambdaTest`, `LambdaTest`, `DependencyInjectionTest`; B7 needs a small two-file test in
   `src/test/*.test.ts`, because the harness compiles one file per block).
2. Helpers from section 4 and the cleanups from section 5 (low risk). This fixes B3 b and B5.
3. One walk (3.2), plus nested types in `JavaExecutable`. This fixes B3, B4, B6 and B8.
4. `compileBody` (3.3). This fixes B10. The static initializer gets a stack frame (B11). Then decide and implement
   the instance initializer program (B12).
5. Split `compileMethodDeclaration` (3.4), with `explicitConstructorCall` (B1) and the standard constructors built
   from the same parts (B2).
6. Lambdas and anonymous classes (3.5).
7. Members in `MemberBuilder` (3.1). This fixes B7 and B9 and removes the workarounds in `TermCodeGenerator`. It is
   the largest step, because it touches the TypeResolver.
8. Redistribute the code among the files (3.6). Do this last, as a pure move, so that the earlier diffs stay readable.

Rough size estimate: the two files shrink from 1,290 to about 900 lines, plus about 80 lines that move to
`MemberBuilder`. The walk, `compileMethodDeclaration`/`buildStandardConstructors` and the lambda scaffolding
account for most of the difference.

## 7. Status (2026-12-11): done

All steps of section 6 are done; B1–B12 are fixed and have regression tests. Result: `CodeGenerator.ts` (195
lines), `MemberCodeGenerator.ts` (new, 378), `InnerClassCodeGenerator.ts` (319), helpers `GeneratedCode.ts`,
`RuntimeClasses.ts`, `SyntheticNodes.ts` (about 60 lines each), about 170 lines more in `MemberBuilder`.

Decisions and deviations from the plan:

* Steps 4 and 5 were done together: where the instance initializer is called depends on the constructor prologue.
* Instance initializer: option 1 (a program of its own, `type.instanceInitializer`; called via a step property, see
  `TermCodeGenerator.stepConstant`). After an explicit `super(...)` the call is appended by
  `StatementCodeGenerator.compileStatementOrTerm` (`explicitConstructorCall`, no saved state).
  `snippetsToInsertAfterSuperConstructorCall` is gone. The static initializer has a stack frame without `this`.
* Every initializer part (field initializer, initializer block, enum values) is a body of its own (`compileBody`), so
  each block keeps its own flow analysis as before. `compileBody` also saves
  `classOfCurrentlyCompiledStaticInitialization`: it is set for the whole static initializer (static blocks register
  dependencies, too) and reset in method bodies of lambdas/anonymous classes inside it.
* `toJson` only goes to the topmost user class of a hierarchy (subclasses inherit it): `InheritanceChecker` now sees
  the methods and would report "overrides final method". The parameterless-constructor rule was dropped (it never
  applied); "extends a library class" uses `isLibraryType` of the declaration.
* Standard constructors of a parameterized base class are instantiated with `MemberTypes.instantiateMethod`, not via
  `getOwnMethods()` of the parameterized type: that caches its methods before `InheritanceChecker` adds the
  inherited abstract methods to the declaration (missing bridge names, wrong `@Override` warnings).
* Fields are compiled via `ASTFieldDeclarationNode.resolvedField` (now also set for enums and interfaces); interface
  fields are implicitly `public static final`, and `IJavaClass.getField` finds the constants of implemented
  interfaces.
* `DIValidator` now sees standard constructors, so it reports an `@Instance` class whose standard constructors all
  have parameters (before, its `@Instance` object was silently not created).
* `BaseSymbolTable.findSymbolTableAtPosition` prefers the innermost table: the tables of the static and the instance
  initializer span the whole class.

Bugs found and fixed along the way (all with regression tests):

* Static initializers ran in reverse order (`Scheduler` pushes the programs onto the program stack), reads like
  `B.x` and reads in static blocks registered no dependency, `@Instance` objects were created before the static
  initializers and before the objects injected into them.
* A lambda function or anonymous class inside another one read captured variables of a method further out from the
  wrong stack frame (`InnerClassCodeGenerator.capturedValue`).
* Constructors of non-static inner classes didn't get the enclosing object when called by `super(...)`, `this(...)`,
  the implicit `super()` call or a standard constructor (`TermCodeGenerator.outerObjectForConstructorCall`).
* Initializer block nodes had the range of their `{` only, so completion and debugger didn't find their symbol
  tables (locals of static blocks were offered in all methods instead); `CursorContextAnalyzer` treated instance
  initializer blocks as class body.

Behavior changes: classes with field initializers but without constructor now always get standard constructors
with java calling convention (one more step per object creation); methods without body get no symbol table; lambda
functions in field initializers aren't in `methodDeclarationRanges` any more (method highlighting).

Not done / found but not fixed: the open point of 3.6 (`JavaReplCodeGenerator`), the deviations of 2.3; completion
inside the array literal of a field initializer doesn't offer static fields; `I5.Deep d = i5.new Deep();` (inner
class of an inner class) reports a type error. The Disassembler change (lambda objects and anonymous classes are
shown now) wasn't checked in the browser. All of these except 2.3 are done in a follow-up, see section 9.

## 8. Summary

All eight steps of the plan are done. All twelve bugs (B1–B12) are fixed and have regression tests. `tsc` is clean,
all 673 tests pass (641 before), and the embedded production bundle builds.

**New structure**

- `CodeGenerator.ts` (195 lines): one walk over the module's type declarations, then the static part, enum values and
  `@Instance` objects.
- New `MemberCodeGenerator.ts` (378): methods, constructors, field initializers and initializer blocks, compiled
  through one `compileBody` that saves and restores the state of the enclosing body.
- `InnerClassCodeGenerator.ts` (319): only anonymous classes, lambdas and method references.
- Three small helper modules: `GeneratedCode.ts` (repeated JavaScript idioms such as `classObject`),
  `RuntimeClasses.ts` and `SyntheticNodes.ts`.
- `MemberBuilder` now builds standard constructors and `toJson`/`fromJson`, and runs the declaration checks.

**Decisions where the plan left a choice or needed a change**

- **Instance initializer:** option 1. It is a program of its own, and constructors call it after the base class
  constructor, so there is one more step per object creation.
- **Steps 4 and 5:** done together, because where that call goes depends on the new constructor prologue.
- **`toJson`:** only the topmost user class of a hierarchy gets it, and subclasses inherit it. Otherwise the existing
  check would report "overrides final method" for every subclass, because it now sees these methods.

**Bugs outside the review, found along the way and fixed (all with tests)**

- **Static initializers ran in reverse order.** On top of that, reads like `B.x` and static blocks registered no
  dependency. `@Instance` objects were created before the static initializers and before the objects injected into
  them.
- **Captured variables two levels out:** a lambda or anonymous class nested in another one read them from the wrong
  stack frame. This included lambda inside lambda.
- **Inner class constructors:** constructors of non-static inner classes never got the enclosing object when called
  through `super(...)`, `this(...)`, the implicit `super()` or a standard constructor.
- **Interface constants** couldn't be used by their simple name in implementing classes.
- **Code completion in initializer blocks:** the parser gave these blocks the range of their `{` only, and the
  completion treated instance initializer blocks as class body. Locals of static blocks were wrongly offered in every
  method of the class.

**Behavior changes**

- Classes with field initializers but no constructor now always get standard constructors with the java calling
  convention. This costs one more step per object creation.
- The DI check now reports an `@Instance` class whose standard constructors all need arguments. Before, its object was
  silently not created.

**Not done**

- The open point about `JavaReplCodeGenerator` and the Java deviations in section 2.3.
- Two issues found but not fixed: completion doesn't offer static fields inside the array literal of a field
  initializer, and `i5.new Deep()` for an inner class of an inner class reports a wrong type error.
- The Disassembler now shows all lambdas and anonymous classes, but this wasn't checked in the browser.

The architecture section of `CLAUDE.md` describes the new structure; section 7 has the details. The points under
"Not done" except 2.3 were done afterwards, see section 9.

## 9. Follow-up (2026-12-11): console, open issues

**Lambda functions and method references in the console** (open point of 3.6). `JavaReplCodeGenerator` extends
`InnerClassCodeGenerator`. Needed besides:

- the console has no enclosing class without running program: a lambda class then gets no `outerType`;
- `JavaRepl.prepareThread` turns all programs of the console's module into functions, the lambdas' too (before only
  the console's program);
- in a paused program, the console's statements run in the paused method's frame and can't declare variables, so a
  method reference there doesn't store its object in an invisible local variable (it is evaluated at each call);
- `JavaRepl.compile` removes the lambda classes from the inner types of the paused method's class again, as it
  removes the console's symbol tables (it compiles at every keystroke);
- anonymous classes would have to be declared as types (TypeResolver), which the console's statements don't do:
  `JavaReplParser` reports `anonymousClassNotPossibleInConsole` and skips the class body (before: exception).

Captured variables work in both modes: without running program they are read from the console's stack frame, in a
paused program from the paused method's (the console's program shares its stack base). Tests:
`src/test/JavaRepl.test.ts` (console without GUI: `JavaRepl` with a stubbed `IMain`, programs paused by a
breakpoint, continued afterwards to check the stack). Casting a lambda function or method reference, e.g.
`((Function<Integer, Integer>) n -> n + 1).apply(2)`, wasn't possible anywhere at that point (fixed in section 10).

**`I5.Deep` inside the class enclosing `I5`**: `TypeNodeResolver.findPrimaryTypeByIdentifier` returned the type of
the first identifier at once when it was found in the enclosing scopes or the imports, and ignored the rest
(`.Deep`). Only types found in the type store went through the remaining identifiers. Both now do. Tests in
`NamedInnerClassesTest`.

**Completion inside the array literal of a field initializer**: `CursorContextAnalyzer` took the declaration from
the array literal's `{` on, so it missed the `=` and assumed a member declaration (types only). In the class body the
member now begins in front of the outermost block.

**Browser check** (embedded IDE on a separate vite port, Edge via `playwright-core`): the Disassembler shows
"Lambda object:" for a lambda function without captured variables and "Inner class:" for a capturing lambda function
and an anonymous class; the program runs without page errors; in the GUI console,
`Function<Integer, Integer> f = n -> n + y;` with a console variable `y` and `f.apply(2)` gives `Integer 42`.

Still open: the deviations of 2.3 (done afterwards, see section 10).

## 10. Follow-up (2026-12-11): deviations from Java

**Enum constructors** (2.3): without visibility modifier they are implicitly private (JLS §8.9.2), only `public`
and `protected` are errors. The parser now records whether a visibility modifier was written
(`ASTNodeWithModifiers.hasVisibilityModifier`, taken over by method nodes); `MemberBuilder.buildMethods` makes enum
constructors without one private. The message `enumConstructorsMustBePrivate` says that.

**Member types which are implicitly static** (2.3): a class nested in an interface is implicitly `public static`
(JLS §9.5), member interfaces and member enums are implicitly static (JLS §8.5.1, §8.9). The parser sets `isStatic`
of their nodes (`Parser.parseClassOrInterfaceOrEnum`), so everything after it (outer object, constructors, type
parameters) treats them as static.

**Casting a lambda function or method reference**: `(Function<Integer, Integer>) n -> n + 1`. The cast type is the
target type, and the cast expression has the cast type (JLS §15.16, `TermCodeGenerator.compileExplicitCast`).
Brackets around a lambda function or method reference don't change anything in Java, so the parser leaves them out
of the AST (`TermParser.parseBracketedTerm`): `(Function<...>) (n -> n + 1)`, `Runnable r = (() -> ...);` and
`list.forEach((e -> ...))` work as without them.

Found along the way:

- Objects of lambda functions weren't instances of their functional interface at runtime (`o instanceof Function`
  was false, `(Function<...>) o` threw a `ClassCastException` if `o` had type `Object`): the lambda class wasn't
  registered with its ancestors (`registerExtendsImplementsOnAncestors`), which the TypeResolver only does for the
  declared types.
- The test harness's print manager (`src/test/StoreOutputPrintManager.ts`) dropped the line break of `println()`
  without arguments (the IDE's `PrintManager` prints it).

Tests: `LambdaTest` (casts, brackets, error for a cast to a type which isn't a functional interface, `instanceof`),
`ClassBasicsTest` (enum constructors), `NamedInnerClassesTest` (implicitly static member types).

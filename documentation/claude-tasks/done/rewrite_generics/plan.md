# Plan: cleaning up generics in the type system and simplifying the TypeResolver

Status: implemented on branch `rewrite-generics` (2026-12-05), one commit per step, with the recommendations of §5.
See "Implementation notes" below for where the implementation differs from the plan.
Task: [rewrite_generics.md](rewrite_generics.md), items b. (type system / generics) and c. (TypeResolver).

---

## Implementation notes (2026-12-05)

All steps 0–8 are done; all tests pass after every step. Differences from the plan:

- **Import cycles (step 2):** `TypeFactory` doesn't import the type classes; `JavaClass.ts`, `JavaInterface.ts` and
  `JavaArrayType.ts` register their constructors in `TypeFactory.constructors`. `TypeFactory`, `Substitution` and
  `TypeRelations` use `import type` only. Caches are `WeakMap`s in `TypeFactory`, not fields of the declarations.
- **Generic method signatures (step 2):** comparing `<R> Stream<R> map(...)` with `<R> LazyStream<R> map(...)` needs the
  type parameters of one method renamed to those of the other first (JLS §8.4.4, `MemberTypes.adaptTypeParameters`).
  The old `toString()` comparisons hid this.
- **Raw types (step 5):** the plan represents a raw type as `Box<Object>` (§2.6) but also wants raw types to be
  compatible with every parameterization (§2.7). That only works with a marker: parameterized types have `isRaw`, and
  the supertypes of a raw type are raw. `new X<>()` without a target type to infer from is raw, too (before, it was only
  accepted thanks to bug P1).
- **Target type (step 5):** the "possible extension" of §2.9 was needed: `Optional.empty()` (declared as
  `static Optional<T> empty()` with the class's `T`, now `static <T> Optional<T> empty()`) relied on P1. Type
  parameters which no argument determines are now inferred from the target type of the call.
- **New error messages:** `typeArgumentDoesNotFitBound` (P5), `wildcardParameterOnlyAcceptsNull` (e.g. `add(5)` on
  `List<? extends Number>`, instead of a plain "method not found"), `typeParameterWithSuperBound` (`<T super X>` isn't
  Java), `wildcardWithSeveralBounds`, `wildcardOnlyAsTypeArgument`.
- **Further bugs found and fixed:** `<U extends T>` was rejected; generic methods with a class type parameter in their
  parameter list (`<R> R apply(T t, Function<T, R> f)` on `Box<String>`) and constructors of generic base classes with
  a type parameter in their parameter list failed at runtime with "... is not a function" (fixed by step 6);
  `int[][]` is now a subtype of `Object[]`; `List<int[]>` no longer reports a bound error.
- **Step 7** was mostly done in steps 2 and 3; it only added raw types for generic library types used without type
  arguments.
- **Step 8:** `GenericMethod` is merged into `JavaMethod` (`genericTypeParameters`, `isGeneric()`).

Not done (outside this plan): compile-time checks of explicit casts between unrelated classes.

Done afterwards (2026-12-05): boxing followed by widening (`Number n = 5;`), target typing of generic method calls and
diamonds in argument position (`TermCodeGenerator.PendingArgument`; the target type of a call is now added before its
lambda arguments are compiled), `Outer<String>.Inner` (`ParameterizedClassType.parameterizedOuterType`, also
`outer.new Inner()` as in java), and `toString()` of java.util collections prints strings without quotes.
Also: `List<String> l = new ArrayList<Integer>();` is an error now (a special case accepted every new-expression
whose class fit to the declared type), and `HashMap.toString()` gives java's `{k1=v1, k2=v2}`.
The two "possible extensions" of §2.9: the target type also gives an equal bound to type parameters which the
arguments determine, if it fits to their bounds (`List<Number> l = Arrays.asList(1, 2)`); explicit type arguments
(`Util.<String>id(x)`, `this.<T>m()`) are parsed and fix the type parameters (no inference).

---

## 0. How to read this plan

The plan has five parts:

1. **Analysis** (§1): what the code does today, and what exactly is wrong with it. Each point refers to
   files and lines. Probe tests found 7 real bugs (§1.3).
2. **Target design** (§2): the type model I propose, explained with code.
3. **Migration steps** (§3): 9 steps (0–8). After each step the compiler builds, all tests pass and the step
   can be committed on its own. You can stop after any step and still have a better compiler than before.
4. **Effects on parser/AST (a.) and code generator (d.)** (§4).
5. **Decisions for you** (§5). I need your answers to these before step 2.

### TL;DR

| Step | Change | Main effect |
|---|---|---|
| 0 | Regression tests for generics | Safety net. Probes for the 7 bugs are ready as tests. |
| 1 | Split the TypeResolver into phases with one class each | c.: a ~80-line orchestrator plus small classes. Fixes the phase-ordering problem and stops the resolver from changing the AST. |
| 2 | `kind` tag, `Substitution`, `TypeFactory`, `isSameType` | Replaces 16 `getCopyWithConcreteType` implementations and the type comparisons via `toString()`. |
| 3 | `WildcardType` separate from type variables, `MemberTypes` | Removes the wildcard special cases from the code generator. Fixes P15. |
| 4 | `InferenceContext` for calls of generic methods | Removes `catches` (inference as a side effect of cast checks). Fixes P5 and P6b. |
| 5 | `TypeRelations`: all subtyping rules in one file | Replaces 8 `canImplicitlyCastTo` implementations. Fixes P1–P4. |
| 6 | Members of parameterized types; method runtime names come from the declaration | Removes the copy and name hacks in `JavaMethod`. |
| 7 | Library declarations build their types through `TypeFactory` | Only one way to create types. |
| 8 | Cleanup, renames, adapting consumers (class diagram, API printer, debugger, docs) | |

**Non-goals**
- The lexer and parser stay as they are. The AST gets only small changes (§4).
- The runtime naming scheme `_mj$<name>$<ReturnType>$<ParamTypes>` (e.g. `_mj$next$E$`) stays unchanged:
  every library class depends on it.
- No full Java type inference (JLS §18). The plan uses a simplified but principled version that covers what
  students write.
- The runtime representation stays as it is (erasure: one runtime class per generic class).

---

## 1. Analysis of the current state

### 1.1 The type model today

```
BaseType
└── JavaType                         abstract; genericTypeParameters, getCopyWithConcreteType(typeMap)
    ├── PrimitiveType, NullType      (runtime/system/primitiveTypes; includes void and the primitive string)
    ├── JavaArrayType
    ├── StaticNonPrimitiveType       type of "Math" in Math.sin(x)
    └── NonPrimitiveType             fields, methods, runtimeClass, extendsImplements registry
        ├── ThisType                 pseudo type "This" for fluent library methods
        ├── GenericTypeParameter     type variable T  AND  wildcard ?  AND  (via catches) inference variable
        ├── IJavaInterface
        │   ├── JavaInterface                  declaration, raw type and "self type" I<T> at once
        │   └── GenericVariantOfJavaInterface  I<String>: isGenericVariantOf + typeMap
        └── JavaTypeWithInstanceInitializer
            ├── JavaEnum
            └── IJavaClass
                ├── JavaClass                  declaration, raw type and "self type" Box<T> at once
                └── GenericVariantOfJavaClass  Box<String>: isGenericVariantOf + typeMap
```

Generic information lives in two places:
- On declarations: `genericTypeParameters: GenericTypeParameter[]` (`JavaClass`, `JavaInterface`, `GenericMethod`).
- On uses: `typeMap: Map<GenericTypeParameter, NonPrimitiveType>` (`GenericVariantOf*`).

### 1.2 Problems

#### P-A Generic logic is copied into many classes

- `getCopyWithConcreteType` has **16 implementations in 13 files**: all type classes, plus `JavaField`,
  `JavaParameter`, `JavaMethod`, `GenericMethod`, `NullType`, `PrimitiveType` and `JavaPackage`.
- `canImplicitlyCastTo` has **8 implementations in 6 files**. In addition there are
  `BinopCastCodeGenerator.canCastTo` (primitives, arrays) and `GenericTypeParameter.acceptsValueOfType`,
  `containsTypeArgument` and `canBeReplacedByConcreteType`.
- `toString`, `getAbsoluteName` and `getDeclaration` exist with nearly identical code in `IJavaClass`,
  `JavaClass`, `GenericVariantOfJavaClass`, `IJavaInterface`, `JavaInterface` and `GenericVariantOfJavaInterface`.
- One rule ("find the supertype of `ArrayList<Integer>` that is a variant of `List`, then compare the type
  arguments") is implemented three times: `GenericVariantOfJavaClass.canImplicitlyCastTo` (twice, for class
  targets and for interface targets) and `GenericVariantOfJavaInterface.canImplicitlyCastTo`. Each copy has
  different bugs (P-E).

#### P-B One class for three concepts

[GenericTypeParameter](../../../src/compiler/java/types/GenericTypeParameter.ts) is a type variable (`T`), a
wildcard (`?`, flag `isWildcard`) and, through `catches`, an inference variable. As a result, several of its
methods (`containsTypeArgument`, `acceptsValueOfType`, `canImplicitlyCastTo`) branch on `isWildcard` and `catches`.

Worse, wildcards end up as **types of expressions**. For example, `List<? extends Number> l; l.get(0)` has the
type `? extends Number`. So the code generator needs special cases in several places:

- `StatementCodeGenerator.replaceWildcardByUpperBound` (enhanced for loop)
- `InnerClassCodeGenerator.getParameterTypesOfLambdaFunction` (uses `lowerBound`) and `compileLambdaFunction`, lines 301–306
- `BinopCastCodeGenerator.compileCast`, line 595 (`castTo.isWildcard && castTo.lowerBound`)
- `TermCodeGenerator.inferTypeArgumentsOfDiamond`, line 228

#### P-C Type inference as a side effect of cast checks

For a call of a generic method, `searchMethod` calls `method.initCatches()`. This sets `catches = []` on the
**shared** type parameter objects of the declaration. After that, every `canImplicitlyCastTo(...)` call that
meets such a type parameter records the argument type and returns `true`:

```ts
// GenericTypeParameter.acceptsValueOfType (GenericTypeParameter.ts:199)
if (this.catches) {
    this.catches.push(valueType);
    return true;                  // no check against the bounds of the type parameter!
}
```

`catches.push` occurs in 6 places (GenericTypeParameter ×3, JavaClass ×2, StatementCodeGenerator), and
`JavaInterface` branches on `catches` as well. The consequences:

- A *question* ("can A be cast to B?") changes state. Asking it twice, or asking it for a candidate method that is
  discarded later, changes the result.
- Bounds are never checked (P5).
- The state lives on shared objects. The type parameters of library methods (e.g. `T` of `Collections.sort`)
  keep their state across all compilations. Copies share the array (`copy.catches = this.catches`), and only
  this aliasing carries the return type of a lambda back to the original method.
- `getNonGenericCopyWithConcreteTypes` returns a plain `JavaMethod` when all type parameters were caught.
  `compileMethodCall` then skips `checkCatches`, because the method is no longer a `GenericMethod`. So
  contradictory caught types are never reported, and the first caught type wins (P6b).

#### P-D No canonical types, so types are compared as strings

Every `getCopyWithConcreteType` call creates new objects (`new GenericVariantOfJavaClass(...)`). The only cache
(`TypeResolver.absoluteNameToResolvedTypeMap`) lives for a single TypeResolver run and only covers type nodes. So
two `List<String>` are usually different objects, and the code compares strings instead:

- `JavaClass.ts:229, 308, 986, 1022`, `BinopCastCodeGenerator.ts:778`,
  `StatementCodeGenerator.typesAreIdentical` and `searchMethod` (`toString().toLocaleLowerCase()`).
- `JavaClass.canImplicitlyCastTo`: `bType.identifier == this.identifier` (P4).
- `fastExtendsImplements(destType.identifier)`: the registry is keyed by `pathAndIdentifierAsDotSeparatedString`,
  but the compile-time callers pass `identifier` (`TermCodeGenerator.ts:380, 1272, 1274`,
  `GenericTypeParameter.ts:139, 142`). The result is wrong for inner classes.

#### P-E Subtyping bugs

The cause of P1–P3, in `GenericVariantOfJavaClass.canImplicitlyCastTo` (JavaClass.ts:982–1000):

```ts
for (let genericParameter of iibm.isGenericVariantOf.genericTypeParameters!) {
    let myType = iibm.typeMap.get(genericParameter);
    let othersType = ot1.typeMap.get(genericParameter);

    if (myType?.toString() == othersType?.toString()) continue;

    if (othersType instanceof GenericTypeParameter) {
        if (othersType.isWildcard) {
            for (let ext of othersType.upperBounds) {
                if (myType?.canImplicitlyCastTo(ext)) return true;   // P3: returns before checking the other type arguments
            }
        } else if (othersType.catches) {
            othersType.catches.push(myType);
        }
    }
    // P1, P2: two different non-wildcard type arguments simply fall through, there's no "return false"
}
return true;
```

The interface variant (`GenericVariantOfJavaInterface.canImplicitlyCastTo`) does it correctly: a variant of
P15 without the lambda (`StringSupplier ss = null; Getter<Integer> gi = ss;`) is rejected as it should be.

#### P-F Runtime method names depend on substituted types

`JavaMethod.getInternalName()` builds the name from the parameter types: `_mj$add$boolean$E`. A copy for
`List<String>` would compute `_mj$add$boolean$String`. So the copy gets the original's cache
(`newMethod.internalNameCacheWithGenericParameterIdentifiers = this.internalNameCache`, JavaMethod.ts:127).
Later, `takeInternalJavaNameWithGenericParamterIdentifiersFrom` overwrites it again with the names of interface
or base class methods, and bridge names follow `isCopyOf` chains.

The actual rule is simple: *the runtime name of a method is that of its declaration, or that of the method it
overrides*. But it is spread over `JavaMethod`, `GenericMethod`, `JavaClass.takeSignaturesFromOverriddenMethods`,
`JavaClass.checkIfInterfacesAreImplementedAndSupplementDefaultMethods` and `InnerClassCodeGenerator`.

#### P-G Two parsers for type syntax

User code goes AST → `TypeResolver.resolveTypeNode`. Library declarations go through
`LibraryDeclarationParser.parseType`. The two differ:

- The library parser creates a wildcard and then mutates it (`t.upperBounds.push(...)`, line 334).
- It mutates array types (`type.dimension++`, line 352).
- `parseGenericParameterDeclaration` reads a lower bound after `implements` (lines 286–288). That is not Java syntax.

The results look the same but are built differently, so every change has to be made twice.

#### P-H TypeResolver (item c.)

- [TypeResolver.ts](../../../src/compiler/java/TypeResolver/TypeResolver.ts) is one class with 957 lines;
  `resolve()` runs 11 passes. Method names like `generateNewTypesWithGenericsButWithoutFieldsAndMethodsAndResolveOuterTypes` show the
  problem: phases are named after what they *don't* do yet.
- **Ordering problem:** `resolveTypeReferences()` resolves *all* type nodes before
  `resolveGenericParameterTypesAndExtendsImplements()` sets bounds and supertypes. So raw types first get
  `Object` for every type parameter. Later, `checkGenericTypeInstantiation` (lines 427–439) **changes the
  typeMap of an already cached, shared variant** to the upper bound, after its cache key (`getAbsoluteName()`)
  was computed with `Object`.
- **AST mutation:** a raw type `Box` is turned into a generic instantiation node in place
  (`genericTypeNode.kind = TokenType.genericTypeInstantiation`, line 291). For anonymous classes, `extends`
  is moved to `implements` in the AST (line 628).
- **Checks and error reporting live in type classes:** `JavaClass.checkIfInterfacesAreImplementedAndSupplementDefaultMethods`,
  `takeSignaturesFromOverriddenMethods` and `checkIfAbstractParentsAreImplemented` are about 250 lines in
  `JavaClass`, including quickfix creation.
- **REPL:** `JavaReplCompiler` runs the whole `resolve()` (imports, cycle detection over all types, fast-lookup
  initialization of the whole type store) only to resolve the type nodes of one statement. The REPL never
  declares types (`JavaReplParser extends StatementParser`).

### 1.3 Probe results

I wrote temporary tests (`src/test/java/TmpGenericsProbe.java`, already deleted again). Expected behavior =
what javac does. Source code: appendix A.

| Probe | Java code (short) | Today | Java |
|---|---|---|---|
| P1 | `ArrayList<Integer> a; List<String> l = a;` | compiles | error |
| P2 | `SubBox<Integer> s; Box<String> b = s;` (user classes) | compiles | error |
| P3 | `HashMap<Integer,Integer> h; Map<? extends Number,String> m = h;` | compiles | error |
| P4 | `A.X x = new B.X();` (two different static nested classes named X) | compiles | error |
| P5 | `static <T extends Number> void f(T t)` called as `f("x")` | compiles, prints x | error |
| P6b | `static <T> T second(T a, T b) { return b; }`, `second("a", 1) instanceof Integer` | `false` (1 became "1") | `true` |
| P15 | `interface StringSupplier extends Getter<String> {}`, `StringSupplier s = () -> "x";` | error "lambda not possible" | compiles |
| P6–P14 | other cases: F-bounds, nested generics, `IntList extends ArrayList<Integer>`, raw types, `? extends` read, generic method of a generic class with a lambda, ... | pass | pass |

### 1.4 What is good and should stay

- Library declarations (`__javaDeclarations`) are separate from runtime classes, and the naming scheme of
  runtime methods works.
- `IJavaClass`/`IJavaInterface` let code ask `instanceof IJavaClass` for raw and parameterized types alike.
  I keep this.
- `GenericVariantOf*` caches fields and methods lazily. I keep the caches. With canonical variants they
  actually pay off, because each variant is created only once.
- `findTypeInEnclosingScopes` (rules for type parameters in static contexts) is good. I keep it as is.
- Diamond inference (`new X<>()`) and inference of lambda return types work. I keep their behavior and only
  reimplement them on top of the new parts.

---

## 2. Target design

### 2.1 Overview

```
src/compiler/java/types/
  JavaType.ts                 + readonly kind: TypeKind, readonly typeId: number
  TypeVariable.ts             today GenericTypeParameter: identifier, bounds. No wildcard, no catches.
  WildcardType.ts             new: ?, ? extends X, ? super X. Only allowed as a type argument.
  JavaClass.ts                JavaClass + GenericVariantOfJavaClass (thin)
  JavaInterface.ts            JavaInterface + GenericVariantOfJavaInterface (thin)
  generics/
    Substitution.ts           the only place where types are substituted
    TypeFactory.ts            the only place where parameterized, array and wildcard types are created
    TypeRelations.ts          isSameType, isSubtype, contains, asSuper, isCastable, lub
    MemberTypes.ts            member types seen from a receiver; function type of a functional interface
    InferenceContext.ts       type inference for one call of a generic method
src/compiler/java/TypeResolver/
  TypeResolver.ts             orchestrator
  ResolverContext.ts  ImportResolver.ts  DeclarationCollector.ts  TypeNodeResolver.ts
  HeaderResolver.ts   MemberBuilder.ts   InheritanceChecker.ts    WellFormednessChecker.ts
  CycleFinder.ts      DIValidator.ts     (both unchanged)
```

Four principles:

1. **Types are immutable values.** Declarations (`JavaClass`, ...) are filled during resolution, which is
   fine. But parameterized, array and wildcard types never change after construction.
2. **Questions don't change state.** `isSubtype(a, b)` never records anything. Inference records its findings
   in an `InferenceContext`, which is created per call and discarded afterwards.
3. **Every rule about generics exists exactly once**, as a function in `types/generics/`.
4. **Type classes describe structure; algorithms live outside of them** (`TypeRelations`, `InferenceContext`,
   `InheritanceChecker`). Type classes don't report errors.

### 2.2 A `kind` tag instead of `instanceof` chains

```ts
export type TypeKind =
    "primitive"                 // int, ..., void and the primitive string
  | "null" | "static" | "this" | "package"
  | "class" | "interface" | "enum"
  | "parameterizedClass" | "parameterizedInterface"
  | "typeVariable" | "array";

export abstract class JavaType extends BaseType {
    static nextTypeId: number = 1;
    abstract readonly kind: TypeKind;
    readonly typeId: number = JavaType.nextTypeId++;    // used for cache keys (TypeFactory)
    ...
}
```

Why: algorithms can `switch (type.kind)` without importing the type classes. Import cycles are the reason the
virtual methods `isGenericTypeParameter()`/`isGenericVariant()` exist, and the reason for the comment in
`JavaMethod.ts:248` ("no instanceof here: ... import cycles"). Both can go away.

### 2.3 `TypeVariable` and `WildcardType`

```ts
/** Type parameter of a generic class, interface or method, e.g. T in class Box<T extends Shape> */
export class TypeVariable extends NonPrimitiveType {
    readonly kind = "typeVariable";

    /** T extends A & B. Empty means Object. Set by HeaderResolver (phase 2), never changed afterwards. */
    bounds: NonPrimitiveType[] = [];

    /** first bound or Object: used for raw types and for member lookup (t.getX() for T extends Shape) */
    erasure(): NonPrimitiveType {
        return this.bounds[0] ?? WellKnownTypes.object;
    }

    // getOwnMethods()/getFields(): those of the bounds, as today
}

/** ?, ? extends X, ? super X. Only allowed as a type argument, never the type of a variable or expression. */
export class WildcardType {
    readonly typeId: number = JavaType.nextTypeId++;

    constructor(readonly boundKind: "unbounded" | "extends" | "super", readonly bound?: NonPrimitiveType) { }

    /** List<?>.get() returns the bound of the type parameter: Object, or Shape for Box<T extends Shape> */
    upperBound(declared: TypeVariable): NonPrimitiveType {
        return this.boundKind == "extends" ? this.bound! : declared.erasure();
    }

    lowerBound(): NonPrimitiveType | undefined {
        return this.boundKind == "super" ? this.bound : undefined;
    }

    toString(): string {
        switch (this.boundKind) {
            case "unbounded": return "?";
            case "extends": return "? extends " + this.bound!.toString();
            case "super": return "? super " + this.bound!.toString();
        }
    }
}

export type TypeArgument = NonPrimitiveType | WildcardType;
```

`WildcardType` deliberately does **not** extend `JavaType`. So the TypeScript compiler itself makes sure that no
variable, parameter or expression gets a wildcard as its type. Code that reads type arguments has to handle the
wildcard case.

Note: Java allows only one bound per wildcard (`? extends A & B` is a syntax error). The AST currently stores a
list (`ASTWildcardTypeNode.extends: ASTTypeNode[]`). The resolver will report an error if there is more than one.

### 2.4 Parameterized types become thin

```ts
export class GenericVariantOfJavaClass extends IJavaClass {
    readonly kind = "parameterizedClass";

    private cachedSubstitution?: Substitution;
    private cachedExtends?: IJavaClass;
    private cachedImplements?: IJavaInterface[];
    private cachedFields?: JavaField[];
    private cachedMethods?: JavaMethod[];

    /** only TypeFactory.parameterize calls this constructor */
    constructor(readonly isGenericVariantOf: JavaClass, readonly typeArguments: readonly TypeArgument[]) {
        super(isGenericVariantOf.identifier, isGenericVariantOf.identifierRange,
            isGenericVariantOf.pathAndIdentifierAsDotSeparatedString, isGenericVariantOf.module);
    }

    get substitution(): Substitution {
        return this.cachedSubstitution ??= new Substitution(this.isGenericVariantOf.genericTypeParameters, this.typeArguments);
    }

    getExtends()      { return this.cachedExtends ??= <IJavaClass>this.substitution.applyRead(this.isGenericVariantOf.getExtends()); }
    getImplements()   { return this.cachedImplements ??= this.isGenericVariantOf.getImplements().map(i => <IJavaInterface>this.substitution.applyRead(i)); }
    getFields()       { return this.cachedFields ??= this.isGenericVariantOf.getFields().map(f => MemberTypes.instantiateField(f, this)); }
    getOwnMethods()   { return this.cachedMethods ??= this.isGenericVariantOf.getOwnMethods().map(m => MemberTypes.instantiateMethod(m, this)); }

    toString()        { return TypeNames.toString(this); }        // shared with GenericVariantOfJavaInterface
    // everything else (runtimeClass, isAbstract, getClassObject, ...) delegates to isGenericVariantOf, as today
}
```

The cast logic, `getAbsoluteName`, `getCopyWithConcreteType`, `findSuperTypeOfMeWhichIsGenericVariantOf`,
`findInterfaceImplementedByMeWhichIsGenericVariantOf` and `getFirstTypeParametersType` all disappear from this
class. `typeMap` (a `Map`) is replaced by `typeArguments` (an array in declaration order) plus the derived
`substitution`. Arrays are easier to use as cache keys and to print.

### 2.5 `Substitution`: the only place where types are substituted

```ts
export class Substitution {
    static readonly EMPTY = new Substitution([], []);

    private map: Map<TypeVariable, TypeArgument> = new Map();

    /** thisType: value of the pseudo type "This" (fluent library methods), i.e. the type of the receiver */
    constructor(variables: readonly TypeVariable[], args: readonly TypeArgument[], readonly thisType?: NonPrimitiveType) {
        variables.forEach((v, i) => { if (args[i]) this.map.set(v, args[i]); });
    }

    get(v: TypeVariable): TypeArgument | undefined { return this.map.get(v); }
    isEmpty(): boolean { return this.map.size == 0 && !this.thisType; }

    /** type at a "read" position: return type, field type, supertype */
    applyRead(type: JavaType): JavaType { return substitute(type, this, "read"); }

    /** type at a "write" position: parameter type */
    applyWrite(type: JavaType): JavaType { return substitute(type, this, "write"); }
}
```

The whole algorithm fits into two functions:

```ts
type Position = "read" | "write";

function substitute(type: JavaType, s: Substitution, position: Position): JavaType {
    if (s.isEmpty()) return type;
    switch (type.kind) {
        case "typeVariable": {
            let arg = s.get(<TypeVariable>type);
            if (arg === undefined) return type;
            if (!(arg instanceof WildcardType)) return arg;
            // A wildcard at the top level, e.g. return type E of get() in List<? extends Number>.
            // "Poor man's capture conversion" (see §2.7): read → upper bound, write → lower bound.
            if (position == "read") return arg.upperBound(<TypeVariable>type);
            return arg.lowerBound() ?? WellKnownTypes.nullType;    // only null may be added to a List<? extends X>
        }
        case "parameterizedClass":
        case "parameterizedInterface": {
            let p = <ParameterizedType>type;
            let args = p.typeArguments.map(a => substituteArgument(a, s));
            if (args.every((a, i) => a === p.typeArguments[i])) return type;
            return TypeFactory.parameterize(p.isGenericVariantOf, args);
        }
        case "array": {
            let a = <JavaArrayType>type;
            let element = substitute(a.elementType, s, position);
            return element === a.elementType ? type : TypeFactory.arrayOf(element, a.dimension);
        }
        case "this":
            return s.thisType ?? type;
        default:
            return type;        // primitive types, non-generic classes/interfaces, enums, ...
    }
}

/** Inside a type argument a wildcard may stay a wildcard: List<E> with E := ? extends Number gives List<? extends Number> */
function substituteArgument(arg: TypeArgument, s: Substitution): TypeArgument {
    if (arg instanceof WildcardType) {
        if (!arg.bound) return arg;
        let bound = substituteArgument(arg.bound, s);
        if (bound instanceof WildcardType) return TypeFactory.flattenWildcard(arg.boundKind, bound);  // ? extends (? extends X) → ? extends X
        return bound === arg.bound ? arg : TypeFactory.wildcard(arg.boundKind, bound);
    }
    if (arg.kind == "typeVariable") return s.get(<TypeVariable>arg) ?? arg;
    return <NonPrimitiveType>substitute(arg, s, "read");
}
```

This replaces the 16 `getCopyWithConcreteType` implementations. Fields, parameters and methods no longer copy
themselves; `MemberTypes` creates their instantiated versions (§2.8).

Unlike today, type variables are **never copied**. Today, `GenericTypeParameter.getCopyWithConcreteType` copies
a type parameter (with its bounds) when it isn't in the map. That happens for the type parameters of every
generic method of every generic variant.

### 2.6 `TypeFactory` and type identity

```ts
export class TypeFactory {

    static parameterize(decl: JavaClass | JavaInterface, args: readonly TypeArgument[]): IJavaClass | IJavaInterface {
        if (decl.genericTypeParameters.length == 0) return decl;
        let key = args.map(a => a.typeId).join(",");
        let type = decl.instantiations.get(key);
        if (!type) {
            type = decl instanceof JavaClass ? new GenericVariantOfJavaClass(decl, args) : new GenericVariantOfJavaInterface(decl, args);
            decl.instantiations.set(key, type);
        }
        return type;
    }

    /** Raw type, e.g. Box without type arguments. As today: every type parameter is replaced by its erasure
     *  (Box ≙ Box<Object>, Group ≙ Group<Shape>). */
    static raw(decl: JavaClass | JavaInterface): IJavaClass | IJavaInterface {
        return TypeFactory.parameterize(decl, decl.genericTypeParameters.map(tv => tv.erasure()));
    }

    static arrayOf(element: JavaType, dimension: number): JavaArrayType { /* cache on element type */ }
    static wildcard(kind: "unbounded" | "extends" | "super", bound?: NonPrimitiveType): WildcardType { /* cache */ }
}
```

**Identity.** Canonical objects make `===` the normal case, but correctness doesn't depend on it.
`TypeRelations.isSameType` is structural and uses `===` only as the fast path:

```ts
static isSameType(a: JavaType, b: JavaType): boolean {
    if (a === b) return true;
    if (a.kind != b.kind) return false;
    switch (a.kind) {
        case "parameterizedClass":
        case "parameterizedInterface":
            return a.isGenericVariantOf === b.isGenericVariantOf
                && a.typeArguments.every((arg, i) => TypeRelations.isSameTypeArgument(arg, b.typeArguments[i]));
        case "array":
            return a.dimension == b.dimension && TypeRelations.isSameType(a.elementType, b.elementType);
        default:
            return false;       // declarations, type variables, primitive types: identity
    }
}
```

Why structural? Because of incremental compilation. Library declarations survive all compilations, and so do the
types of clean modules, which still reference variants created in earlier runs. The caches on *library*
declarations (`List<MyClass>` with an outdated `MyClass`) are therefore cleared at the start of each
compilation. This saves memory, and with structural equality it is harmless.

All `toString()`/`identifier` comparisons from P-D become `isSameType` (or `isSubtype`) calls.

### 2.7 `TypeRelations`: all subtyping rules in one file

```ts
export class TypeRelations {

    /** JLS §4.10 for reference types. Primitive conversions stay in BinopCastCodeGenerator.canCastTo. */
    static isSubtype(s: JavaType, t: JavaType): boolean {
        if (TypeRelations.isSameType(s, t)) return true;
        if (s.kind == "null") return !t.isPrimitive;
        if (s.isPrimitive || t.isPrimitive) return false;
        if (t === WellKnownTypes.object) return true;

        switch (t.kind) {
            case "typeVariable":
                // only T <: T (handled above) or S <: T if a bound of S is T: <U extends T>
                return s.kind == "typeVariable" && (<TypeVariable>s).bounds.some(b => TypeRelations.isSubtype(b, t));
            case "array":
                return s.kind == "array" && TypeRelations.isArraySubtype(<JavaArrayType>s, <JavaArrayType>t);
        }

        if (s.kind == "typeVariable") return (<TypeVariable>s).bounds.some(b => TypeRelations.isSubtype(b, t));
        if (s.kind == "array") return false;            // only Object (handled above)

        // class, interface, enum, parameterized
        let sup = TypeRelations.asSuper(<NonPrimitiveType>s, TypeRelations.declarationOf(t));
        if (!sup) return false;
        if (!isParameterized(t) || !isParameterized(sup)) return true;   // raw types: accepted, as today
        return t.typeArguments.every((ta, i) => TypeRelations.contains(ta, sup.typeArguments[i]));
    }

    /** JLS §4.5.1: does type argument t contain type argument s? E.g. ? extends Number contains Integer. */
    static contains(t: TypeArgument, s: TypeArgument): boolean {
        if (!(t instanceof WildcardType)) return !(s instanceof WildcardType) && TypeRelations.isSameType(s, t);
        switch (t.boundKind) {
            case "unbounded": return true;
            case "extends":   return TypeRelations.isSubtype(TypeRelations.upperOf(s), t.bound!);
            case "super": {
                let lower = s instanceof WildcardType ? s.lowerBound() : s;
                return lower != undefined && TypeRelations.isSubtype(t.bound!, lower);
            }
        }
    }

    /** The supertype of s with declaration decl, expressed in the type arguments of s,
     *  e.g. asSuper(ArrayList<Integer>, List) = List<Integer>, asSuper(IntList, List) = List<Integer> */
    static asSuper(s: NonPrimitiveType, decl: NonPrimitiveType): NonPrimitiveType | undefined {
        if (TypeRelations.declarationOf(s) === decl) return s;
        for (let st of TypeRelations.directSupertypes(s)) {
            let found = TypeRelations.asSuper(st, decl);
            if (found) return found;
        }
        return undefined;
    }

    /** extends + implements (already substituted for parameterized types); bounds for type variables */
    static directSupertypes(s: NonPrimitiveType): NonPrimitiveType[] { ... }

    /** JLS §5.5, simplified: up- or downcast possible? */
    static isCastable(s: JavaType, t: JavaType): boolean { ... }

    /** least upper bound, simplified: most specific common superclass, else first common interface, else Object */
    static lub(types: NonPrimitiveType[]): NonPrimitiveType { ... }
}
```

This fixes P1–P4 almost by itself: no early `return true`, no fall-through, no identifier comparison.

The existing methods stay for the time being as one-line delegations, so their call sites don't all have to
change at once:

```ts
// NonPrimitiveType
canImplicitlyCastTo(other: JavaType): boolean { return TypeRelations.isSubtype(this, other); }
canExplicitlyCastTo(other: JavaType): boolean { return TypeRelations.isCastable(this, other); }
```

The 8 overrides are deleted, together with `acceptsValueOfType`, `containsTypeArgument` and
`canBeReplacedByConcreteType`.

`fastExtendsImplements` stays, because the **runtime** uses it (`Thread.ts:620, 659`: checkCast, instanceof).
Compile-time callers either move to `isSubtype` or at least pass `pathAndIdentifierAsDotSeparatedString`
instead of `identifier`.

### 2.8 `MemberTypes`: members seen from a receiver, wildcards, lambdas

**"Poor man's capture conversion."** Java's capture conversion invents fresh type variables for wildcards. For a
school IDE, a much simpler rule is enough and is easy to explain:

| Receiver | Read: return type `E get()`, field type | Write: parameter type `add(E e)` |
|---|---|---|
| `List<Integer>` | `Integer` | `Integer` |
| `List<? extends Number>` | `Number` | null type, so only `null` may be passed (as in Java) |
| `List<? super Integer>` | bound of `E` (`Object`) | `Integer` |
| `List<?>` | bound of `E` | null type |
| nested occurrence: `List<E> subList()` on `List<? extends Number>` | `List<? extends Number>` (wildcard kept) | |

`Substitution.applyRead/applyWrite` (§2.5) implements this table. `MemberTypes.instantiateMethod(m, receiver)`
uses `applyWrite` for parameters and `applyRead` for the return type. As a result, **no expression ever has a
wildcard type**, and the special cases listed in P-B disappear.

```ts
export class MemberTypes {

    static instantiateMethod(m: JavaMethod, receiver: ParameterizedType): JavaMethod {
        let s = receiver.substitution;
        let copy = m.createInstantiatedCopy(receiver);             // copy.declaration = m.declaration (see step 6)
        copy.parameters = m.parameters.map(p => p.withType(s.applyWrite(p.type)));
        copy.returnParameterType = m.returnParameterType && s.applyRead(m.returnParameterType);
        return copy;
    }

    /**
     * JLS §9.9: function type of a functional interface. For a wildcard-parameterized interface, the
     * non-wildcard parameterization is used: Function<? super String, ? extends R> → Function<String, R>.
     */
    static functionType(fi: IJavaInterface): { method: JavaMethod, parameterTypes: JavaType[], returnType: JavaType } | undefined { ... }

    /** counts the abstract methods of the interface and of all its super-interfaces (default, static and
     *  Object methods don't count). Fixes P15. */
    static isFunctionalInterface(type: JavaType): boolean { ... }

    /** element type of an Iterable for the enhanced for loop: asSuper(type, Iterable).typeArguments[0], read rule */
    static elementTypeOfIterable(type: NonPrimitiveType): JavaType | undefined { ... }
}
```

`functionType` replaces `getParameterTypesOfLambdaFunction` and `compileLambdaFunction` lines 301–306.
`elementTypeOfIterable` replaces the two element type computations in the enhanced for loop
(`getFirstTypeParametersType`, `findImplementedInterface("Iterable")` + `typeMap.get(...)`, `replaceWildcardByUpperBound`).

### 2.9 `InferenceContext`: inference without side effects

One instance per call of a generic method (and, during overload resolution, per candidate). It is discarded
afterwards. Type objects are never modified.

```ts
/**
 * Infers the type arguments of one call of a generic method, e.g. T and R in
 *    <T, R> List<R> map(List<T> list, Function<? super T, ? extends R> f)
 */
export class InferenceContext {

    private variables: Map<TypeVariable, InferenceVariable> = new Map();
    errors: ErrormessageWithId[] = [];

    /**
     * receiver: substitution of the receiver's type arguments (Stream<String>: T := String)
     * isAssignable: the code generator's canCastTo(s, t, "implicit"), i.e. including boxing and widening
     */
    constructor(readonly method: GenericMethod, private receiver: Substitution,
        private isAssignable: (s: JavaType, t: JavaType) => boolean) {
        for (let tv of method.genericTypeParameters) this.variables.set(tv, new InferenceVariable(tv));
    }

    /** argument of type argType is passed to a parameter of declared type paramType */
    addArgument(argType: JavaType, paramType: JavaType): boolean {
        return this.reduceCompatible(argType, this.receiver.applyWrite(paramType));
    }

    /** JLS §18.2.2, simplified: s → t in a loose invocation context */
    private reduceCompatible(s: JavaType, t: JavaType): boolean {
        if (!this.mentionsVariables(t)) return this.isAssignable(s, t);
        if (s.isPrimitive) s = WellKnownTypes.box(s);          // 5 → Integer, "x" → String
        return this.reduceSubtype(<NonPrimitiveType>s, t);
    }

    /** JLS §18.2.3, simplified: s <: t */
    private reduceSubtype(s: NonPrimitiveType, t: JavaType): boolean {
        let v = this.variableOf(t);
        if (v) { v.lowerBounds.push(s); return true; }        // String <: T

        switch (t.kind) {
            case "parameterizedClass":
            case "parameterizedInterface": {
                let pt = <ParameterizedType>t;
                let sup = TypeRelations.asSuper(s, pt.isGenericVariantOf);   // ArrayList<String> → List<String>
                if (!sup) return false;
                if (!isParameterized(sup)) return true;                     // raw type: accepted, as today
                return pt.typeArguments.every((ta, i) => this.reduceContains(sup.typeArguments[i], ta));
            }
            case "array":
                return s.kind == "array" && this.reduceSubtype(elementOf(s), elementOf(t));
            default:
                return TypeRelations.isSubtype(s, t);
        }
    }

    /** s is contained in t, e.g. Comparator<String> passed for Comparator<? super T> gives String :> T */
    private reduceContains(s: TypeArgument, t: TypeArgument): boolean {
        if (t instanceof WildcardType) {
            switch (t.boundKind) {
                case "unbounded": return true;
                case "extends":   return this.reduceSubtype(TypeRelations.upperOf(s), t.bound!);
                case "super":     return this.reduceSupertype(TypeRelations.lowerOf(s), t.bound!);
            }
        }
        return !(s instanceof WildcardType) && this.reduceEqual(s, t);
    }

    // reduceEqual: List<String> for List<T> → T = String (equal bound)
    // reduceSupertype: String :> T → upper bound String for T

    /**
     * Resolves the variables (JLS §18.4, simplified):
     *   equal bound          → that type             (List<String> for List<T>)
     *   else lower bounds    → their lub             (String and Integer → Object, fixes P6b)
     *   else                 → declared bound        (T extends Shape → Shape, otherwise Object)
     * Then each result is checked against its declared bound, substituted (T extends Comparable<T>). Fixes P5.
     * only: resolve just these variables (needed before compiling lambda arguments, see below)
     */
    resolve(only?: TypeVariable[]): Substitution { ... }
}

class InferenceVariable {
    equalBounds: NonPrimitiveType[] = [];
    lowerBounds: NonPrimitiveType[] = [];
    upperBounds: NonPrimitiveType[] = [];
    constructor(readonly typeVariable: TypeVariable) { }
}
```

**Lambdas** are handled explicitly in two phases instead of through shared `catches` arrays:

```ts
// TermCodeGenerator.compileMethodCall, after searchMethod has chosen `method` (with its InferenceContext `inference`)

// 1. Lambda arguments: their parameter types may depend on variables inferred from the other arguments,
//    e.g. T in map(list, x -> x.length())
for (let i of lambdaArgumentIndices) {
    let parameterType = method.parameters[i].type;
    let targetType = inference ? inference.resolve(inference.inputVariablesOf(parameterType)).applyWrite(parameterType) : parameterType;
    let lambda = this.compileLambdaFunction(node.parameterValues[i], targetType, inference);
    if (!lambda) return undefined;
    // types of the values returned by the lambda's return statements, e.g. Integer for x -> x.length()
    inference?.addLambdaReturnTypes(lambda.lambdaReturnTypes!, parameterType);
    parameterValueSnippets[i] = lambda;
}

// 2. resolve all variables, instantiate parameter and return types
if (inference) {
    let substitution = inference.resolve();
    inference.errors.forEach(e => this.pushError(e, "error", node.range));
    method = MemberTypes.instantiateGenericMethod(method, substitution);
}
```

Inside the lambda, the return statement no longer checks `returnParameterType instanceof GenericTypeParameter &&
catches` (StatementCodeGenerator.ts:218). When `compileLambdaFunction` gets an `inference`, it marks the lambda
method with `collectReturnTypes = true`. Its return statements then box their value and add its type to
`methodContext.lambdaReturnTypes`.

This replaces:

| Today | New |
|---|---|
| `GenericMethod.initCatches`, `checkCatches`, `getNonGenericCopyWithConcreteTypes`, `getNonGenericCopyOfReturnParameterType` | `InferenceContext` |
| `GenericTypeParameter.catches`, `initCatches`, `checkCatches`, the `catches` branch of `acceptsValueOfType` | `InferenceVariable` |
| `catches.push` in `GenericVariantOfJavaClass` and `GenericVariantOfJavaInterface` | `reduceContains` |
| `StatementCodeGenerator.ts:218` | `collectReturnTypes` |
| `TermCodeGenerator.ts:1826–1835` (primitive string → String) | `WellKnownTypes.box` in `reduceCompatible` |

Possible extensions later, each only a few lines: the target type as an extra constraint
(`List<String> l = emptyList()`, the same idea as `compileTermWithTargetType` for the diamond operator), and
explicit type arguments (`Util.<String>id(x)`, which the parser doesn't support yet).

### 2.10 TypeResolver in phases

```
phase  class                    result: after this phase ...
  0    ImportResolver           ... every module knows its imported types
  1    DeclarationCollector     ... every class/interface/enum exists (empty) with its TypeVariables
                                    (also those of methods); inner types know their outer types
  2    HeaderResolver           ... every TypeVariable has its bounds, every class/interface its supertypes
       CycleFinder              ... cyclic inheritance aborts compilation (as today)
  3    TypeNodeResolver         ... every remaining type node (fields, signatures, method bodies) is resolved;
                                    raw types get their final type arguments immediately
  4    MemberBuilder            ... methods, fields and runtime classes exist
  5    InheritanceChecker       ... default methods are added, abstract/interface methods checked, overrides
                                    linked, runtime names fixed (code moved out of JavaClass)
  6    WellFormednessChecker    ... type arguments are checked against bounds (read-only)
  7    DIValidator              (unchanged)
```

```ts
export class TypeResolver {

    constructor(private moduleManager: JavaModuleManager, private libraryModuleManager: JavaLibraryModuleManager) { }

    resolve(): boolean {
        let ctx = new ResolverContext(this.moduleManager, this.libraryModuleManager);     // typestores, pushError, well-known types
        let types = new TypeNodeResolver(ctx);

        new ImportResolver(ctx).run();
        let declarations = new DeclarationCollector(ctx).run();          // phase 1
        new HeaderResolver(ctx, types).run(declarations);                // phase 2
        if (CycleFinder.findCycle(this.moduleManager)) return false;
        this.moduleManager.typestore.initFastExtendsImplementsLookup();

        types.resolveAll(ctx.collectedTypeNodes());                      // phase 3
        new MemberBuilder(ctx).run(declarations);                        // phase 4
        new InheritanceChecker(ctx).run(declarations);                   // phase 5
        new WellFormednessChecker(ctx).run(ctx.collectedTypeNodes());    // phase 6
        DependencyInjectionValidator.validate(declarations.classes, declarations.interfaces, declarations.enums, ctx.pushError);
        return true;
    }
}
```

`TypeNodeResolver` is a service with one public method, `resolve(node, module)`. It contains today's
`resolveTypeNode`, `findPrimaryTypeByIdentifier` and `findTypeInEnclosingScopes` (unchanged). Raw types are no
longer created by changing the AST:

```ts
case TokenType.baseType: {
    let type = this.lookupIdentifier(<ASTBaseTypeNode>node, module);
    if (type && !isBaseOfInstantiation && isGenericDeclaration(type)) {
        type = TypeFactory.raw(type);     // Box → Box<Object>; no more "node.kind = genericTypeInstantiation"
    }
    return node.resolvedType = type;
}
```

One case needs care: a raw type inside a bound (`<T extends Box>`) needs the erasure of `Box`'s type
parameters while phase 2 is still running. `HeaderResolver` handles this on demand: before `TypeFactory.raw(X)`
it first resolves the bounds of `X`'s type parameters (with an "in progress" guard against cycles).

The REPL then only calls `new TypeNodeResolver(ctx).resolveAll(replModule.ast.collectedTypeNodes)`.

---

## 3. Migration steps

Each step lists its goal, the changes, the files, the tests, risk/size, and when it is done. My suggested way
of working: I implement one step, run all tests (`npx vitest run`, see CLAUDE.md), you review the diff, commit,
and then we do the next step.

### Step 0: safety net

**Goal:** catch regressions in later steps.

1. Add the probes that pass today (P6–P14, appendix A) to [GenericsTest.java](../../../src/test/java/GenericsTest.java).
2. Prepare the failing probes (P1–P5, P6b, P15). Each one is added in the step that fixes it (P15 in step 3,
   P5 and P6b in step 4, P1–P4 in step 5).
3. Add tests for things the plan touches but that aren't covered well yet:
   - generic method of a generic class whose bound mentions the class type parameter (`<U extends T>`)
   - `Collections.sort(list, (a, b) -> ...)`, `Arrays.asList(1, 2, 3)`, `Optional.of(x).map(...).map(...)`,
     `stream().map(...).filter(...).forEach(...)` chains
   - user generic interface with a default method, implemented by a generic class and by a lambda
   - inner (non-static) class of a generic class that uses the outer `T`
   - `class A<T> extends B<List<T>>`: inherited method with substituted parameter type
   - enhanced for loop over `List<? extends Shape>` and over a user class implementing `Iterable<String>`
   - library methods returning `This` (fluent API), called on a subclass
4. Baseline: total test time (about 15 s) plus a micro benchmark (compile one large program 50 times in a
   temporary `Tmp*.test.ts`). With it we can check that caching and inference don't slow anything down.

Risk: none. Size: S.

### Step 1: TypeResolver in phases (item c.)

**Goal:** the structure from §2.10. Mostly moving code, with three intentional behavior changes: the phase order,
no AST mutation, and no later change of cached types.

1. Create `ResolverContext` (typestores, `pushError`, `objectType`, list of dirty modules).
2. Move code into the new classes:
   - `registerImportedTypes` → `ImportResolver`
   - `gatherTypeDefinitionNodes*`, `generateNewTypes…`, `generateGenericParameters`, `generateMethodGenerics` → `DeclarationCollector`
   - `resolveTypeNode`, `findPrimaryTypeByIdentifier`, `findTypeInEnclosingScopes` → `TypeNodeResolver`
   - `resolveGenericParameters`, `resolveClassExtendsImplements`, `resolveInterfaceExtends` → `HeaderResolver`
   - `buildAllMethods` (first half), `buildMethods`, `buildRuntimeClassesAndTheirFields` → `MemberBuilder`
   - `buildAllMethods` (second half), `sortBaseClassesFirst`, and from `JavaClass`:
     `checkIfInterfacesAreImplementedAndSupplementDefaultMethods`, `takeSignaturesFromOverriddenMethods`,
     `checkIfAbstractParentsAreImplemented`, `getAbstractMethodsNotYetImplemented`, `getInterfacesToCheck` → `InheritanceChecker`
     (it creates the errors and quickfixes; `JavaClass` loses about 250 lines)
   - `checkGenericTypeInstantiation*` → `WellFormednessChecker` (**read-only**: it no longer fills in missing type arguments)
3. Phase order as in §2.10: bounds and supertypes **before** the other type nodes.
4. Raw types with `TypeFactory.raw` (in this step still a small function that creates a variant with the erasures)
   instead of changing the node's `kind`.
5. Anonymous class `new I() {...}` with interface `I`: `HeaderResolver` adds `I` to the implemented interfaces
   of the class directly, without moving the AST node from `extends` to `implements`.
6. `JavaReplCompiler` uses only `TypeNodeResolver`.
7. `JavaLibraryModuleManager.compileClassesToTypes` calls `checkIfInterfacesAreImplementedAndSupplementDefaultMethods`
   on library classes (JavaLibraryModuleManager.ts:88). It calls `InheritanceChecker` instead, in "library mode"
   (only the directly implemented interfaces, as today).

Tests: all of them. In particular ClassBasicsTest (44 blocks), InnerClassAndLambdaTest, NamedInnerClassesTest,
GenericsTest, DependencyInjectionTest, plus a REPL check (console window) by hand or with Playwright.

Risk: low to medium. The anonymous class and default method logic is subtle, but it is only moved. Size: M.
**Done** when `TypeResolver.ts` only orchestrates and no phase changes the AST except for `resolvedType`, `method`
and `resolvedField`.

### Step 2: `kind`, `Substitution`, `TypeFactory`, `isSameType`

**Goal:** one way to create and to substitute types; equality without strings.

1. Add `kind` and `typeId` to all type classes (§2.2).
2. New `types/generics/Substitution.ts` and `TypeFactory.ts` (§2.5, §2.6). In this step a wildcard is still a
   `GenericTypeParameter` with `isWildcard` (it becomes `WildcardType` in step 3), so `substituteArgument` checks
   `isWildcard`.
3. `GenericVariantOf*`: `typeMap` → `typeArguments` + `substitution`. Only `TypeFactory` calls their constructors.
   Remove the 16 `getCopyWithConcreteType` implementations. Their callers use `substitution.applyRead/applyWrite`,
   and members are instantiated by `MemberTypes.instantiateField/instantiateMethod`, which in this step simply
   contain the old copy code of `JavaField`, `JavaParameter` and `JavaMethod`.
4. `TypeRelations.isSameType` and `isSameTypeArgument`. Replace the string comparisons from P-D.
5. Remove the `absoluteNameToResolvedTypeMap` cache and the `getAbsoluteName()` methods (the TypeFactory caches
   replace them).
6. `JavaLibraryModuleManager`: clear the instantiation caches of library declarations at the start of each
   compilation.
7. `JavaArrayType`: immutable. Delete `increaseArrayDimension` (unused). `LibraryDeclarationParser` uses
   `TypeFactory.arrayOf` instead of `dimension++`.

Caution: `catches` still exists in this step. Because type variables are no longer copied, the method type
parameters of instantiated copies are the same objects as in the declaration, so `catches` keeps working (the
aliasing via `copy.catches = this.catches` is no longer needed). One thing changes: the bounds of method type
parameters that mention class type parameters (`<U extends T>`) are no longer substituted. That only matters for
bound checks, and there aren't any yet. Step 4 adds them properly.

Tests: all. Risk: medium (touches every type class). Size: M–L.

### Step 3: `WildcardType` and `MemberTypes`

**Goal:** no expression ever has a wildcard type.

1. New class `WildcardType` (§2.3). `TypeNodeResolver` and `LibraryDeclarationParser` create wildcards only through
   `TypeFactory.wildcard`. `GenericTypeParameter` loses `isWildcard` and `lowerBound`, and `upperBounds` becomes `bounds`.
2. `Substitution` with read/write positions (§2.5, table in §2.8).
3. `MemberTypes.functionType`, `isFunctionalInterface` and `elementTypeOfIterable` (§2.8).
4. Remove the wildcard special cases from the code generator (list in P-B). `inferTypeArgumentsOfDiamond` uses
   `asSuper` and handles wildcard target arguments in one place.
5. Add P15 to the tests.

Tests: the wildcard blocks of GenericsTest, LambdaTest, LoopTest, PriorityQueueTest, SortTest, P14, P15.
Risk: medium. Size: M.

### Step 4: `InferenceContext`

**Goal:** inference without side effects, with bound checks. The core of the rewrite.

1. `types/generics/InferenceContext.ts` (§2.9), with a first version of `TypeRelations.asSuper` and `lub`.
   For types without inference variables, `reduceCompatible` still uses the old cast checks in this step
   (they are replaced in step 5).
2. `TermCodeGenerator.searchMethod`: one `InferenceContext` per generic candidate. It returns
   `{ best, inference, possible }`. The cast scoring stays as it is.
3. `compileMethodCall`: the two phases for lambdas (§2.9). `compileLambdaFunction` and `compileMethodReference`
   get an optional `inference` parameter. Return statements of such lambdas collect their types
   (`collectReturnTypes`).
4. Remove everything listed in the replacement table in §2.9.
5. New error messages in `JavaCompilerMessages` (de/en), e.g. `typeArgumentDoesNotFitBound`
   ("Der Typ String passt nicht zur Schranke T extends Number." / "Type String does not fit the bound T extends Number.").
   Possibly reuse `parameterContradictoryBound`.
6. Add P5 and P6b to the tests.

Tests: all; especially GenericsTest, LambdaTest (24 blocks), SortTest, OptionalClassTest, PriorityQueueTest,
ArrayListLinkedListTest, NiedersachsenTest/NRWTest (library generics such as `getCollidingShapes`), the new step 0
tests and the benchmark.
Risk: **high** (overload resolution and lambdas are central). Size: L.

### Step 5: `TypeRelations`

**Goal:** all subtyping rules in one file (§2.7).

1. Complete `TypeRelations` (`isSubtype`, `contains`, `directSupertypes`, `isCastable`, `lub`).
2. `NonPrimitiveType.canImplicitlyCastTo/canExplicitlyCastTo` become delegations; delete the 8 overrides and
   the helper methods listed in §2.7.
3. `BinopCastCodeGenerator.canCastTo` delegates for reference types and arrays. Primitive conversions,
   boxing and unboxing stay there.
4. Compile-time callers of `fastExtendsImplements(x.identifier)` → `isSubtype`.
5. Add P1–P4 to the tests.

Tests: all; especially ClassCastTest, InstanceofTest, BoxedTypesTest. Risk: medium. Rules that used to be too
lenient (P1–P4) now produce errors, and existing student programs can contain such code. See decision §5.6.
Size: M.

### Step 6: members of parameterized types and method runtime names

**Goal:** a method's runtime name belongs to its declaration. Copies never compute names of their own.

1. `JavaMethod` gets `readonly declaration: JavaMethod` (`this` for declarations; for copies the declaration of
   the original). It replaces the `isCopyOf` chain.
2. `getInternalNameWithGenericParameterIdentifiers` → `getRuntimeName(callingConvention)`. For copies it is
   `declaration.getRuntimeName(...)`. It is computed from the declaration's types (as today: `T` → `"T"`,
   `List<String>` → `"List"`), so the library naming scheme stays unchanged.
3. Only `InheritanceChecker` may redirect a declaration's runtime name to the method it implements or overrides
   (today's `takeInternalJavaNameWithGenericParamterIdentifiersFrom`) and add bridge names. Remove
   `internalNameCacheWithGenericParameterIdentifiers = this.internalNameCache` (JavaMethod.ts:127, 521).
4. `getCopy()` (lambdas, default methods) keeps `declaration` and therefore the runtime name. That replaces the
   separate `takeInternalJavaNameWithGenericParamterIdentifiersFrom` calls in `InnerClassCodeGenerator`.

Tests: all; especially ClassBasicsTest, ThisAndSuperTest, InnerClassAndLambdaTest, GenericsTest (covariant return
types), and library interfaces implemented by user classes (Comparable, Iterable, Runnable, Comparator, ...).
Risk: **high**: a wrong name only shows up at runtime ("method is not a function"). Size: M.
This step is optional; steps 7 and 8 don't depend on it.

### Step 7: library declarations

**Goal:** `LibraryDeclarationParser` builds types like the TypeResolver does.

1. `parseType` creates parameterized types with `TypeFactory.parameterize`, wildcards with `TypeFactory.wildcard`
   and arrays with `TypeFactory.arrayOf`. No mutation.
2. Type parameter bounds go into `bounds`. Remove the `implements` → `lowerBound` branch (no library declaration
   uses it, I checked).
3. Optional (decision §5.5): parse library signatures with the Java parser (`TermParser.parseType`) and resolve
   them with `TypeNodeResolver` and a library scope. Then there is only one grammar.

Tests: all (every test uses library types). Risk: low to medium. Size: S (M with the option).

### Step 8: cleanup and consumers

1. Renames (mechanical, IDE refactoring): `GenericTypeParameter` → `TypeVariable`,
   `GenericVariantOfJavaClass` → `ParameterizedClassType`, `GenericVariantOfJavaInterface` → `ParameterizedInterfaceType`,
   `isGenericVariantOf` → `genericDeclaration` (see §5.4).
2. Remove what became obsolete: `isGenericVariant()`, `isGenericTypeParameter()`, `getMinimumConcreteGenericType`
   (→ `TypeFactory.raw`), `getFirstTypeParametersType`, the `GenericMethod` subclass if `genericTypeParameters`
   becomes a field of `JavaMethod` (empty = not generic).
3. Adapt consumers outside the compiler core: `ClassDiagramHelper` (6 usages), `JavaSyntaxAPIPrinter` (4),
   `DebuggerSymbolEntry` (2), `JsonTool` (1), `JavaCompletionItemProvider` (2), hover/signature help
   (they use `toString()`/`getDeclaration()`, which stay).
4. Fix the precedence slip `klassType.genericTypeParameters?.length || 0 > 0` (TermCodeGenerator.ts:553).
5. Document the type system: a section in CLAUDE.md ("Types and generics": Substitution, TypeFactory,
   TypeRelations, InferenceContext, poor man's capture), similar to the Expr/Code section.

Risk: low. Size: S–M.

### Overview: risk and size

| Step | Size | Risk | Fixes | Can be skipped? |
|---|---|---|---|---|
| 0 Tests | S | – | – | no |
| 1 TypeResolver phases | M | low–medium | ordering, AST mutation | yes, independent of the rest |
| 2 Substitution/TypeFactory | M–L | medium | P-D | no (basis for 3–5) |
| 3 WildcardType/MemberTypes | M | medium | P15 | no (basis for 4) |
| 4 InferenceContext | L | high | P5, P6b | – |
| 5 TypeRelations | M | medium | P1–P4 | – |
| 6 Runtime names | M | high | P-F | yes |
| 7 Library parser | S–M | low–medium | P-G | yes |
| 8 Cleanup | S–M | low | – | partly |

Rough size of the code: generic code moves out of the type classes into about 900 lines in `types/generics/`. At
the same time `GenericTypeParameter` (325 lines), `GenericVariantOfJavaClass` (~300 lines),
`GenericVariantOfJavaInterface` (~220 lines), `GenericMethod` (~130 lines) and the copy methods shrink to a
fraction of that. I expect the generic code to shrink by roughly a third in total. The more important gain is
that each rule exists exactly once.

---

## 4. Effects on parser/AST (a.) and code generator (d.)

**a. Parser/AST: small changes**
- The resolver no longer changes the AST (raw types, anonymous classes). `resolvedType` stays a cache field on the node.
- `ASTWildcardTypeNode.extends: ASTTypeNode[]` → one optional bound, or the resolver reports an error for more than one.
- Possible later, made easy by the new design: explicit type arguments for method calls (`Util.<String>id(x)`)
  and `enum E implements I` (the enum AST node has no `implements` yet).

**d. Code generator: fewer special cases**
- `searchMethod`/`compileMethodCall`: `InferenceContext` instead of `catches`, and the two lambda phases.
- `compileLambdaFunction`/`compileMethodReference`: `MemberTypes.functionType`, `isFunctionalInterface`.
- Return statements: `collectReturnTypes` instead of the `catches` branch.
- Enhanced for loop: `MemberTypes.elementTypeOfIterable` instead of two element type computations.
- `canCastTo`/`compileCast`: `TypeRelations` for reference types; the wildcard special case goes away.
- `typesAreIdentical`, `toString()` comparisons → `isSameType`.
- The JavaScript code generation itself (Expr/Code/snippets) doesn't change.

---

## 5. Decisions for you

Recommendation first. I need answers to 5.1–5.3 and 5.6 before step 2; 5.4 and 5.5 can wait until step 7/8.

1. **Raw types.** Keep today's lenient behavior ("raw = type parameters replaced by their bounds": `List` ≙
   `List<Object>`, `Group` ≙ `Group<Shape>`)? Or Java-like raw types with "unchecked" warnings?
   *Recommendation: keep it.* Students hardly ever use raw types on purpose, and Java's raw types are hard to
   explain.
2. **Wildcards.** "Poor man's capture conversion" (table in §2.8) or real capture conversion with fresh type
   variables? *Recommendation: poor man's.* It is a few lines, its behavior is easy to explain, and the difference
   only shows in exotic code.
3. **Inference with different argument types** (`pick("a", 1)`): use the simplified lub (common superclass,
   else common interface, else Object), or report an error? Today the first argument wins silently (P6b).
   *Recommendation: lub.* That's what Java does, and an error would reject valid programs.
4. **Renames in step 8** (`TypeVariable`, `ParameterizedClassType`, ...)? *Recommendation: yes*, as a commit of
   its own at the end. The names then match the Java terms used in textbooks and in the JLS.
5. **Library signatures** parsed with the Java parser (step 7 option)? *Recommendation: not now.* The small
   parser works once it builds its types through `TypeFactory`.
6. **Stricter checks** (P1–P5) produce new compilation errors in programs that compiled before. Should the new
   errors (at least P1–P4) first be warnings for one release?
   *Recommendation: errors right away.* Such programs would fail with a `ClassCastException` at runtime anyway,
   and the errors are clearer.

---

## Appendix A: probe tests

All probes were run on 2026-12-04 with the current state of `main`. Format as in `src/test/java/*.java`.

```java
/**::
 * P1 ArrayList<Integer> must not be assignable to List<String>
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */

ArrayList<Integer> a = new ArrayList<>();
List<String> l = a;

/**::
 * P2 SubBox<Integer> must not be assignable to Box<String>
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */

SubBox<Integer> s = new SubBox<>();
Box<String> b = s;
class Box<T> {}
class SubBox<T> extends Box<T> {}

/**::
 * P3 HashMap<Integer, Integer> must not be assignable to Map<? extends Number, String>
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 7}] }
 */

HashMap<Integer, Integer> h = new HashMap<>();
Map<? extends Number, String> m = h;

/**::
 * P4 two different static nested classes with same identifier are not compatible
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}] }
 */

A.X x = new B.X();
class A { static class X {} }
class B { static class X {} }

/**::
 * P5 bound violation when calling generic method
 * (error id to be defined in step 4)
 */

Util.f("x");
class Util { static <T extends Number> void f(T t) { println(t); } }

/**::
 * P6b T inferred from two different argument types, second one returned
 * { "expectedOutput": "true\n" }
 */

Object o = Util.second("a", 1);
println(o instanceof Integer);
class Util { static <T> T second(T a, T b) { return b; } }

/**::
 * P15 interface inheriting its single abstract method is a functional interface
 * { "expectedOutput": "x\n" }
 */

StringSupplier ss = () -> "x";
println(ss.get());
interface Getter<T> { T get(); }
interface StringSupplier extends Getter<String> {}
```

Probes that pass today (for step 0):

```java
/**::
 * P6 T inferred from two different argument types (Java: lub = Object & ...)
 * { "expectedOutput": "a\n" }
 */

Object o = Util.pick("a", 1);
println(o);
class Util { static <T> T pick(T a, T b) { return a; } }

/**::
 * P7 F-bounded generic method
 * { "expectedOutput": "b\n" }
 */

List<String> list = new ArrayList<>(); list.add("b"); list.add("a");
String m = Util.max(list);
println(m);
class Util { static <T extends Comparable<T>> T max(List<T> list) { T best = list.get(0); for (T t : list) if (t.compareTo(best) > 0) best = t; return best; } }

/**::
 * P8 nested generic types
 * { "expectedOutput": "3\n" }
 */

Map<String, List<Integer>> m = new HashMap<>();
m.put("a", new ArrayList<>());
m.get("a").add(3);
int x = m.get("a").get(0);
println(x);

/**::
 * P9 class extending generic class with concrete argument
 * { "expectedOutput": "6\n" }
 */

IntList il = new IntList();
il.add(5);
int v = il.get(0);
List<Integer> li = il;
println(v + li.size());
class IntList extends ArrayList<Integer> {}

/**::
 * P10 wrong return type of inferred generic method
 * { "expectedCompilationErrors": [{"id": "cantAssignValueToLocalVariable", "line": 6}] }
 */

String s = Util.id(5);
class Util { static <T> T id(T t) { return t; } }

/**::
 * P11 generic method of generic class: method type param + class type param
 * { "expectedOutput": "4\n" }
 */

Pair<String> p = new Pair<>("xyz");
Integer n = p.combine(1, (s, i) -> s.length() + i);
println(n);
interface Combiner<X, Y> { Y combine(X x, Y y); }
class Pair<A> { A a; Pair(A a){this.a=a;} <B> B combine(B b, Combiner<A, B> f) { return f.combine(a, b); } }

/**::
 * P12 raw types
 * { "expectedOutput": "1\n" }
 */

List raw = new ArrayList<String>();
raw.add(5);
println(raw.size());

/**::
 * P13 generic method: same generic method used twice in one statement
 * { "expectedOutput": "ab\n" }
 */

String r = Util.id("a") + Util.id("b");
println(r);
class Util { static <T> T id(T t) { return t; } }

/**::
 * P14 wildcard ? extends: reading gives upper bound
 * { "expectedOutput": "3.5\n" }
 */

List<Double> ld = new ArrayList<>(); ld.add(3.5);
List<? extends Number> ln = ld;
Number nn = ln.get(0);
println(nn);
```

# Refactoring BinopCastCodeGenerator / TermCodeGenerator / TermParser

Findings of a review (2026-12-08). Nothing has been changed yet. Every bug listed under "verified" was reproduced
with a temporary test block (`src/test/java/Tmp*.java`, deleted afterwards). Each of them should become a regression
test in the matching test file in `src/test/java/` when it gets fixed.

## 1. Short answers

* **Where is the operator tree built?** In the parser, not in the code generator:
  `TermParser.parseTermBinary` (src/compiler/java/parser/TermParser.ts:93-186) reads operand, operator, operand, ...
  and hangs each new operator into the right ridge of the tree built so far. `BinopCastCodeGenerator.compileBinaryOperation`
  only gets one finished `ASTBinaryNode` with two compiled operands (via `TermCodeGenerator.compileBinaryOperator`,
  which recursively compiles the tree).
* **Is the ridge approach faster than classical recursive descent?** Slightly faster than a careful implementation,
  much faster than a naive one, but in all cases the difference is irrelevant compared to the whole compilation
  (numbers in section 2). There is a third variant, **precedence climbing** (also called Pratt parsing). It is as fast
  as the ridge approach, about 25 lines long, and correct by construction for right-associative operators
  (assignment, `?:`). **Recommendation: replace the ridge algorithm with precedence climbing.**
* **The ridge algorithm has correctness bugs** that are hard to fix in its current form (section 3). Chained ternary
  operators and chained assignments, which are common Java idioms, don't compile.
* **BinopCastCodeGenerator** encodes Java's conversion rules twice (`canCastTo` and `compileCast`) with numeric type
  codes looked up by identifier strings. The two copies disagree, and several operators are missing or wrong
  (section 4). A table/rule based rewrite would be shorter *and* fix most of these bugs.
* **TermCodeGenerator** is in better shape. There is one real bug (operator precedence in `compileMethodCall`), plus
  duplicated code and leftovers (section 5).

## 2. Performance measurements

### 2.1 Micro benchmark of the three strategies

Script: `parsebench.mjs` (scratchpad of the review session, not in the repo; it is easy to recreate from the description).
Token stream of integers, 10 precedence levels, all left-associative, nodes with ranges as in `ASTBinaryNode`. All
variants build identical trees (checked). Node 24, median of 7 runs:

| strategy | typical mix¹ (ns/token) | 10 operands per expression (ns/token) |
|---|---:|---:|
| ridge (current `parseTermBinary`) | 16 | 10 |
| recursive descent, one function per level, precedence via object map (`map[tt]`) | 118 – 125 | 43 – 45 |
| recursive descent, one function per level, precedence via typed array / direct comparison | 20 | 20 |
| precedence climbing | 21 | 15 |

¹ 60 % of the terms have 1 operand, 25 % 2, 10 % 3, 5 % 5. Most terms in real programs are a lone operand
(argument, index, right side of `=`).

Why: classical recursive descent calls one function per precedence level *for every operand*, so a lone `x` in
`f(x)` costs ~13 nested calls in Java (assignment, ternary, `||`, `&&`, `|`, `^`, `&`, equality, relational, shift,
additive, multiplicative, unary). The calls are cheap. The expensive part in the naive variant is the precedence
lookup in every level: `operatorToPrecedenceMap[this.tt]` is a lookup in a plain object, and for non-operator tokens
(`;`, `)`, `,`) it is a *miss*, which V8 handles slowly. With direct comparisons (`this.tt == TokenType.plus || ...`)
or an array, recursive descent is only marginally slower than the ridge approach. Precedence climbing does one call
per operand and one loop iteration per operator, like the ridge approach, but without walking down the ridge and
without the range fix-up loop.

### 2.2 Real compilation for comparison

Temporary vitest test, generated program with 60 classes × 20 methods = 13,441 lines, 358,441 tokens, no errors,
median of 6 runs after warm-up:

| phase | time |
|---|---:|
| `compileIfDirty` total (lexer, parser, type resolver, code generator, `new Function`) | ≈ 450 ms |
| lexer | ≈ 85 ms |
| parser | ≈ 50 ms |
| all outermost `parseTermBinary` calls, including everything nested in them (method calls, `new`, lambdas, ...) | ≈ 25 ms |

Even the slowest variant (naive recursive descent) would add at most 358,441 × ~100 ns ≈ 36 ms (realistically about
half of that, because not every token is part of an expression) to a 450 ms compilation of a 13,000-line program.
Precedence climbing or recursive descent with direct comparisons adds about 1 ms. School programs have
50 – 1,000 lines, so the difference there is a few microseconds. **Performance is no argument for the ridge approach.**
The lexer (85 ms) is a better place to optimize if parse time ever matters.

## 3. TermParser: bugs of the ridge algorithm (verified)

| Java code | expected | actual |
|---|---|---|
| `a = b = c;` | a = b = 3 | compile error "Dem Term auf der linken Seite des Zuweisungsoperators kann nichts zugewiesen werden" (parsed as `(a = b) = c`) |
| `a += b += 10;` | | same error |
| `s = v == 1 ? "one" : v == 2 ? "two" : "many";` | "two" | compile error "Nach dem Fragezeichenoperator ? wird ein : erwartet" (2 and more levels, also inside brackets) |
| `int y = - -x;` | 5 | **0, no error message** |
| `boolean t = !!true;` | true | **false, no error message** |
| `int y = -x++;` | -5, x = 6 | compile error "++ und -- können nur bei Variablen benutzt werden" (parsed as `(-x)++`) |

These work: `b1 ? b2 ? 1 : 2 : 3` (nesting in the middle part), `x = b ? 1 : 2`, `(x = 4) + 1`, `(int) d * 2`.

Causes:

* Assignment operators have precedence 0. The loop only descends into the ridge for nodes with *strictly lower*
  precedence (`< precedence`, line 144), so every operator is treated as left-associative. Assignment is
  right-associative.
* Ternary chains: when the second `:` arrives, the loop in line 136-142 stops at the root `?` node because its right
  side already is a `:` node (that condition is meant for `a ? b ? c : d : e`). The colon is then attached to the
  whole term, `((v==1) ? ("one" : ((v==2) ? "two"))) : "many"`, instead of to the inner unmatched `?`.
* `parsePraefixSuffix` (line 188) handles exactly one prefix operator, and it applies the suffix operator to the
  term *including* the prefix. `- -x`: after the first `-`, `parseTermUnary` gets the second `-`, matches no case, and
  returns `undefined` without an error.

The ridge approach needs special cases for every exception from "left-associative binary operator" (ternary,
colon outside of ternary such as `case 3 + 4:`, right-associativity). Each special case interacts with the ridge
walk and the range fix-up. With precedence climbing these cases are local and obvious.

### 3.1 Proposed replacement (sketch)

Note: `?` and `:` are no longer in the operator map. `:` then ends every term automatically, so `case 3 + 4:` and the
counting of `ternaryOperatorsWithoutColon` are no longer needed.

```ts
static assignmentPrecedence = 0;
static ternaryPrecedence = 1;
// operatorToPrecedenceMap: as now, but without ? and :; ? is handled separately

parseTerm(): ASTTermNode | undefined {
    return this.parseBinary(0);
}

/**
 * Precedence climbing: parses an operand followed by all operators with precedence >= minPrecedence.
 * Left-associative operators parse their right operand with precedence + 1, right-associative ones
 * (assignment, ?:) with precedence.
 */
parseBinary(minPrecedence: number): ASTTermNode | undefined {
    let left = this.parsePraefixSuffix();
    if (!left) return undefined;

    while (true) {
        let operator = this.tt;
        let precedence = operator == TokenType.ternaryOperator ? TermParser.ternaryPrecedence : this.operatorToPrecedenceMap[operator];
        if (precedence === undefined || precedence < minPrecedence) return left;
        let operatorRange = this.cct.range;
        this.nextToken();

        if (operator == TokenType.ternaryOperator) {
            let termIfTrue = this.parseBinary(0);
            if (!this.expect(TokenType.colon, true)) return left;      // existing message JCM.colonExpectedAfterTernaryOperator
            let termIfFalse = this.parseBinary(TermParser.ternaryPrecedence);
            if (!termIfTrue || !termIfFalse) return left;
            left = this.nodeFactory.buildTernaryNode(left, termIfTrue, termIfFalse);   // ASTTernaryNode already exists in AST.ts (unused so far)
            continue;
        }

        let right = operator == TokenType.keywordInstanceof ? this.parsePraefixSuffix()
            : this.parseBinary(precedence == TermParser.assignmentPrecedence ? precedence : precedence + 1);
        if (!right) {
            this.pushError(JCM.secondOperandExpected(TokenTypeReadable[operator]), "error");
            return left;
        }
        // instanceof pattern variable (o instanceof String s): as now
        left = this.nodeFactory.buildBinaryNode(operator, operatorRange, left, right);   // range = left.start .. right.end, no fix-up needed
    }
}

parsePraefixSuffix(): ASTTermNode | undefined {
    if (TermParser.unaryPrefixOperators.includes(this.tt)) {
        let prefix = this.getAndSkipToken();
        let operand = this.parsePraefixSuffix();            // - -x, !!b, -~x
        return operand && this.nodeFactory.buildUnaryPrefixNode(prefix, operand);
    }
    let term = this.parseTermUnary();
    if (this.tt == TokenType.plusPlus || this.tt == TokenType.minusMinus) {
        let suffix = this.getAndSkipToken();                // suffix binds tighter than prefix: -x++ == -(x++)
        if (term) term = this.nodeFactory.buildPlusPlusMinusMinusSuffixNode(suffix, term);
    }
    return term;
}
```

Consequences:
* `ASTBinaryNode.precedence` is only used by the ridge algorithm and can go.
* `TermCodeGenerator.compileTernaryOperator` then gets an `ASTTernaryNode` and no longer has to check whether the
  right side is a `:` node. `compileTerm` gets a `case TokenType.ternaryOperator`. Nothing else consumes the `?`/`:`
  binary nodes (checked with grep). `JavaFormatter` and `CursorContextAnalyzer` work on tokens.
* `a + b = c` parses as `(a + b) = c`, and the code generator reports "can't assign" as before (javac also gives an error).
* The colon error for `a ? b` without `:` moves from the code generator to the parser.

## 4. BinopCastCodeGenerator

### 4.1 Bugs (verified)

| Java code | Java | this IDE | cause |
|---|---|---|---|
| `int x = a ^ 3;` (a int) | 6 | compile error "Operator ^ ist für die Typen int und int nicht geeignet" | `^` (`TokenType.XOR`) is in `logicOperators`, so `compileLogicOperation` demands booleans |
| `a & b`, `a \| b` (booleans) | non-short-circuit and/or | compile error | `&`/`\|` are only handled as integer operators (line 213) |
| `f &= false;` (boolean) | | compile error | same |
| `1.0 / d` with `double d = 0` | Infinity | ArithmeticException "Teilen durch 0 nicht möglich" | `getBinaryOperationBuild` adds the zero check for every `/` and `%`, not only for integral operands |
| `1.0 % d` with `double d = 0` | NaN | ArithmeticException | same |
| `int x = 5 / 0;` | ArithmeticException | x = Infinity | `foldConstants` folds integral division by constant 0 |
| `(double) c / 2` with `char c = 'a'` | 48.5 | 48 | `compileCast` char → long/float/double uses `convertCharToNumber`, which returns type **int**, so the division is an integer division |
| `int x = c << 1;` with `char c` | 194 | JavaScript SyntaxError at runtime (`... << 1.charCodeAt(0)`) | shift result gets `leftType` (char) instead of the promoted type; the later char → int cast appends `.charCodeAt(0)` to the shift |
| `byte c = b + b;` (b = 100) | compile error (int → byte) | compiles, byte holds 200 | result type is `max(lType, rType)` instead of binary numeric promotion (at least int) |
| `byte b = c;` with `char c = 'é'` | compile error | compiles, byte holds 233 | `canCastImplicit[char][byte]` and `[char][short]` are `true` |

Not verified but follows from the code: the compound assignments `&=`, `|=`, `^=`, `<<=`, `>>=`, `>>>=` are missing
in `assignmentOperators` (line 75). For `int` they work only by accident: they fall through to the arithmetic path,
which emits JavaScript `l &= r`. There is no `lefty` check, no narrowing for byte/short/char, and they are treated as
read access in `compileBinaryOperator` (`isAssignmentOperator`). Also `long` shifts use JavaScript's 32-bit `<<`.

Also not verified: binary numeric promotion for shifts of byte/short (`byte << 1` keeps type byte).

### 4.2 Structural suggestions

1. **Classify types once, not via identifier strings.** `primitiveTypeMap`/`boxedTypesMap` + `n*` constants +
   `primitiveTypeIdentifiers`/`boxedTypeIdentifiers` + the 11×11 `canCastImplicit` table are four representations of
   the same facts. Give `PrimitiveType` a numeric `rank` (or an enum) and links primitive ↔ boxed class
   (set up in `SystemModule`/the type store), and replace `primitiveTypeMap[x.identifier]` with `x.rank` or similar.
   As a side effect, a user class named `Integer` or `Character` is no longer treated as a wrapper class.
2. **One source of truth for conversions.** Write a function
   `conversion(from, to, context: "assignment" | "cast" | "invocation"): Conversion | undefined`, where `Conversion`
   describes identity / widening / narrowing / boxing / unboxing (+ widening) / reference / string. `canCastTo`
   becomes `conversion(...) !== undefined`, and `compileCast` only *applies* the conversion. Today `canCastTo`
   and `compileCast` (190 lines of nested `if`s) decide independently and disagree (char → byte, char → double above).
   Widening between primitives is a rule, not a table: `from == to`, or both numeric and `rank(from) < rank(to)`,
   except that char only widens to int, long, float, double.
3. **Operator categories instead of a chain of `indexOf` checks.** One table
   `TokenType → "assignment" | "compound" | "equality" | "relational" | "arithmetic" | "shift" | "bitwise" | "conditional" | "instanceof"`
   and a `switch` in `compileBinaryOperation` with one small method per category:
   * arithmetic: binary numeric promotion (JLS 5.6.2) → result type; zero check only for integral `/` and `%`.
   * shift: unary promotion of the left operand only; long needs `BigInt` or a helper (or an explicit error).
   * bitwise `& | ^`: both boolean → logical (careful: `true & false` is `0` in JavaScript, so emit
     `!!(l & r)` or `l !== r` for `^`), both integral → promoted type, otherwise error.
   * compound `a op= b`: per JLS this is `a = (T)(a op b)`. Build it from the binary path plus the narrowing cast.
     Then all 11 compound operators (including `&=` on booleans and wrap-around for `byte b; b += 100`) come from
     the same code.
4. **Return after errors.** Lines 207-215 push an error and then continue generating code with nonsensical types.
5. **Dead code and leftovers**
   * `wrapWithToStringCall`/`wrapWithArrayToString`: every caller passes `"string"`, so the `"String"` branches and
     the parameter can go. Also, the `"String"` branch at line 365 gives a `String` object the type `stringType`.
   * unused: `plusMinusMultDivAssignmentOperators`, imports `ASTBracketNode`, `ASTTermNode`, `ASTUnaryPrefixNode`,
     `ConstantType`, `QuickFix`, `EmptyRange`, `StringPrimitiveType`, `TypeVariable`; commented-out code in `compileCast`.
   * wrong comment at line 661 (`nByte = 5, ...`: the numbering is off by one).
   * `${range.startLineNumber}, ${range.startColumn}, ${range.endLineNumber}, ${range.endColumn}` is spelled out
     many times in both files. Add a helper, e.g. `rangeArgs(range)`.

## 5. TermCodeGenerator

### 5.1 Bugs

* **Verified:** line 1671
  `if (!method && node.identifier.startsWith("assert") || node.identifier.startsWith("fail"))` lacks brackets. For
  *every* method whose name starts with `fail` (e.g. a user method `failCount()`), the method that was found is
  replaced by a search in `Assertions`. The user gets the misleading error "Die Methode failCount hat die
  Sichtbarkeit public und kann daher hier nicht aufgerufen werden". Fix:
  `!method && (startsWith("assert") || startsWith("fail"))`.
* Line 1673: `objectSnippet instanceof StaticNonPrimitiveType` tests the `Expr`, so it is always false; it should be
  `objectSnippet.type instanceof ...`. Same at line 1875, where it is harmless because that branch is only reached for
  non-static receivers.

### 5.2 Conciseness / clarity

1. **Imports:** `isBoxedPrimitive` from `"util/types"` (a Node built-in!) and `param` from `"jquery"` are unused
   auto-imports. They don't break today only because the bundler drops unused imports. Remove them.
2. **`compileTerm`:** half of the cases repeat `this.addTypePosition(snippet)`. A set of kinds that get a type position
   (or a dispatch table `kind → method`) makes the switch half as long.
3. **Assignability of fields** is computed in 5 places with two different rules:
   `!field._isFinal || isConstructor && isSubclassOf(...)` (lines 1159, 1202, 1495) vs. just `!field._isFinal`
   (lines 1482, 1491). Extract `isAssignable(field)` and decide once which rule is right.
4. **Side channels:** `targetTypeOfNewObject`, `targetTypeOfMethodCall`, `mayDeferArgument` and `deferredArgument`
   are member variables that are set before `compileTerm` and consumed/reset by the callee. Passing an explicit
   context (`compileTerm(ast, { targetType, mayDefer })`, with the deferred rest returned as part of the result) would
   make the data flow visible and remove the "consume before compiling the arguments" ordering rules. This is the
   largest change in this list, with the biggest gain in readability. Do it separately from the rest.
5. **Small duplications:** the placeholder list `"§" + (i++)` in `invokeConstructor` and `invokeMethod` → helper
   `placeholders(first, count)`. The `switch` statements picking `Helpers.array1/array2/arrayN` and
   `arrayValue1..N` in `compileSelectArrayElement` → lookup arrays.
6. **Commented-out code** ("This code is bullshit ...", lines 1169-1176 and 1468-1473; the outer-class field search at
   1094-1104) → delete. The reason can stay as a one-line comment.
7. `compileMethodCall` (~200 lines) mixes receiver determination, the assertion special cases, outer-class lookup
   and error reporting. Splitting it into `resolveReceiver`, `findMethod` (including the outer-class and String
   fallbacks) and `reportMethodNotFound` would make it readable without changing its behavior.

## 6. Suggested order

1. Regression tests for all verified bugs above (as `/**::` blocks, the failing ones first marked as such or fixed
   immediately).
2. TermParser: precedence climbing + `ASTTernaryNode` + recursive prefix operators (small, isolated, fixes
   section 3).
3. The one-line fix in `compileMethodCall` (5.1) and removal of unused imports/dead code (low risk).
4. BinopCastCodeGenerator: type ranks → `conversion()` → operator categories, each step with a full test run
   (`npx vitest run --config vitest.config.ts`, about 15 s).
5. TermCodeGenerator side channels (5.2.4), if wanted.

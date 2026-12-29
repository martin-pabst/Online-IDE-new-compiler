/**
 * The parser has to come to an end for every text: in the editor and in the console the code is unfinished most of the
 * time, and the tooltips of a paused program evaluate single words (JavaHoverProvider). An endless loop freezes the
 * browser tab (and this test file).
 */
import { describe, expect, test } from "vitest";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import { Lexer } from "../compiler/java/lexer/Lexer";
import { JavaCompiledModule } from "../compiler/java/module/JavaCompiledModule";
import { Parser } from "../compiler/java/parser/Parser";
import { JavaReplCompiledModule } from "../compiler/java/parser/repl/JavaReplCompiledModule";
import { JavaReplParser } from "../compiler/java/parser/repl/JavaReplParser";

const program = `
@A(x) public final class Shape<T extends Comparable<T>> extends Object implements Runnable {
   private static final int[] a = new int[]{1, 2};
   public Shape(int x) { super(); this.x = x; }
   public abstract void run() throws Exception;
   int test(List<Map<String, Integer>> list) {
      for (int i = 0; i < 10; i++) { a[i] += (int) 2.5 * -i; }
      for (var e : list) { do { x--; } while (x > 0 && !e.isEmpty()); }
      try { throw new Exception("a"); } catch (A | B e) { } finally { return x > 0 ? 1 : 2; }
      Object o = switch (x) { case 1, 2 -> 3; case Point<String>(var a, int b) when a > b -> { yield 4; } default -> null; };
      list.stream().map((a, b) -> a.<String>b(String[]::new)).forEach(this::run);
      static int y; public void z;
   }
}
non-sealed interface I permits J { default void f() {} }
enum E { A(1) { void g() {} }, B; private E() {} }
record Point<S>(int x, S... y) { Point { } static Point p = null; }`;

const modifiers = ["public", "private", "protected", "static", "final", "abstract", "public static", "sealed", "non-sealed"];

function parseConsoleStatement(text: string) {
    const module = new JavaReplCompiledModule(text);
    module.storeLexerOutput(new Lexer().lex(text));
    new JavaReplParser(module).parse();
}

function parseFile(text: string) {
    const file = new CompilerFile("Main.java");
    file.setText(text);
    const module = new JavaCompiledModule(file);
    module.storeLexerOutput(new Lexer().lex(text));
    new Parser(module).parse();
}

/** program up to each of its tokens, and from each of its tokens on */
function partsOfProgram(): string[] {
    const offsets = Array.from(program.matchAll(/\w+|[^\w\s]/g)).map(match => match.index);
    return offsets.flatMap(offset => [program.substring(0, offset), program.substring(offset)]);
}

describe("parser comes to an end", () => {

    test("console: modifier without declaration (e.g. tooltip for public in a paused program)", () => {
        for (const text of modifiers) parseConsoleStatement(text);
    });

    test("console: parts of a program", () => {
        for (const text of partsOfProgram()) parseConsoleStatement(text);
    });

    test("editor: file ends with a modifier", () => {
        for (const text of modifiers) {
            parseFile(text);
            parseFile("class X { void f() { " + text);
        }
    });

    test("editor: parts of a program", () => {
        for (const text of partsOfProgram()) parseFile(text);
    });

    test("modifiers inside switch statements and initializer blocks of the main program", () => {
        for (const modifier of modifiers) {
            for (const text of [modifier, modifier + " int y; }", modifier + " int f() { } }"]) {
                for (const start of ["switch (x) { case 1: ", "switch (x) { default: ", "int z = switch (x) { case 1: ",
                    "Object o = new Object() { { ", "Object o = new Object() { static { "]) {
                    parseFile(start + text);
                    parseConsoleStatement(start + text);
                }
            }
        }
    });

    test("switch label which starts with a dot", () => {
        for (const text of ["switch (x) { . -> 3; }", "int y = switch (x) { .A, B -> 3; default -> 4; };", "switch (x) { case.A -> 3; . -> "]) {
            parseFile(text);
            parseConsoleStatement(text);
        }
    });

});

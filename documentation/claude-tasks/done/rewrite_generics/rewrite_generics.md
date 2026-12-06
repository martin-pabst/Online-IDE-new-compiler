# plan to rewrite type system concerning generics
The java compiler of the online ide was not planned in the extent it exists today. Many features where added later on step by step,
so it outgrew its initial scope and therefore accumulated more and more fixes and extensions. 
  * a. I'm quite content with the Lexer, the parser and the AST.
  * b. The type system - especially all code concerning generics - is quite a mess.
  * c. The type resolver step (step between parser and code generator, see @src\compiler\java\TypeResolver\TypeResolver.ts) seems to be overcomplicated
  * d. The Code generator clearly got better after you helped refactoring the snippet system.

Make suggestions how to make b. and c. clearer, more concise. It's no problem if this also affects a. and d.

In a first step please only make a human readable detailed planin file @documentation\claude-tasks\rewrite_generics\plan.md. Augment it with code snippets detailing your idea. Guide me step by step through your suggesions.
# Move compiler to WebWorker
In large projects, the compiler can take a long time to run, which can block the main thread and make the application unresponsive. 
I mitigated this issue by implementing a ProgressManager (see @src\compiler\java\CompilingProgressManager.ts) whose interruptIfNeeded method is called several times during compilation. This method hands over the thread to javascript's event loop, allowing the main thread to process other events and remain responsive. However, this approach is not ideal because it still runs the compiler on the main thread.

Please investigate whether it is possible to move the Lexer, SymbolResolver, and CodeGenerator steps of the Java compiler into a Web Worker.

Her are my thoughts on how to approach this, but be free to make your own suggestions:
  * The main problem is, that you can move data from the main thread to a Web Worker and back only in serialized form. This means that you cannot pass objects with methods, only data. Therefore, the compiler must be refactored to use only data structures that can be serialized and deserialized.
  * Main Thread -> Compiler:
     * Its easy to serialize the java source code. But the compiler also needs the type objects of all Library classes. One way to solve this is to only serialize the static field `static __javaDeclarations: LibraryDeclarations` of each Library class. It should suffice to generate type objects inside the webworker.
  * Compiler -> Main Thread:

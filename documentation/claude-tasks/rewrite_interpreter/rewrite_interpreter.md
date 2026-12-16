# Interpreter, LoadController, Scheduler, Thread: findings and rewrite plan

**Status (2026-12-16):** all steps of section 6 are implemented, step 8 (step fusion, P6) as described in
[step_fusion.md](step_fusion.md). Sections 1-5 describe
the code **before** the rewrite. Section 7 describes the new design, where it differs from the plan, and the results.

## Summary

**Cleaner and more concise?** Yes. The six files mix three things: the run loop, IDE control (buttons, program
pointer, debugger) and Java semantics (exceptions, locks, array checks). The interpreter folder is meant to be
language-independent but has 16 imports from `java/`.

* `Interpreter` and `Scheduler` each have their own `setState` with side effects, and they overwrite each other (T8).
* There are three copies of the step loop and three slightly different start sequences.
* Section 5 proposes how to split this up, plus a new design for try/catch/finally/synchronized.

**Faster?** Yes, but the interpreter loop itself isn't the bottleneck:

* **Busy waiting is the biggest practical problem (L1).** While a program waits in `SystemTools.pause`, `Input`, a
  database query or a network call, the interpreter spins for 26.5 ms of every 33 ms tick. That's 80 % of one CPU
  core doing nothing. `Thread.sleep` doesn't have this problem, because it suspends the thread properly.
* **Objects are bigger than needed (P3).** `ObjectClass` puts three lock-related fields on every Java object,
  including every String and Integer. Without them an object needs 32 instead of 56 bytes, and creating objects is
  about 25 % faster.
* **Smaller gains:** using one fixed object layout for method frames gives about 10 % on call-heavy code (P4). A
  leaner run loop gives about 5–10 % (P5).
* **Fewer steps at full speed** would give 1.5–2.2× on loops (P6). That needs changes in the code generator.
* **Careful with absolute numbers.** All measurements come from vitest, where every read of `ThreadState.running`
  turns into a function call. That makes the loop look 1.6–2.4× slower than it is in the IDE (4.3).

**Bugs:** 16 confirmed, almost none covered by tests. The most important ones:

* A `try` that is the first statement of another `try` block loses the outer `catch` (E1).
* With try-finally inside try-catch in the same method, the catch block sees `undefined` for local variables (E2).
* `return`, `break` and `continue` skip `finally` blocks (E3).
* `break` out of a `synchronized` block never releases the lock, so other threads wait forever (T6).
* A `@Fullspeed` method that ends with `return` leaves the thread at full speed for the rest of the program (T1).
* After single-stepping to the end of a program, Start does nothing until Stop is pressed (T8).
* `Thread.setSpeed` has no effect (T2).

Section 6 suggests an order of work. It starts with turning the test programs in appendix B into regression tests.

---

Review of 2026-12-15 of `src/compiler/common/interpreter/{Interpreter,LoadController,Scheduler,Thread}.ts` and
`src/compiler/java/runtime/system/javalang/{ObjectClassStringClass,ThreadClass}.ts`.

Every bug marked *verified* was reproduced with a temporary test (`src/test/java/TmpInterpreterProbe.java`,
`src/test/TmpInterpreterBenchmark.test.ts`, both deleted afterwards). Appendix A lists the benchmark programs,
appendix B the probe programs (they should become regression tests). All measurements: Node 22.17 in vitest on
Windows. Read 4.3 before quoting absolute numbers.

## 1. Short answers

**Can the files be cleaner and more concise?** Yes.

* They mix three concerns:
  * the run loop (`LoadController.tick` → `Scheduler.run` → `Thread.run`);
  * IDE control (buttons, program pointer, debugger, focus, speed: `Interpreter`);
  * Java semantics (exceptions, monitors, array checks, casts, string conversion: `Thread`, `ObjectClass`).

  The "language-agnostic" `common/interpreter` has 16 imports from `java/`, 2 from `assembly/` and 2 from
  `client/`. Separating the concerns makes each part smaller and testable.
* State is spread out and duplicated:
  * `Interpreter.setState` and `Scheduler.setState` both have side effects, and some code calls only the second one
    (cause of bug T8).
  * `ThreadState` mixes the thread lifecycle (new, waiting, terminated) with signals to the scheduler
    (`stoppedAtBreakpoint`, `changeSpeedRequested`, `immediatelyAfterReplStatement`, `yieldUntilNextTick`).
  * "Waiting" has two incompatible implementations: the thread is either suspended or left in the run list. The
    second one causes the busy wait L1.
* Duplicated code:
  * two copies of the step loop in `Thread.run`, a third one in `JavaSynchronousRunner`;
  * three slightly different "fresh start" sequences in `Interpreter` (`start`, `executeOneStep`, `#gotoCursor`);
  * program states are built in four places, plus copies in `#throwException`;
  * ten array helper methods;
  * button activation is computed twice.
* Exception handling precomputes a chain of copied program states. Six verified bugs come from this (3.1). A handler
  stack per frame with a "pending completion" (5.3) is shorter and correct.
* Dead code, outdated comments and typos: see 5.5.

**Can they be faster?** Yes, but the loop itself is not the main problem.

* Today: 20–45 M steps/s. One iteration of a `for` loop takes 3 steps (40–70 ns). A method call takes about 3 steps
  plus the call protocol.
* **Stop the busy wait (L1)**: this is the biggest practical win. While a program waits in `SystemTools.pause`,
  `Input.read…`, a database query, HTTP, WebSocket, MQTT or robot calls, every 33 ms tick spins for 26.5 ms. That is
  80 % of one core spent on nothing (verified). One change in `Scheduler.run` stops the spinning, and a blocking API
  removes the cause.
* **Smaller objects (P3)**: `ObjectClass` defines three monitor fields on *every* Java object, including every
  `String` and `Integer`. Without them an object needs 32 instead of 56 bytes, and allocation is about 25 % faster.
  GC took up to 31 % of the time in the ArrayList benchmark.
* **Cheaper calls (P4)**: one hidden class for all program states and no array allocation per call give about 10 %
  on call-heavy code.
* **Leaner run loop (P5)**: about 5–10 % in production. vitest shows 1.6–2.4×, but only because it turns every read
  of `ThreadState.running` into a getter call (4.3).
* **Fewer steps at full speed (P6, the planned `stepsMultiple`)**: step fusion gives 1.5–2.2× on loops. It needs code
  generator work, and the interpreter has to switch between fine and coarse step lists.
* **Adaptive batch size (L2)**: the LoadController's batch only grows and is never reset. A program with expensive
  steps that follows a fast one can freeze the UI.
* Without changing the step model, expect 5–20 % depending on the program (P3–P5). With step fusion, compute-heavy
  loops get up to 2×.

**Bugs**: 16 verified, almost none covered by tests (`ThreadTest.java` has one test, `ExceptionTest.java` three).
Several of them matter to students: finally blocks (E2–E6), nested `try` (E1), `@Fullspeed` (T1), and stepping to
the end of a program (T8).

## 2. How it works today

```
setInterval 33 ms, or the ticker of WorldClass/PAppletClass (Interpreter.isExternalTimer + timerFunction)
 └ Interpreter.timerFunction: ActorManager.callActMethods(33), LoadController.tick
    └ LoadController.tick: Scheduler.run(batch) while < 80 % of the interval is used (batch starts at 10,000)
       └ Scheduler.run: round robin over runningThreads, speed limit per thread; reacts to thread end,
          breakpoint, end of a REPL statement, yield
          └ Thread.run(n): stepIndex = step.run(thread, stack, stackBase) until n steps or state != running
```

* **Call**: generated code calls a stub (`RuntimeClasses.installJavaStubs`):
  `__t.s.push(this, ...parameters); __t.pushProgram(program, callback)`.
  * `pushProgram` creates a `ProgramState` (an object literal with `exceptionInfoList: []`) and pushes `null` for each
    local variable.
  * The step ends, and `Thread.run` notices the new current program state.
  * `Thread.return` pops the stack down to `stackBase`, pops the state, pushes the return value and calls the
    callback.
* **try**: `beginTryBlock({catchBlockInfos: this.catchBlockInfoList, finallyBlockIndex: this.finallyBlockIndex})`
  pushes an `ExceptionInfo` onto the frame's `exceptionInfoList`. `this` is the `Step`, whose fields a link hook
  filled in. `endCatchTryBlock` pops the entry. `Thread.#throwException` walks the frames and their exception infos,
  collects copies of program states for the finally blocks and the catch block, and pushes them all at once.
* **synchronized**: `return this.index + obj.beforeEnteringSynchronizedBlock(t)` repeats the step until the lock is
  free (the thread is suspended meanwhile). Locks are recorded in the innermost `ExceptionInfo` or in the frame, and
  released on `return` and on exceptions.
* **Waiting**:
  * `Thread.sleep`, `join`, `wait`, `Semaphore` and blocked monitors move the thread to `#suspendedThreads`.
  * Most other library code only sets `t.state = waiting` and later sets it back to `running` (L1).

## 3. Bugs

### 3.1 Exceptions (verified)

| # | Java (code in appendix B) | expected | actual | cause |
|---|---|---|---|---|
| E1 | `try` as the first statement of a `try` block: inner `catch (ArithmeticException)`, outer `catch (RuntimeException)`, a RuntimeException is thrown | outer catch runs | uncaught exception. With a matching inner catch that rethrows, the inner catch block runs twice | both `beginTryBlock` calls are in the same step and read `this.catchBlockInfoList`/`this.finallyBlockIndex` of the `Step`, which the second link hook has overwritten (`StatementCodeGenerator.ts:1171-1177`; `withoutLeadingSteps` in line 1187 removes the step boundary) |
| E2 | try-finally inside try-catch in one method, the catch block reads a local variable `x = 5` | `caught 5` | `caught undefined` | the end of the finally block calls `__t.return()` on the copied frame (`StatementCodeGenerator.ts:1223`). This cuts the stack to `stackBase`, so the local variables are lost, and calls the method's callback too early. The catch block's copy of the same frame then continues on the trimmed stack |
| E3 | `return 1;` inside `try { } finally { println("finally"); }` | `finally`, `1` | `1` | `compileReturnStatement` ignores finally blocks; the same holds for `break`/`continue` |
| E4 | `break` or `continue` out of a `try` block in a loop, later a `throw` in the same method | outer catch | the stale inner catch block catches it (`inner caught`), then the loop continues | jumps leave the `ExceptionInfo` on the frame; only the normal end of the try block pops it |
| E5 | exception thrown in a catch block whose try has a finally block | `catch`, `finally`, `outer` | `catch`, `outer` | `#throwException` pops the `ExceptionInfo` when it enters the catch block, so the finally block is unknown afterwards |
| E6 | uncaught exception, `finally { println("finally"); }` | `finally`, then the stack trace | only the stack trace | `#throwException` drops the collected finally states when no catch block is found |
| E7 | `int[] a = null;` then `a[0]` inside `try … catch (NullPointerException e)` | NPE is caught | uncatchable "Interner Fehler: TypeError: Cannot read properties of null" | primitive array reads compile to `(a[i] ?? __t.IOBE(…))`, object array reads to `__t.ArrayValue1(a, i)`. Neither checks `a` |

### 3.2 Threads and program control (verified)

| # | Java / action | expected | actual | cause |
|---|---|---|---|---|
| T1 | `@Fullspeed int f() { return 1; }` called 3 times | full speed only inside `f` | `fullspeedCounter` is 3 afterwards, so the thread runs at full speed for the rest of the program | `ExitFullspeedMode` is only emitted at the end of the body (`MemberCodeGenerator.ts:354`). It is missing before `return` and on exceptions |
| T2 | `t.setSpeed(5)` | thread runs at 5 steps/s | no effect (`maxStepsPerSecond` stays undefined, i.e. full speed) | declared as `java:` (`ThreadClass.ts:85`), but `_setSpeed(maxStepsPerSecond)` has the native signature, so it gets the `Thread` as first argument |
| T3 | `Thread.currentThread().getName()` in the main program | `main` | empty line | `_currentThread` creates a `ThreadClass` without a name (`ThreadClass.ts:212-216`) |
| T4 | `Thread.State.TERMINATED` | compiles | compile error | the constants are `new`, `running`, `stopped_at_breakpoint`, `runnable`, `waiting`, `timed_waiting`, `terminated`. Java has NEW, RUNNABLE, BLOCKED, WAITING, TIMED_WAITING, TERMINATED. `getState` indexes them with `ThreadState`, which has 11 values for 7 constants |
| T5 | `Thread t = new Thread(); t.start(); t.join();` | `join` returns | program hangs | `Thread.startIfNotEmptyOrDestroy` contains `this.return;` (`Thread.ts:284`), a no-op expression instead of `return;`. The removed thread gets state `running`, and `join` waits forever |
| T6 | `break` out of `synchronized (lock) { … }`, then another thread synchronizes on `lock` | the other thread gets the lock | it blocks forever | only the normal end of the block and `return` release the lock |
| T7 | `public static void main(String[] args) { println(args.length); }` | `0` | `2` | `JavaCompiledModule.startMainProgram` passes the thread's stack as `args` (`methodStub.call(THIS, thread, thread.s)`, line 250) |
| T8 | "step into" until the program ends, then "start" | the program runs again | the scheduler stays `paused` after the end. Start does nothing (state `running`, 0 threads) until stop is pressed | `Scheduler.runSingleStepKeepingThread` sets the state to `paused` after its loop (line 326), after `Scheduler.run` has already stopped the finished program |

### 3.3 CPU load

* **L1, busy wait (verified)**. These library calls set `t.state = waiting`/`timedWaiting` and leave the thread in
  `runningThreads`:
  * `SystemTools.pause`;
  * `Input` (via `InputClass.addTask`);
  * `Statement`, `PreparedStatement` and `DatabaseManager` (database);
  * `NRWDatabaseConnector`, `HttpClient`, `WebSocket`, `MqttClient`;
  * `Robot`/`RobotWorld`, and the initialization of `World`/`World3d`.

  `Thread.run` then executes 0 steps. After a round without progress, `Scheduler.run` leaves its loop through the
  "watchdog" `break` and returns `giveMeAdditionalTime` (line 232), so `LoadController.tick` calls it again until 80 %
  of the tick are used up. Measured: during `SystemTools.pause(3000)` every tick takes 26.4–26.6 ms; during
  `Thread.sleep(3000)`, which suspends the thread, it takes 0.0–0.2 ms. A typical use is `SystemTools.pause(…)` in
  every iteration of an animation loop, so such a program keeps a core busy for its whole run.
* **L2, the batch size only grows (by reading)**. `LoadController.tick` adds 10,000 to `numberOfStepsPerBatch` whenever
  more than two batches fit into a tick (line 60). It never shrinks it, and never resets it between program runs (the
  LoadController lives as long as the Interpreter). During a busy wait (L1) lots of empty "batches" fit, so the batch
  grows by up to 300,000 steps per second. The time is only checked between batches. So after a fast program or a long
  pause, a program whose steps are expensive (graphics calls, big library operations) can block the UI for a long
  time per tick.

### 3.4 Found by reading, not reproduced

* `ThreadClass._mj$join` with timeout, `ObjectClass._mj$wait$void$` with timeout: the timer callback runs even after
  the thread has been woken up in another way. It then calls `restoreThread` (or sets `runnable`) for a thread that may
  be sleeping or waiting for something else. `restoreThread` doesn't check whether the thread is already in
  `runningThreads`, so the thread can appear twice in it.
* `ThreadClass._mj$getState$Thread_State$`: `if(callback) callback;` never calls the callback (line 118).
  `_jconstructor`/`_jconstructor1` never call it either.
* `Interpreter.#goto`: `if (!stepNo)` rejects step index 0 (line 334); it reports errors with `alert`.
  `#gotoCursor` has a German-only `alert` text (line 351), which violates the i18n rule.
* `Scheduler.run`/`suspendThread`: when a thread in the middle of `runningThreads` terminates or is suspended, the
  index then points to the next thread, which the following `#currentThreadIndex++` skips in this round.
* `#throwException` builds `exception.stacktrace` of *caught* exceptions from `currentStepList[stepIndex]`. In caller
  frames that is the step after the call. The uncaught path uses `lastExecutedStep`, but the single-step loop in
  `Thread.run` never sets it.
* With a speed limit, `lastTimeThreadWasRun` isn't advanced during `@Fullspeed` methods or while the thread waits
  (only `Thread.sleep` compensates), so the thread executes a burst of steps afterwards.
* `setStepsPerSecond` changes the speed of running threads only, not of suspended ones. The act thread is excluded
  by its name (`"act method-thread"`).
* The `Thread.state` setter calls `callbackAfterTerminated` for `terminated` only, not for `terminatedWithException`.
* An uncaught exception in any thread stops the whole program (in Java only that thread dies). Probably intended for
  students; to be decided.
* `Scheduler.exit` prints "Exited with status" in color `0xffffff` (white), and also via `console.log`.

## 4. Performance

### 4.1 Generated code of typical constructs

```
for (int i = 0; i < 20000000; i++) { sum += i; }            3 steps per iteration
[3] if(__s[__sb + 2] >= 20000000){ return 6; } return 4;
[4] __s[0].$f_sum = (__s[0].$f_sum) + (__s[__sb + 2]); return 5;
[5] ((__s[__sb + 2] = ((__s[__sb + 2]) + 1 | 0)) - 1 | 0); return 3;

int fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2); }
[0] if(__s[__sb + 1] >= 2){ return 2; } return 1;
[1] __t.return(__s[__sb + 1]); return 2;
[2] __s[__sb]._mj$fib$int$int(__t, (__s[__sb + 1] - 1 | 0)); return 3;
[3] __s[__sb]._mj$fib$int$int(__t, (__s[__sb + 1] - 2 | 0)); return 4;
[4] let __r0, __r1; __r0 = __s.pop(); __r1 = __s.pop(); __t.return((__r1 + __r0 | 0)); return 5;

a[j] = h;                     two helper calls and a push/pop on a private array per write
__t.Array0(__s[0].$f_a)[__t.CheckLastIndex(__s[__sb + 4], 1)] = __s[__sb + 5];

try { s += i; } catch (Exception e) { s = 0; }                one object literal per entry into the try block
__t.beginTryBlock({catchBlockInfos: this.catchBlockInfoList, finallyBlockIndex: this.finallyBlockIndex}); … __t.endCatchTryBlock();
```

Further observations:

* Variables of the main program are static fields of the main class (`__s[0].$f_sum`). Local variables live in the
  stack array `__s`. In both, `double` and `long` values outside the Smi range are stored boxed, which can allocate a
  heap number per write.
* `i++` as a statement computes the old value that nobody uses.

### 4.2 Baseline

Each program was compiled with `JavaCompiler` and run with `Scheduler.run(100000)` in a loop, like the LoadController
does with a grown batch. The table shows the best of 3 warm runs. The first (cold) run of a program was up to 60 %
slower, usually less than 15 %.

| program (appendix A) | steps | time | M steps/s | ns/step |
|---|---:|---:|---:|---:|
| `loop`: `for` with `sum += i`, 20 M iterations | 60.0 M | 1400 ms | 43 | 23 |
| `fib`: fib(27), recursive | 1.9 M | 61 ms | 31 | 32 |
| `instanceCalls`: 3 M × `c.inc()` | 15.0 M | 353 ms | 43 | 24 |
| `newObjects`: 1 M × `new P(i, i + 1)` | 9.0 M | 280 ms | 32 | 31 |
| `bubbleSort`: 2,000 `int`s | 9.0 M | 205 ms | 44 | 23 |
| `tryCatch`: 3 M × `try { s += i; } catch …` | 9.0 M | 256 ms | 35 | 28 |
| `arrayList`: 1 M × `add`, 1 M × `get` | 6.0 M | 305 ms | 20 | 51 |
| `virtualCalls`: 2 M interface calls | 10.1 M | 304 ms | 33 | 30 |
| `synchronizedCalls`: 1 M synchronized calls | 6.0 M | 179 ms | 34 | 30 |
| `stringConcat`: 300 k × `"a" + i + "b"` | 1.2 M | 54 ms | 22 | 45 |

### 4.3 Profile, and why vitest exaggerates the loop's cost

V8 sampling profiler (`node:inspector`), self time:

| | share |
|---|---:|
| interpreter loop (`Thread.run` + `Scheduler.run` + a getter in `ThreadState.ts`) | 39–75 % |
| generated step functions | 16–33 % |
| `pushProgram` | 5–13 % in call-heavy programs |
| garbage collector | up to 8 %, 31 % in `arrayList` |
| object constructors (`ObjectClass`, user class, `NumberClass`, `StringClass`) | 12–14 % in allocating programs |
| `endCatchTryBlock` | 5 % in `tryCatch` |

**Caveat.** vitest rewrites imports, so that every read of an imported binding (`ThreadState.running`) becomes a
getter call on a module namespace object. `Thread.run` reads `ThreadState.running` once per step. Replacing only that
read by a constant makes the loop 1.6–2.4× faster in vitest (variant `run` vs. `runGetter` in 4.4). The production
bundle (Rolldown) and the browser's native ESM have no such getters. Production numbers are therefore probably close
to variant `run`: about 13 ns/step and 75 M steps/s for `loop`. Consequences:

* Hoist imported constants out of hot loops. This is free and makes tests faster too.
* Measure interpreter changes relative to a baseline in the same environment, or in the browser.

### 4.4 Experiments

The experiments monkey-patched `Thread.prototype` in the temporary benchmark. The table shows ns/step; "run" means
the lean loop described below.

| variant | loop | fib | instanceCalls | newObjects | bubbleSort | tryCatch | arrayList | virtualCalls | synchronized |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| original | 23.3 | 31.9 | 23.5 | 31.1 | 22.7 | 28.4 | 50.8 | 30.2 | 29.8 |
| `run`: one loop, local step counter, frame fields in locals, compares with a constant | 13.0 | 19.4 | 13.1 | 17.9 | 9.4 | 16.9 | 39.3 | 19.8 | 16.8 |
| `run` + `push`: program state literal with all 10 fields, shared empty `exceptionInfoList` | 13.7 | 17.2 | 11.6 | 16.7 | 8.7 | 16.0 | 35.0 | 17.6 | 15.0 |
| `run` + `push` + fixed-arity stubs instead of `(...parameters)` + spread | 12.0 | 17.8 | 11.6 | 16.6 | 8.6 | 17.0 | 36.2 | 17.7 | 14.4 |
| `run` + `return` with `s.length = stackBase` instead of the `pop` loop | 13.0 | 35.5 | 23.2 | 24.0 | 9.4 | 17.2 | 36.9 | 29.4 | 26.0 |

Variants of `run` on five programs, ns/step for loop / fib / instanceCalls / bubbleSort / virtualCalls:

* `run`: 13.2 / 19.6 / 13.1 / 9.2 / 19.4.
* `runGetter`, the same loop but comparing with `ThreadState.running`: 22.9 / 30.7 / 24.1 / 20.3 / 31.1, i.e. as slow
  as the original.
* `runField`, counting in `this.numberOfSteps` like today: 13.7 / 20.9 / 13.3 / 9.8 / 19.5.
* `runTry`, with the loop inside `try`/`catch` like today: 14.1 / 20.8 / 13.5 / 9.6 / 20.8.

Conclusions:

* In production, the loop rewrite gains about 5–10 % (the local counter and the `try` placement; the getter doesn't
  exist there).
* A monomorphic program state gains about 10 % on call-heavy code.
* Fixed-arity stubs gain nothing: V8 handles rest parameters and spread well here.
* **Keep the `pop` loop in `return`.** Setting `length` is up to 1.8× slower on call-heavy code; V8 can shrink and
  regrow the backing store.

Step fusion, tried on `loop` by rewriting its step functions by hand (20 M iterations):

| | time | per iteration |
|---|---:|---:|
| 3 steps per iteration (variant `run`) | 793 ms | 40 ns |
| condition, body and increment fused into 1 step | 463–538 ms | 23–27 ns |
| native `while` loop that yields every 1,000 iterations | 359–368 ms | 18 ns |

That is about 7 ns of dispatch per step. The remaining 18 ns are the loop body itself, which reads and writes `__s`
and the static field `$f_sum` (a `long`, stored boxed, see 4.1).

`ObjectClass` monitor fields: plain JavaScript classes that mimic `ObjectClass` and `IntegerClass` (base class with or
without the 3 fields, subclass with a `value` field), 2 M objects, Node without pointer compression:

| | time | bytes per object (incl. 8-byte array slot) |
|---|---:|---:|
| with the 3 fields (as today: `useDefineForClassFields` makes them own properties) | 192–243 ms | 64 |
| without them | 142–150 ms | 40 |

In Chrome (pointer compression) the saving is 12 bytes per object.

### 4.5 Recommendations, by benefit/effort

* **P1 Stop the busy wait (L1).** Effort: small.
  * Quick fix: when a round of `Scheduler.run` makes no progress, return `nothingMoreToDo` instead of
    `giveMeAdditionalTime`.
  * Proper fix: a blocking API that every library class uses instead of setting `t.state` directly:

    ```ts
    // Thread
    block(): BlockToken                       // state waiting; the scheduler moves the thread out of the ready list
    unblock(token, ...pushValues): void       // ignored unless token is the current one; pushes values, ready again
    throwWhenBlocked(token, exception): void  // async errors (database, sprites, MQTT)
    sleep(ms): void                           // block() + a timer with the same token
    ```

    The token (a counter) makes stale timeouts harmless (3.4, `join(ms)`/`wait(ms)`). Users: `SystemTools.pause`,
    `Input`, database, network, robot, `World` init, `wait`/`notify`, `join`, `sleep`, `Semaphore`, monitors.
* **P2 Adaptive batches (L2).** Measure the time per step of the last batch and size the next batch to about 2 ms,
  so the time check runs often. Shrink the batch at once when a batch overshoots, and reset it at program start. To
  allow this, `Scheduler.run` should return the number of steps it executed.
* **P3 Monitor state out of `ObjectClass`.** Use `declare` fields, or better a lazily created `Monitor` object
  (`owner`, `count`, `entryQueue`, `waitSet`). Effect: 56 → 32 bytes per object, allocation −25 %, less GC, for every
  Java object.
* **P4 `Frame` class instead of the `ProgramState` literal.** All fields are initialized in the constructor, which
  gives one hidden class. `exceptionInfoList` (later: the handler stack) is created lazily or shared while empty.
  Effect: about 10 % on call-heavy code.
* **P5 One run loop.**
  * Single-step mode becomes a cheap condition instead of a second copy of the loop.
  * No reads of imported enums per step.
  * `try`/`catch` around the loop, not inside it.
  * The shortest variant is the one `JavaSynchronousRunner` already uses:
    `ps.stepIndex = ps.currentStepList[ps.stepIndex].run(this, stack, ps.stackBase)`. After a call, the step returns
    the caller's next index, so the assignment to the frame that was current before the step is correct. After a
    return it is harmless.
  * `lastExecutedStep` becomes unnecessary: a call is always the last statement of its step, so the call position of
    a caller frame is `stepIndex - 1`.
  * Measure this variant against the version that caches the frame in locals before deciding.
  * Keeping `this.numberOfSteps`, which `SystemTools.getStepCount` reads, costs about 4 %.
* **P6 Step fusion for full speed (`stepsMultiple`).** Effort: large; do it after the cleanup.
  * The code generator additionally emits coarse steps:
    * straight-line steps without calls and without incoming jumps are fused;
    * loops are rotated, so the condition is part of the body's step;
    * each coarse step has a `weight` (the number of fine steps), so steps/s and `getStepCount` stay comparable.
  * The interpreter switches a frame's `currentStepList` at a boundary that both lists share, using a mapping table.
  * It uses the coarse list only at max speed, without single-stepping and without breakpoints in the program. Setting
    a breakpoint or pausing switches back to the fine list.
* **P7 Generated code** (code generator, not interpreter):
  * Array writes become `(__r = a)[__t.CheckIndex(__r, i, dim)] = v`. One helper, which also throws the NPE (E7),
    replaces `Array0/1/2/N` + `CheckLastIndex` + `#lastCheckedArrays`.
  * A `try` passes an id instead of an object literal (5.3).
  * `i++` as a statement becomes `i = i + 1 | 0`.
* **P8 Idle work.** The 33 ms interval runs even when no program runs. At speeds ≥ 20 steps/s, every `Scheduler.run`
  call hides the program pointer and fires `hideProgramPointer`. Both are cheap; clean them up together with P2.

## 5. Cleaner structure

### 5.1 Target split

```
Interpreter            facade for the IDE (start/stop/pause/step/restart/goto); owns ONE state machine
 ├ ControlButtons      pure function (state, has startable module, test running) -> active buttons; editor contexts
 ├ RunLoop             today's LoadController + timer (interval or external ticker) + time budget + batch size
 └ Scheduler           ready list, blocked set, round robin, speed limit, reports "finished"/"failed"
Thread                 stack, frames, run(n), call/return, block/unblock, single-step marks; language-agnostic
java/runtime/...       Java helpers for generated code (exceptions, monitors, arrays, casts, toString), Monitor
language hook          per language: keep-alive check (actors, World, PApplet, timers), per-tick work (act methods),
                       per-run reset, assertion observers; replaces the Java imports in common/interpreter
```

### 5.2 Proposals per file

**Interpreter**

* One state owner with explicit transitions: start, pause, resume, stepDone, finished, failed, stop. Each transition
  has its side effects; the scheduler only reports. Today `Scheduler.setState` is also called directly
  (`runREPLSynchronously`, `runSingleStepKeepingThread`, which causes T8). When a program ends with an exception,
  `setState(stopped)` is followed by `setState(error)`.
* One `#prepareRun(file, firstStop: "run" | "stepInto" | "stepOver" | line)` for `start`, `executeOneStep` and
  `#gotoCursor`. Today they call `printManager.clear()`, `#init` and `resetRuntime()` in different orders, and only
  `start` calls `shrinkGraphicsDiv`.
* Buttons:
  * `#buttonActiveMatrix` plus a second calculation for five buttons, with magic numbers (`state == 2 &&
    this.scheduler.state <= 2`, `state >= 3`), should become one pure, testable function.
  * `#actions` lacks `gotoCursor`.
  * The actions `interpreter.start` and `interpreter.pause` have almost the same handler (only the program pointer
    flag differs).
* Constructor: 10 optional positional parameters → an options object.
* `stop(restart)` restarts after a fixed `setTimeout(…, 500)` that a later start or stop doesn't cancel.
* `hasActorsOrPAppletOrRunningTimers` reads the object store by string keys (`"PAppletClass"`, `"WorldClass"`,
  `TimerCount`). Replace it by the language hook ("keep alive while …").
* `timerFunction` passes 33 to `callActMethods` whatever the real interval is.

**LoadController → RunLoop**

* Takes over `#initTimer`, `isExternalTimer` and `timerFunction` from the Interpreter, plus P2.
* The `interpreter` constructor parameter is unused.

**Scheduler**

* Thread lists: `ready` + current index, `blocked` set (P1). The REPL's `saveAllThreadsBut`/`retrieveThreads` stays a
  small separate mechanism.
* `restoreThread` must not add a thread twice.
* The speed limit logic becomes a method `#stepsDueFor(thread, now)`.
* Remove the watchdog bookkeeping (`lastStoredStepsInThisRun`): "a full round without steps" is a counter.
* Move the execution-time message out of `setState` into the Interpreter's "finished" transition.
* `getNextStepPosition` branches on `__cpu`/`externalRuntime`/steps. It should become `thread.getCurrentPosition()`.
* Fix the index skipping (3.4) and `runSingleStepKeepingThread` (T8).

**Thread**

* `ThreadState` names follow Java's `Thread.State` (today `runnable` means "blocked on a monitor", `running` means
  RUNNABLE). The reason why `run` returned becomes a separate result: `budgetExhausted`, `blocked`, `breakpoint`,
  `yield`, `speedChange`, `replStatementDone`, `terminated`, `exception`. This fixes T4 once `ThreadStateClass` maps
  the names 1:1.
* One run loop (P5). `JavaSynchronousRunner` can then use `thread.runUntil(isDone, maxSteps)` instead of its own loop.
* `Frame` class (P4), created in one place. Today program states are built in `pushProgram`, `pushReplProgram`,
  `returnFromREPLProgram` (a dummy with `program: undefined` and `@ts-ignore`) and
  `JavaSynchronousRunner.runReplProgram`.
* Exceptions: see 5.3.
* Java helpers:
  * Move them (`AE`, `NPE`, `CheckCast`, `Instanceof`, `ToString`, `newArray`, array helpers, `NullstringIfNull`,
    `DoubleToString`, …) to `java/runtime`. A subclass `JavaThread`, or functions installed on the prototype, keep the
    call sites monomorphic.
  * Reduce the array helpers to `ArrayValue(a, i, dim)`/`ArrayValueN` and `CheckIndex(a, i, dim)`, all with a null
    check (E7).
  * `ToString(t, …)` doesn't need `t` (it is `this`).
  * The comment above the array helpers (lines 814-821) describes code that no longer exists.
* Fix `startIfNotEmptyOrDestroy` (T5).

**ObjectClass**

* `Monitor` object (P3).
* Rename `restoreOneRunnalbeThreadToRunning`.
* Use the blocking API for `wait(ms)` so that a stale timeout can't wake the thread (3.4).
* Remove the commented-out `enterSynchronizedBlock` and the `console.error` in `leaveSynchronizedBlock`.
* `notify` allocates an array per check (`[waiting, timedWaiting].indexOf(…)`).

**ThreadClass**

* Fix T2 (declare `setSpeed` as `native:`), T3 (always set a name; the `Thread` object of the main thread is named
  `main`), T4, T5, `getState`'s callback, and `join(ms)`.
* The constructors can be `native:` (they never call Java code).
* Remove the unused `stacktrace`, `range`, `_toString`, the imports `Exception`/`IThrowable`, and the `that`
  aliases.

### 5.3 try/catch/finally and synchronized

This replaces `ExceptionInfo`, the `catchBlockInfoList` on steps, the precomputed chain of program states,
`aquiredObjectLocks` and `leaveAllSynchronizedBlocksInCurrentMethod`.

* **Descriptor per try statement.** Each `try` statement gets a constant descriptor in its program:
  `program.tryInfos[id] = {catches: [{types, startStepIndex}], finallyStepIndex}`. Generated code passes only the id
  (`__t.enterTry(3)`). This fixes E1.
* **Handler stack per frame.** An entry is `{info, stackSize, phase: "try" | "catch" | "finally", pending?}`.
  Synchronized blocks and synchronized methods push a monitor entry whose "finally" releases the lock. javac compiles
  `synchronized` the same way, as try/finally with `monitorexit`.
* **throw unwinds step by step.** Look at the top entry of the top frame:
  * phase `try` with a matching catch → phase `catch`, jump to the catch block;
  * phase `try`/`catch` with a finally block → phase `finally`, `pending = {throw: exception}`, jump to the finally
    block;
  * monitor entry → release the lock and pop;
  * otherwise → pop.

  An empty handler stack pops the frame (without calling the callback), and unwinding continues in the caller. When no
  frame is left, the exception is uncaught: print it and terminate. Finally blocks therefore always run (E5, E6), and
  nothing is copied (E2). The stack trace is taken once, when the exception is thrown first.
* **End of a try or catch block.** `__t.exitTry()` switches to phase `finally` with `pending = normal` if there is a
  finally block; otherwise it pops the entry.
* **End of a finally block.** `return __t.endFinally(nextStepIndex)` pops the entry and carries out `pending`:
  * normal → `nextStepIndex`;
  * throw → continue unwinding;
  * return/jump → see the next point.
* **`return`, `break` and `continue` that leave try or synchronized blocks.** The code generator knows how many
  entries they leave. `return __t.leave(n, completion)` pops these entries one by one. At the first entry with a
  finally block it stores the completion (return value or target step index, plus the remaining count) as `pending`
  and jumps into the finally block; `endFinally` continues with the remaining entries. Without finally blocks it
  releases the monitors, pops the entries and completes at once (E3, E4, T6). For `return`, the count is "all entries
  of the frame".
* **`@Fullspeed`.** A flag on the frame; `return` and unwinding decrement the counter (T1).
* **Native handlers.** `callInsteadOfCatchBlock` (used by `JavaSynchronousRunner` and `AssertionsClass`) stays as a
  native handler kind.

The code generator changes go into the same task: `StatementCodeGenerator.compileTryCatchStatement`,
`compileReturnStatement`, `compileBreakStatement`, `compileContinueStatement`, `compileBlockNode`, and
`MemberCodeGenerator.compileMethodBody`/`methodEpilogue`/`enterSynchronizedMethod`. Compiling the finally block once
and dispatching via `pending` fits this code generator better than javac's approach of copying the finally code to
every exit: compiling an AST twice would report errors and usage positions twice.

### 5.4 Constraints: other users of the API

A rewrite has to keep these working (or change them along).

* **Python**:
  * `Thread.externalRuntime`, `ThreadState.yieldUntilNextTick`, `callbackAfterTerminated` (`PythonRuntime`),
    `Interpreter.pauseAtExternalRuntimePosition`;
  * `initTestAndReturnMainThread` (`PytestTestFramework`);
  * `createThread`/`removeThread`, `saveAllThreadsBut`, `retrieveThreads`, `callbackAfterReplProgramFinished`
    (`PythonRepl`).
* **Assembly**: `Thread.__cpu`/`hasCPU()`, `haltAtNextBreakpoint` (`CPU.ts`), `interpreter.assertionObserverList`,
  `showTriangleAtProgramPointer`.
* **Java REPL**: `pushReplProgram`, `startREPLProgram`/`returnFromREPLProgram`, `replReturnValue`,
  `setAsCurrentThread`, `immediatelyAfterReplStatement`, `lastTimeThreadWasRun`.
* **Visual debugger** (`JavaSynchronousRunner`):
  * an own step loop and own program state literals;
  * `exceptionInfoList.unshift(catchAll)` with `callInsteadOfCatchBlock`;
  * `throwRuntimeExceptionOnLastExecutedStep`, `changeSpeedRequested`/`stoppedAtBreakpoint`.
* **Test runners**: `initTestAndReturnMainThread`, `attach/detachAssertionObserver`, `isTestRun`.
  `JavaTestHarness` wraps `Thread.prototype.return` for the operand stack check and uses
  `runMainProgramSynchronously`.
* **Runtime library** (about 30 classes):
  * event threads via `createThread` + `startIfNotEmptyOrDestroy`/`state = running` (actors, mouse, keyboard, timers,
    GUI, WebSocket, MQTT, PApplet);
  * `storeObject`/`retrieveObject`; `isExternalTimer` + `timerFunction` (`WorldClass`, `PAppletClass`);
  * `throwRuntimeExceptionOnLastExecutedStep` (database, sprites, MQTT);
  * the `state = waiting/running` idiom (L1);
  * `numberOfSteps` (`SystemTools.getStepCount`).
* **Generated code**:
  * the names in `Helpers` (`StepFunction.ts`) are Thread method names;
  * step functions use `this` (the `Step`): `this.index` for `synchronized`, `this.catchBlockInfoList` for `try`.

### 5.5 Dead code and small cleanups

* **Interpreter**:
  * unused imports `JavaDebugger`, `Debugger`;
  * `#detachAllAssertionObservers` is never called;
  * `runsEmbedded()` always returns `false` (TODO) but `WebSocketClass` relies on it;
  * typo `Indentifier`;
  * commented-out code (e.g. lines 52-55, 146-148, 209-221, 387-391, 461, 695-699, 703-713).
* **LoadController**: unused field `interpreter`, commented-out code.
* **Scheduler**:
  * unused import `JavaTypeStore`;
  * unused `#removeAllThreads`, `#lastTimeDebuggeroutputWritten`, `#updateDebuggerEveryMs`, the commented-out
    `periodicallyUpdateDebugger`;
  * `runsSynchronously` is written but never read;
  * `stepsPerThread` is computed before the check for an empty thread list.
* **Thread**:
  * unused import `Memory`;
  * unused parameter of `#handleSystemException`;
  * `pushReplProgram` duplicates `pushProgram`;
  * comments refer to `stepsMultiple`/`ExecuteMode`.
* **ObjectClass**: unused import `LibraryMethodDeclaration`, empty constructor.
* **Types**: `CallbackParameter` (`CallbackParameter.ts`) and `CallbackFunction` (`StepFunction.ts`) are the same
  type. The typo `aquired` appears in `ProgramState` and `ExceptionInfo`.

## 6. Suggested order of work

1. Regression tests for all verified bugs (appendix B): `/**::` blocks in `ExceptionTest.java` and `ThreadTest.java`;
   a TS test for T1, T2, T8 and L1.
2. A permanent benchmark with the programs of appendix A that compares against a baseline (4.3).
3. Small fixes: T2–T5, T7, `getState`'s callback, constructors, `#goto`.
4. Blocking API, busy-wait fix, RunLoop with adaptive batches (P1, P2).
5. `Monitor` (P3), `Frame` (P4), one run loop (P5), Java helpers out of `Thread`.
6. try/catch/finally/synchronized redesign together with the code generator (5.3: E1–E6, T1, T6), array checks (E7).
7. Interpreter/Scheduler restructuring (state machine, one prepare-run path, button function, language hook).
8. Step fusion (P6) as a separate project.

## 7. Implementation

### 7.1 Files

| file | content |
|---|---|
| `common/interpreter/Interpreter.ts` | the only state machine (`state`), start/pause/step/stop, program pointer, actions |
| `RunLoop.ts` (was `LoadController`) | timer, time budget per tick, adaptive batch size |
| `Scheduler.ts` | ready list, blocked threads, speed limits, start of programs |
| `Thread.ts` | stack, frames, run loop, block/unblock, single steps, try/catch/finally, console statements |
| `Frame.ts`, `Handler.ts`, `ThreadState.ts` | one method call; try statements, locks, ... it is in; thread states and `RunResult` |
| `ControlButtons.ts` | pure function: which buttons are active |
| `LanguageRuntime.ts` | hook for the runtime library of a language |
| `java/runtime/JavaThread.ts` | helpers for generated code (exceptions, casts, arrays, toString, synchronized) |
| `java/runtime/JavaRuntime.ts` | implements `LanguageRuntime`: actors, timers, World/PApplet, code reached assertions |
| `java/runtime/system/javalang/Monitor.ts` | lock and wait set of an object |
| `java/codegenerator/Helpers.ts` | names of the `JavaThread` methods in generated code, checked by the type system |

### 7.2 Differences from the plan

* **Position of calls**: `stepIndex - 1` isn't enough, because callbacks may run while a step is still being executed.
  Each frame stores the index of the step started last (`lastStepIndex`). This costs nothing measurable.
* **`@Fullspeed`** is a handler like a lock, not a flag on the frame: `return` and exceptions release it the same way.
* **Handlers for TypeScript code**: `assertThrows` uses a `NativeHandler`. `JavaSynchronousRunner` doesn't need one any
  more, it sets `thread.onUncaughtException`.
* **`try` has a step of its own.** Before, it shared a step with the first statement of the block, so exceptions of this
  statement were reported in the line with `try`.
* **`ExceptionTree` is gone**: catch blocks ask the exception (`isInstanceOf`).
* **Console statements** run even if the paused thread sleeps or waits (`Thread.pushReplProgram`), and an exception in
  a statement doesn't end the paused program any more.
* **The timer only runs while a program runs**, and its first tick comes at once.

### 7.3 Further bugs which were found and fixed

* `catch (RuntimeException e)` didn't catch exceptions of classes declared in the program, e.g.
  `class MyException extends RuntimeException` (`ExceptionTree` was built before the types were resolved).
* `instanceof`, casts and `catch` didn't know the supertypes of nested classes.
* `synchronized (getLock())` evaluated the lock expression twice; `static synchronized` methods crashed;
  `synchronized (null)` was an internal error.
* `assertThrows` returned a wrong value if the exception came from a method with local variables.
* `int[] row = matrix[i]` threw an IndexOutOfBoundsException if the element was `null`.
* After "step into" at the start of a program, the first breakpoint was ignored.
* "Step over" a statement with `Thread.sleep` let the program run on.
* The pause button had no effect while the only thread was in `Thread.sleep` or `wait`.
* After an error in a database query which the program had caught, the thread never continued. Errors of `HttpClient`
  couldn't be caught at all.
* `exitStatus` and `exception` of the last run were reported again after the next one (embedded IDE).
* Endless recursion filled the memory until the page froze (after about 7 s). Now `Thread.pushProgram` throws a
  `StackOverflowError` when 1,000,000 calls are nested. It extends `Throwable` directly: a library class `Error` would
  forbid programs to declare a class with this name. Stack traces are shortened to the 40 innermost and the 10 outermost
  calls.
* `new int[2][]` created empty arrays instead of `null` elements.
* `ListInterface.quicksortIterative` was never called and didn't work, it has been deleted.
* `JavaField` imported `JavaClass` and closed an import cycle of the type classes, so it mattered which module was
  imported first. Now any module can be imported first.

### 7.4 Results

Production bundles in Edge, best of 9 runs, programs of appendix A:

| program | before | after | |
|---|---:|---:|---:|
| `loop` | 497 ms | 512 ms | 103 % |
| `fib` | 23 ms | 17 ms | 73 % |
| `instanceCalls` | 157 ms | 135 ms | 86 % |
| `newObjects` | 109 ms | 97 ms | 89 % |
| `bubbleSort` | 63 ms | 60 ms | 95 % |
| `tryCatch` | 101 ms | 116 ms | 115 % (4 instead of 3 steps per iteration, see 7.2) |
| `arrayList` | 116 ms | 79 ms | 68 % |
| `virtualCalls` | 135 ms | 125 ms | 92 % |
| `synchronizedCalls` | 75 ms | 57 ms | 76 % |
| `stringConcat` | 19 ms | 18 ms | 94 % |

* Waiting (`SystemTools.pause`, 2 s): all timer ticks together take 2.2 ms; before, each one took 26 ms.
* A method call in progress needs about 75 instead of 110 bytes.
* Tests are faster, too: in vitest, the programs need 27-86 % of the time (`npm run benchmark`).

### 7.5 Left open

* ~~P6 (step fusion)~~: done, see [step_fusion.md](step_fusion.md).
* Still as before: an uncaught exception in any thread ends the whole program; `SystemTools.pause` in an `act` method
  doesn't keep the next `act` call from starting.

## Appendix A: benchmark programs

```java
// loop
long sum = 0;
for (int i = 0; i < 20000000; i++) { sum += i; }
println(sum);

// fib
println(fib(27));
int fib(int n) { if (n < 2) return n; return fib(n - 1) + fib(n - 2); }

// instanceCalls
class Counter { int value; void inc() { value++; } int get() { return value; } }
Counter c = new Counter();
for (int i = 0; i < 3000000; i++) { c.inc(); }
println(c.get());

// newObjects
class P { int x; int y; P(int x, int y) { this.x = x; this.y = y; } }
long s = 0;
for (int i = 0; i < 1000000; i++) { P p = new P(i, i + 1); s += p.y - p.x; }
println(s);

// bubbleSort
int n = 2000;
int[] a = new int[n];
for (int i = 0; i < n; i++) a[i] = (i * 7919) % n;
for (int i = 0; i < n - 1; i++)
   for (int j = 0; j < n - 1 - i; j++)
      if (a[j] > a[j + 1]) { int h = a[j]; a[j] = a[j + 1]; a[j + 1] = h; }
println(a[0] + " " + a[n - 1]);

// tryCatch
long s = 0;
for (int i = 0; i < 3000000; i++) { try { s += i; } catch (Exception e) { s = 0; } }
println(s);

// arrayList
ArrayList<Integer> list = new ArrayList<>();
for (int i = 0; i < 1000000; i++) list.add(i);
long s = 0;
for (int i = 0; i < list.size(); i++) s += list.get(i);
println(s);

// virtualCalls (the name Shape is taken by the API)
Fig[] shapes = new Fig[100];
for (int i = 0; i < 100; i++) { if (i % 2 == 0) shapes[i] = new Sq(i); else shapes[i] = new Ci(i); }
double total = 0;
for (int k = 0; k < 20000; k++) for (int i = 0; i < 100; i++) total += shapes[i].area();
println(total);
interface Fig { double area(); }
class Sq implements Fig { double a; Sq(double a) { this.a = a; } public double area() { return a * a; } }
class Ci implements Fig { double r; Ci(double r) { this.r = r; } public double area() { return 3.14 * r * r; } }

// synchronizedCalls
class Acc { int v; synchronized void add(int x) { v += x; } }
Acc acc = new Acc();
for (int i = 0; i < 1000000; i++) acc.add(1);
println(acc.v);

// stringConcat
String s = "";
int count = 0;
for (int i = 0; i < 300000; i++) { s = "a" + i + "b"; count += s.length(); }
println(count);
```

How the numbers were taken:

* Each program was compiled with `JavaCompiler` (all libraries of `JavaLibraryManager`).
* A new `Interpreter(new StoreOutputPrintManager())` ran it: `setExecutable`, `start()`, then
  `scheduler.run(100000)` until the state is no longer `running` or `nothingMoreToDo` is returned.
* Each program ran 4 times on the same executable; the first run counts as cold, the best of the other 3 as warm.
* Steps: `scheduler.stepCountSinceStartOfProgram`.
* Profile: `node:inspector` `Profiler`, 50 µs sampling interval, self time aggregated by function and file.
* Busy wait: `interpreter.timerFunction(33)` was called 6 times, 33 ms apart, while the program was in
  `SystemTools.pause(3000)` or `Thread.sleep(3000)`.

## Appendix B: probe programs (future regression tests)

Expected output as in Java. Each block was a `/**::` test with `expectedOutput`.

```java
// E1: expected "outer"
try {
   try { throw new RuntimeException("a"); }
   catch (ArithmeticException e) { println("inner"); }
} catch (RuntimeException e) { println("outer"); }

// E2: expected "start\nfinally\ncaught 5\nafter\n"
new P1().m();
class P1 {
   void m() {
      int x = 5;
      try {
         println("start");
         try { throw new RuntimeException("a"); } finally { println("finally"); }
      } catch (RuntimeException e) { println("caught " + x); }
      println("after");
   }
}

// E3: expected "finally\n1\n"
println(f());
int f() { try { return 1; } finally { println("finally"); } }

// E4: expected "outer caught\n" (the same with continue instead of break)
try {
   for (int i = 0; i < 3; i++) {
      try { if (i == 1) break; } catch (RuntimeException e) { println("inner caught"); }
   }
   throw new RuntimeException("x");
} catch (RuntimeException e) { println("outer caught"); }

// E5: expected "start\ncatch\nfinally\nouter\n"
try {
   println("start");
   try { throw new RuntimeException("a"); }
   catch (RuntimeException e) { println("catch"); throw new RuntimeException("b"); }
   finally { println("finally"); }
} catch (RuntimeException e) { println("outer"); }

// E6: expected "finally" before the stack trace
try { throw new RuntimeException("uncaught"); } finally { println("finally"); }

// E7: expected "npe\n"
int[] a = null;
try { println(a[0]); } catch (NullPointerException e) { println("npe"); }

// T3: expected "main\n"
println(Thread.currentThread().getName());

// T4: expected to compile
Thread.State s = Thread.State.TERMINATED;

// T5: expected "joined\n"
Thread t = new Thread();
t.start();
t.join();
println("joined");

// T6: expected "got lock\n"
Object lock = new Object();
for (int i = 0; i < 2; i++) { synchronized (lock) { if (i == 0) break; } }
Thread t = new Thread(() -> { synchronized (lock) { println("got lock"); } });
t.start();

// T7: expected "0\n"
public class Main { public static void main(String[] args) { println(args.length); } }
```

Checked from TypeScript:

* **T1**: run `class A { @Fullspeed int f() { return 1; } }` with three calls of `a.f()`. Keep a reference to the
  main thread (`scheduler.getCurrentThread()` after `start()`); its `fullspeedCounter` must be 0 at the end.
* **T2**: `obj._mj$setSpeed$void$int(thread, undefined, 5)` must set `maxStepsPerSecond` to 5.
* **T8**: for `println("a"); println("b");`, call `interpreter.executeOneStep(true)` repeatedly and run the scheduler
  in between. After the program has ended, the state must be `stopped`, and `start()` must print `a`, `b` again.
* **L1**: while the program is in `SystemTools.pause(3000)`, `interpreter.timerFunction(33)` must return within about
  1 ms.

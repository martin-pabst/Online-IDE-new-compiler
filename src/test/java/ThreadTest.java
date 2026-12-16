/**::
 * Test Threads
 */

class Adder {
    int sum = 0;
    int completedThreads = 0;
}

Adder adder = new Adder();

for(int n = 0; n < 10; n++){

   Thread t = new Thread(new Runnable(){
      void run(){
         for(int i = 0; i < 10; i++){
            adder.sum += n*i;
         }
         adder.completedThreads++;
         if(adder.completedThreads == 10){
            assertEquals(2025, adder.sum, "Threads are not working");
            assertCodeReached("Threads are not working");
         }
      }
   });

   t.start();
}



/**::
 * Name of the main thread
 * { "expectedOutput": "main\n" }
 */
println(Thread.currentThread().getName());

/**::
 * Names of threads
 * { "expectedOutput": "a\nb\nc\n" }
 */
Thread t = new Thread(() -> { println(Thread.currentThread().getName()); }, "a");
t.start();
t.join();
t = new Thread("b");
println(t.getName());
t.setName("c");
println(t.getName());

/**::
 * Thread.State has the constants of java
 * { "expectedOutput": "NEW\nRUNNABLE\nWAITING\nTERMINATED\ntrue\n" }
 */
Object lock = new Object();
Thread t = new Thread(() -> { synchronized (lock) { lock.wait(); } });
println(t.getState());
println(Thread.currentThread().getState());
t.start();
while (t.getState() == Thread.State.RUNNABLE) { }
println(t.getState());
synchronized (lock) { lock.notify(); }
t.join();
println(t.getState());
println(t.getState() == Thread.State.TERMINATED && Thread.State.BLOCKED != Thread.State.TIMED_WAITING);

/**::
 * join on a thread without anything to do
 * { "expectedOutput": "joined\n" }
 */
Thread t = new Thread();
t.start();
t.join();
println("joined");

/**::
 * break out of a synchronized block releases the lock
 * { "expectedOutput": "got lock\n" }
 */
Object lock = new Object();
for (int i = 0; i < 2; i++) { synchronized (lock) { if (i == 0) break; } }
Thread t = new Thread(() -> { synchronized (lock) { println("got lock"); } });
t.start();

/**::
 * return, continue and exceptions release the locks of synchronized blocks and methods
 * { "expectedOutput": "caught\n5\nother thread: 3\n" }
 */
class Account {
   int value = 0;
   synchronized int inc() { value++; return value; }
   synchronized void fail() { value++; synchronized (this) { throw new RuntimeException("a"); } }
   int find(int[] a) { for (int x : a) { synchronized (this) { if (x < 5) continue; return x; } } return -1; }
}
Account account = new Account();
account.inc();
try { account.fail(); } catch (RuntimeException e) { println("caught"); }
println(account.find(new int[]{1, 2, 5, 6}));
Thread t = new Thread(() -> { println("other thread: " + account.inc()); });
t.start();

/**::
 * finally blocks and synchronized blocks inside each other
 * { "expectedOutput": "finally1\nfinally2\n1\nfree\n" }
 */
Object lock = new Object();
int f() {
   try {
      synchronized (lock) {
         try { return 1; } finally { println("finally1"); }
      }
   } finally { println("finally2"); }
}
println(f());
Thread t = new Thread(() -> { synchronized (lock) { println("free"); } });
t.start();

/**::
 * lock object of a synchronized block is evaluated only once
 * { "expectedOutput": "evaluated\nok\nfree\n" }
 */
Object a = new Object();
Object b = new Object();
Object current = a;
Object getLock() { println("evaluated"); return current; }
synchronized (getLock()) { current = b; }
println("ok");
Thread t = new Thread(() -> { synchronized (a) { println("free"); } });
t.start();

/**::
 * synchronized block with null
 * { "expectedOutput": "npe" }
 */
Object lock = null;
try { synchronized (lock) { print("not reached"); } } catch (NullPointerException e) { print("npe"); }

/**::
 * static synchronized methods
 * { "expectedOutput": "20" }
 */
class Counter {
   static int value = 0;
   static synchronized void inc() { int old = value; for (int i = 0; i < 5; i++) { } value = old + 1; }
}
Thread[] threads = new Thread[4];
for (int i = 0; i < 4; i++) {
   threads[i] = new Thread(() -> { for (int k = 0; k < 5; k++) Counter.inc(); });
   threads[i].start();
}
for (Thread t : threads) t.join();
print(Counter.value);

/**::
 * synchronized methods exclude each other
 * { "expectedOutput": "400" }
 */
class Counter {
   int value = 0;
   synchronized void inc() { int old = value; for (int i = 0; i < 3; i++) { } value = old + 1; }
}
Counter c = new Counter();
Thread[] threads = new Thread[8];
for (int i = 0; i < 8; i++) {
   threads[i] = new Thread(() -> { for (int k = 0; k < 50; k++) c.inc(); });
   threads[i].start();
}
for (Thread t : threads) t.join();
print(c.value);

/**::
 * producer and consumer with wait and notifyAll
 * { "expectedOutput": "45" }
 */
class Buffer {
   int value;
   boolean full = false;
   synchronized void put(int v) { while (full) wait(); value = v; full = true; notifyAll(); }
   synchronized int take() { while (!full) wait(); full = false; notifyAll(); return value; }
}
Buffer buffer = new Buffer();
int sum = 0;
Thread producer = new Thread(() -> { for (int i = 0; i < 10; i++) buffer.put(i); });
Thread consumer = new Thread(() -> { for (int i = 0; i < 10; i++) sum += buffer.take(); });
producer.start();
consumer.start();
producer.join();
consumer.join();
print(sum);

/**::
 * wait inside nested synchronized blocks releases the lock completely and gets it back
 * { "expectedOutput": "notified\nwoken up\nfree\n" }
 */
Object lock = new Object();
Thread t = new Thread(() -> {
   synchronized (lock) {
      synchronized (lock) { lock.wait(); println("woken up"); }
   }
});
t.start();
while (t.getState() != Thread.State.WAITING) { }
synchronized (lock) { lock.notify(); println("notified"); }
t.join();
synchronized (lock) { println("free"); }

/**::
 * wait and notify without lock
 * { "expectedOutput": "wait\nnotify\nnotifyAll\n" }
 */
Object lock = new Object();
try { lock.wait(); } catch (IllegalMonitorStateException e) { println("wait"); }
try { lock.notify(); } catch (IllegalMonitorStateException e) { println("notify"); }
try { lock.notifyAll(); } catch (IllegalMonitorStateException e) { println("notifyAll"); }

/**::
 * Semaphore
 * { "expectedOutput": "acquired 0\nreleased\nthread 1\n" }
 */
Semaphore s = new Semaphore(1);
s.acquire();
println("acquired " + s.availablePermits());
Thread t = new Thread(() -> { s.acquire(); print("thread "); s.release(); println(s.availablePermits()); });
t.start();
while (t.getState() != Thread.State.WAITING) { }
println("released");
s.release();
t.join();

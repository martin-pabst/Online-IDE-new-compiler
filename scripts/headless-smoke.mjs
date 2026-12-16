// Smoke test for the headless Java API: compile and run an NRW program in
// plain Node, no jsdom, no test runner. Build first (the module is imported
// from dist-headless/), then: node scripts/headless-smoke.mjs

const { runJava } = await import(new URL("../dist-headless/index.js", import.meta.url).href);

const src = `
Queue<String> q = new Queue<String>();
q.enqueue("A");
q.enqueue("B");
System.out.println(q.front());
q.dequeue();
System.out.println(q.toString());
`;

const r = await runJava(src, { maxSteps: 100000 });

console.log("status:", r.status);
console.log("compileErrors:", JSON.stringify(r.compileErrors));
console.log("output:", JSON.stringify(r.output));
console.log("steps:", r.steps);
console.log("ops:", JSON.stringify(r.ops));

if (r.status !== "ok" || !r.output.includes("A")) {
  process.exitCode = 1;
  console.log(
    "SMOKE FAIL: " +
      JSON.stringify({
        status: r.status,
        exception: r.exception,
        compileErrors: r.compileErrors,
        output: r.output,
      }),
  );
} else {
  console.log("SMOKE OK");
}

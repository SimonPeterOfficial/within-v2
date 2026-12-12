// Test/tooling-only loader: make `server-only` resolve to an empty module.
// Used by scripts/windows-node-preload.mjs for node --test / tsx scripts.
// It does not affect Next.js/React runtime resolution for the app.

export function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return {
      url: "file:///within-test-server-only-stub",
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}

export function load(url, context, nextLoad) {
  if (url === "file:///within-test-server-only-stub") {
    return {
      format: "module",
      source: "export {};\n",
      shortCircuit: true,
    };
  }
  return nextLoad(url, context);
}

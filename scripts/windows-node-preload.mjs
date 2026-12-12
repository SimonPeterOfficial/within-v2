// tsx and Drizzle Kit use os.userInfo() to name temporary folders on Windows
// when process.geteuid() is unavailable. Some managed shells reject that OS
// lookup with uv_os_get_passwd ENOMEM. The process UID is used only as a
// temporary-folder namespace; Windows per-user TEMP path still isolates it.
if (process.platform === "win32" && typeof process.geteuid !== "function") {
  Object.defineProperty(process, "geteuid", {
    configurable: true,
    value: () => 0,
  });
}

import { createRequire, register } from "node:module";

// React's `server-only` package throws when imported outside the
// react-server condition. Node test/tooling scripts (tsx, node --test)
// import server-side modules directly and need this marker to be a no-op.
// This does NOT weaken application runtime protection: Next.js/React resolve
// the real package in app/server bundles; only scripts that opt into this
// preload are affected.
register("./test-server-only-stub-loader.mjs", import.meta.url);

// Also patch CJS require() because tsx may load some modules through CJS.
const require = createRequire(import.meta.url);
const Module = require("module");
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (
    request === "server-only" ||
    request.endsWith("server-only/index.js") ||
    request.endsWith("server-only\\index.js")
  ) {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};
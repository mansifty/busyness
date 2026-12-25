import { existsSync, readdirSync, rmSync, cpSync, mkdirSync } from "node:fs";

if (existsSync("public")) {
  for (const file of readdirSync("public")) {
    if (file.startsWith("app.") || file.startsWith("chunk-")) {
      rmSync(`public/${file}`, { force: true });
    }
  }
}

const result = await Bun.build({
  entrypoints: ["./src/main.tsx"],
  outdir: "./public",
  target: "browser",
  minify: true,
  sourcemap: "none",
  naming: {
    entry: "app.[ext]",
    chunk: "chunk-[hash].[ext]",
    asset: "[name]-[hash].[ext]",
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
});

if (!result.success) {
  console.error("Build failed:");
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

if (existsSync("static")) {
  mkdirSync("public", { recursive: true });
  for (const file of readdirSync("static")) {
    cpSync(`static/${file}`, `public/${file}`, { recursive: true, force: true });
  }
}

console.log("Built Busyness frontend:");
for (const output of result.outputs) {
  console.log("  " + output.path.replace(process.cwd() + "/", "") + "  " + (output.size / 1024).toFixed(1) + " KB");
}

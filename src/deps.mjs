import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative, extname } from "node:path";

const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "out", ".next", ".nuxt",
  "vendor", "__pycache__", ".venv", "venv", "coverage", ".cache",
]);
const CODE_EXTS = new Set([
  ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts",
  ".py", ".rb", ".go", ".php", ".vue", ".svelte",
]);
const MAX_FILE_BYTES = 512 * 1024;
const MAX_FILES = 4000;

/** Parse package.json, requirements.txt, go.mod, Cargo.toml and Gemfile in `root`. */
export async function readDependencies(root) {
  const deps = new Map();
  const add = (name, version, source) => {
    if (!name || deps.has(name)) return;
    deps.set(name, { name, version: version || "*", source, usedIn: [] });
  };

  try {
    const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      for (const [name, version] of Object.entries(pkg[field] || {})) {
        add(name, String(version), "package.json");
      }
    }
  } catch { /* no package.json */ }

  try {
    const req = await readFile(join(root, "requirements.txt"), "utf8");
    for (const line of req.split(/\r?\n/)) {
      const clean = line.split("#")[0].trim();
      if (!clean || clean.startsWith("-")) continue;
      const m = clean.match(/^([A-Za-z0-9_.\-]+)\s*(?:\[[^\]]*\])?\s*(.*)$/);
      if (m) add(m[1], m[2] || "*", "requirements.txt");
    }
  } catch { /* no requirements.txt */ }

  try {
    const gomod = await readFile(join(root, "go.mod"), "utf8");
    for (const line of gomod.split(/\r?\n/)) {
      const m = line.trim().match(/^(?:require\s+)?([\w.\-\/]+\.[a-z]{2,}[\w.\-\/]*)\s+(v[\w.\-+]+)/);
      if (m && !line.includes("// indirect")) add(m[1], m[2], "go.mod");
    }
  } catch { /* no go.mod */ }

  try {
    const cargo = await readFile(join(root, "Cargo.toml"), "utf8");
    let inDeps = false;
    for (const line of cargo.split(/\r?\n/)) {
      const t = line.trim();
      if (t.startsWith("[")) { inDeps = /^\[(dev-|build-)?dependencies\]/.test(t); continue; }
      if (!inDeps) continue;
      const m = t.match(/^([A-Za-z0-9_\-]+)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/);
      if (m) add(m[1], m[2] || m[3] || "*", "Cargo.toml");
    }
  } catch { /* no Cargo.toml */ }

  try {
    const gemfile = await readFile(join(root, "Gemfile"), "utf8");
    for (const line of gemfile.split(/\r?\n/)) {
      const m = line.trim().match(/^gem\s+['"]([\w\-]+)['"](?:\s*,\s*['"]([^'"]+)['"])?/);
      if (m) add(m[1], m[2] || "*", "Gemfile");
    }
  } catch { /* no Gemfile */ }

  return [...deps.values()];
}

function packageRoot(specifier) {
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.slice(0, 2).join("/");
  }
  return specifier.split("/")[0];
}

const IMPORT_PATTERNS = [
  /(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/g,
  /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /^\s*import\s+['"]([^'"]+)['"]/gm,
  /^\s*(?:from|import)\s+([A-Za-z_][\w.]*)/gm,
];

async function walk(dir, root, out) {
  if (out.length >= MAX_FILES) return;
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (out.length >= MAX_FILES) return;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
        await walk(full, root, out);
      }
    } else if (entry.isFile() && CODE_EXTS.has(extname(entry.name))) {
      out.push(full);
    }
  }
}

/** Attach `usedIn` file lists to each dependency by scanning import statements. */
export async function scanUsage(root, deps) {
  const byName = new Map();
  for (const dep of deps) {
    byName.set(dep.name, dep);
    byName.set(dep.name.replace(/-/g, "_"), dep);
    byName.set(dep.name.replace(/_/g, "-"), dep);
  }
  const files = [];
  await walk(root, root, files);

  for (const file of files) {
    let text;
    try {
      const info = await stat(file);
      if (info.size > MAX_FILE_BYTES) continue;
      text = await readFile(file, "utf8");
    } catch {
      continue;
    }
    const seen = new Set();
    for (const pattern of IMPORT_PATTERNS) {
      pattern.lastIndex = 0;
      let m;
      while ((m = pattern.exec(text)) !== null) {
        const spec = m[1];
        if (!spec || spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("node:")) continue;
        const dep = byName.get(packageRoot(spec)) || byName.get(spec.split(".")[0]);
        if (dep && !seen.has(dep.name)) {
          seen.add(dep.name);
          dep.usedIn.push(relative(root, file));
        }
      }
    }
  }
  for (const dep of deps) dep.usedIn.sort();
  return deps;
}

import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Project } from "../package-manager/index.ts";

const sdk = ["core", "drawing", "network", "ui"].map(name => fileURLToPath(new URL(`../${name}`, import.meta.url)));

function snapshot(projects: Project[]) {
    const seen = new Set<string>();
    const files: string[] = [];
    function scan(file: string, all = false) {
        const stat = lstatSync(file, { bigint: true, throwIfNoEntry: false });
        if (!stat || seen.has(file)) return;
        seen.add(file);
        if (stat.isDirectory()) {
            for (const name of readdirSync(file).sort()) {
                const child = join(file, name);
                if (name.startsWith(".") || name === "node_modules" || name === "dist" ||
                    projects.some(p => p.outDir === child)) continue;
                scan(child, all || name === "assets");
            }
        } else if (all || /(?:\.ts|Weld\.toml|Weld\.lock)$/.test(file)) {
            files.push(`${file}:${stat.mtimeNs}:${stat.size}`);
        }
    }
    const visited = new Set<string>();
    function visit(p: Project) {
        if (visited.has(p.dir)) return;
        visited.add(p.dir);
        scan(p.dir);
        for (const dep of Object.values(p.dependencies)) visit(dep);
    }
    scan("Weld.toml");
    scan("Weld.lock");
    for (const p of projects) visit(p);
    for (const dir of sdk) scan(dir);
    return files.join("\n");
}

// Use polling so newly created files and editor rename-on-save work on all platforms.
export function watch(resolve: () => Project[], run: (projects: Project[]) => void, report: (error: unknown) => void) {
    let projects: Project[] = [];
    let previous: string | undefined;
    let retryAt = 0;
    let lastFailure = "";
    function tick() {
        let resolved = false;
        try {
            if (previous !== undefined && previous === snapshot(projects) && (!retryAt || Date.now() < retryAt)) return;
            retryAt = 0;
            previous = snapshot(projects);
            projects = resolve();
            resolved = true;
            previous = snapshot(projects);
            run(projects);
            lastFailure = "";
        } catch (error) {
            if (String(error) !== lastFailure) report(error);
            lastFailure = String(error);
            // Missing dependency roots may not be in the old graph.
            if (!resolved) retryAt = Date.now() + 2000;
        }
    }
    tick();
    console.log("Watching for changes (Ctrl+C to stop)");
    const timer = setInterval(tick, 400);
    return () => clearInterval(timer);
}

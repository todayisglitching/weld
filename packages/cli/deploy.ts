import { createHash } from "node:crypto";
import { accessSync, constants, cpSync, lstatSync, mkdirSync, mkdtempSync,
    readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import type { Project } from "../package-manager/index.ts";

export function addonsPath(project?: Project, override?: string) {
    const dir = override ?? process.env.FORGE_ADDONS_DIR ?? project?.addonsDir;
    if (!dir) return;
    const root = realpathSync(dir);
    if (!lstatSync(root).isDirectory()) throw Error(`Expected an addons directory at ${root}`);
    accessSync(root, constants.W_OK);
    return root;
}

// Digest names and bytes, including empty directories. Never follow symbolic links.
function fingerprint(root: string) {
    const hash = createHash("sha256");
    function visit(file: string) {
        const stat = lstatSync(file);
        hash.update(JSON.stringify(relative(root, file)));
        if (stat.isDirectory()) {
            hash.update("dir");
            for (const name of readdirSync(file).sort()) visit(join(file, name));
        } else if (stat.isFile()) {
            hash.update(createHash("sha256").update(readFileSync(file)).digest());
        } else throw Error(`Cannot deploy links or special files: ${file}`);
    }
    visit(root);
    return hash.digest("hex");
}

export function deploy(project: Project, output: string, root: string) {
    const dest = join(root, project.name);
    const from = realpathSync(output);
    for (const [a, b] of [[from, dest], [dest, from], [dest, realpathSync(project.dir)]]) {
        if (a === b || b.startsWith(a + sep)) throw Error(`Overlapping deployment paths: ${a} and ${b}`);
    }
    const records = resolve(project.dir, ".forge", "deployed");
    const record = join(records, createHash("sha256").update(dest).digest("hex"));
    const next = fingerprint(from);
    const exists = lstatSync(dest, { throwIfNoEntry: false });
    if (exists) {
        const warning = `Refusing to overwrite unmanaged or edited addon ${dest}. Move it aside first.`;
        if (!exists.isDirectory() || !lstatSync(record, { throwIfNoEntry: false })?.isFile()) throw Error(warning);
        const current = fingerprint(dest);
        if (readFileSync(record, "utf8") !== current) throw Error(warning);
        if (next === current) return;
    }

    mkdirSync(records, { recursive: true });
    const staging = mkdtempSync(join(root, ".forge-"));
    const backup = join(staging, "previous");
    const fresh = join(staging, "fresh");
    try {
        cpSync(from, fresh, { recursive: true });
        if (fingerprint(fresh) !== next) throw Error("Build changed while deploying. Retry.");
        if (exists) renameSync(dest, backup);
        try {
            renameSync(fresh, dest);
        } catch (error) {
            if (exists) renameSync(backup, dest);
            throw error;
        }
        writeFileSync(record, next);
        if (exists) rmSync(backup, { recursive: true });
    } finally {
        // Keep a backup for manual recovery if rollback itself failed.
        if (!lstatSync(backup, { throwIfNoEntry: false })) rmSync(staging, { recursive: true });
    }
    console.log(`Deployed ${dest}`);
}

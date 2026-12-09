/**
 * Downloads the pyodide packages (wheels) of the python libraries the IDE offers (see
 * src/compiler/python/libraries/PythonLibraries.ts) into src/compiler/python/pyodide-packages, so that the IDE
 * never loads them from pyodide's CDN.
 *
 * Run it after changing the libraries in PythonLibraries.ts or after updating the npm package pyodide:
 *
 *     node src/development/DownloadPyodidePackages.js
 *
 * It takes the package names from the "packages" arrays in PythonLibraries.ts, adds their dependencies according
 * to node_modules/pyodide/pyodide-lock.json, downloads missing files from the CDN of the installed pyodide
 * version, checks their sha256 hashes and deletes files which are no longer needed (e.g. older versions).
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '../..');
const targetFolder = path.join(root, 'src/compiler/python/pyodide-packages');
const librariesFile = path.join(root, 'src/compiler/python/libraries/PythonLibraries.ts');
const pyodideFolder = path.join(root, 'node_modules/pyodide');

const version = JSON.parse(fs.readFileSync(path.join(pyodideFolder, 'package.json'), 'utf8')).version;
const lock = JSON.parse(fs.readFileSync(path.join(pyodideFolder, 'pyodide-lock.json'), 'utf8'));
const cdnUrl = `https://cdn.jsdelivr.net/pyodide/v${version}/full/`;

// package names in PythonLibraries.ts, e.g. packages: ["numpy"]
const librariesSource = fs.readFileSync(librariesFile, 'utf8');
const rootPackages = [];
for (const match of librariesSource.matchAll(/\bpackages\s*:\s*\[([^\]]*)\]/g)) {
    for (const name of match[1].matchAll(/["']([^"']+)["']/g)) rootPackages.push(name[1]);
}
if (rootPackages.length == 0) {
    console.error(`No packages found in ${librariesFile}.`);
    process.exit(1);
}

// dependency closure
const needed = new Map();
const visit = (name) => {
    const normalizedName = name.toLowerCase().replace(/_/g, '-');
    if (needed.has(normalizedName)) return;
    const entry = lock.packages[normalizedName];
    if (!entry) throw new Error(`Package ${name} isn't part of pyodide ${version}.`);
    needed.set(normalizedName, entry);
    entry.depends.forEach(visit);
}
rootPackages.forEach(visit);

fs.mkdirSync(targetFolder, { recursive: true });
const neededFiles = new Set([...needed.values()].map(entry => entry.file_name));

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

for (const file of fs.readdirSync(targetFolder)) {
    if (/\.(whl|zip)$/.test(file) && !neededFiles.has(file)) {
        fs.rmSync(path.join(targetFolder, file));
        console.log(`Deleted ${file}`);
    }
}

let downloaded = 0;
for (const entry of [...needed.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(targetFolder, entry.file_name);
    if (fs.existsSync(file) && sha256(file) == entry.sha256) continue;
    const response = await fetch(cdnUrl + entry.file_name);
    if (!response.ok) throw new Error(`Download of ${cdnUrl + entry.file_name} failed: ${response.status} ${response.statusText}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    if (hash != entry.sha256) throw new Error(`${entry.file_name}: sha256 hash doesn't match pyodide-lock.json.`);
    fs.writeFileSync(file, bytes);
    downloaded++;
    console.log(`Downloaded ${entry.file_name} (${(bytes.length / 1024 / 1024).toFixed(1)} MB)`);
}

const totalBytes = [...neededFiles].reduce((sum, file) => sum + fs.statSync(path.join(targetFolder, file)).size, 0);
console.log(`pyodide ${version}: ${neededFiles.size} packages (${(totalBytes / 1024 / 1024).toFixed(1)} MB) in ${path.relative(root, targetFolder)}, ${downloaded} downloaded.`);

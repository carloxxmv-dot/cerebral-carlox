import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
const forbidden = [
  /(?:\/Users\/|\/Volumes\/)[^\s"']+/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:postgres(?:ql)?:\/\/)[^\s"']+/i,
  /(?:sk-[a-zA-Z0-9]{28,}|ghp_[a-zA-Z0-9]{25,}|github_pat_[a-zA-Z0-9_]{30,})/,
];
let files = 0,
  failures = 0;
async function scan(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await scan(file);
    else if (/\.(?:[cm]?[jt]sx?|css|json)$/.test(file)) {
      const value = await readFile(file, "utf8");
      files++;
      if (forbidden.some((p) => p.test(value))) {
        console.error(`Revisar contenido no permitido: ${file}`);
        failures++;
      }
    }
  }
}
await scan("src");
if (failures) process.exitCode = 1;
else
  console.log(
    `Auditoría de fuente: ${files} archivos, sin coincidencias privadas conocidas. Revisar también el diff antes de publicar.`,
  );

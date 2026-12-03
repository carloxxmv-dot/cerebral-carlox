import { cp, mkdir } from "node:fs/promises";
import path from "node:path";
const root = process.cwd();
const copy = (from, to) =>
  cp(path.join(root, from), path.join(root, to), { recursive: true });
await mkdir(path.join(root, "public/excalidraw"), { recursive: true });
await copy(
  "node_modules/@excalidraw/excalidraw/dist/prod/fonts",
  "public/excalidraw/fonts",
);
await mkdir(path.join(root, "public/pdfjs"), { recursive: true });
await copy(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "public/pdfjs/pdf.worker.min.mjs",
);
await copy("node_modules/pdfjs-dist/LICENSE", "public/pdfjs/LICENSE");
for (const directory of ["cmaps", "standard_fonts", "wasm"])
  await copy(
    `node_modules/pdfjs-dist/${directory}`,
    `public/pdfjs/${directory}`,
  );

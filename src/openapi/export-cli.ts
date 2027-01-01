import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildOpenApiDocument } from "./document.js";

const target = process.argv[2] ?? "openapi/openapi.json";
const document = await buildOpenApiDocument();

await mkdir(path.dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(document, null, 2)}\n`, "utf8");
console.log(`OpenAPI document written to ${target}`);

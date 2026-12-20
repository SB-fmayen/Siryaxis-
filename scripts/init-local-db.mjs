import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

const envFile = new URL("../.env", import.meta.url);
const contents = [
  "NODE_ENV=development",
  "PORT=3001",
  "DB_PORT=5432",
  `DB_OWNER_PASSWORD=${randomBytes(32).toString("hex")}`,
  `DB_APP_PASSWORD=${randomBytes(32).toString("hex")}`,
  "",
].join("\n");

try {
  writeFileSync(envFile, contents, { flag: "wx", mode: 0o600 });
  console.log("Archivo .env local creado.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.error("Ya existe .env. Conserva sus credenciales y revisa la configuración.");
  process.exitCode = 1;
}

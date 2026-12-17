// Opens the source vaults of the public Made in repositories (tools/sources/vault.jsonl in madeinkuwaitgate, madeinqatargate,
// madeinomangate, madeinegyptgate) with the private key kept here. Team use only: never publish the output.
//   node private-sources/open.mjs <vault.jsonl> [private.pem] > sources.json
import fs from "fs"; import path from "path"; import crypto from "crypto"; import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url));
const [vault, keyPath = path.join(here, "private.pem")] = process.argv.slice(2);
if (!vault) { console.error("usage: open.mjs <vault.jsonl> [private.pem]"); process.exit(2); }
const priv = crypto.createPrivateKey(fs.readFileSync(keyPath));
const out = [];
for (const l of fs.readFileSync(vault, "utf8").split("\n")) {
  if (!l.trim()) continue;
  const x = JSON.parse(l);
  const key = crypto.privateDecrypt({ key: priv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(x.ek, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(x.iv, "base64"));
  d.setAuthTag(Buffer.from(x.tag, "base64"));
  const items = JSON.parse(Buffer.concat([d.update(Buffer.from(x.ct, "base64")), d.final()]).toString("utf8"));
  for (const it of items) out.push(Object.assign({ sealed_at: x.at }, it));
}
process.stdout.write(JSON.stringify(out, null, 1) + "\n");
console.error(out.length + " row(s)");

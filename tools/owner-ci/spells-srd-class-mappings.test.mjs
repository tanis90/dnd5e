import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const PACK = "packs-json/spells.json";
const PAYLOAD = "build/artifact-files.json";
const EXPECTED_CLASSES = new Map([
  ["7UwUjJ6owIQkEPrs", { value: "paladin", flags: ["paladin"] }],
  ["WahI41a3goVUg0x1", { value: "sorcerer, wizard", flags: ["sorcerer", "wizard"] }],
  ["bnjXlk13ZRJuf5d0", { value: "wizard", flags: ["wizard"] }],
  ["NXWWWgHtWb7Nv21F", { value: "bard, wizard", flags: ["bard", "wizard"] }]
]);

const readJson = path => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const sha256 = value => createHash("sha256").update(value).digest("hex");
const docs = readJson(PACK);
const spells = docs.filter(doc => doc.type === "spell");

test("2014 spells stay on the stock SRD channel", () => {
  assert.equal(docs.length, 510, "spells pack must not gain expansion documents");
  assert.equal(spells.length, 319, "2014 stock pack must keep exactly 319 SRD spells");
  for (const spell of spells) {
    assert.equal(spell.system.source.custom, "", `${spell._id} has a custom source`);
    assert.equal(spell.system.source.book, "", `${spell._id} left the stock book channel`);
    assert.equal(spell.system.source.license, "CC-BY-4.0", `${spell._id} left the SRD license channel`);
    assert.equal(spell.system.source.rules, "2014", `${spell._id} left the 2014 rules channel`);
  }
});

test("the four former placeholders have matching class fields and automation flags", () => {
  for (const [id, expected] of EXPECTED_CLASSES) {
    const spell = spells.find(doc => doc._id === id);
    assert.ok(spell, `missing SRD spell ${id}`);
    assert.equal(spell.system.classes.value, expected.value, `${id} has the wrong system class mapping`);
    assert.deepEqual(
      spell.flags["arcane-dnd5e-2014-automation"].spellClasses,
      expected.flags,
      `${id} has inconsistent automation class flags`
    );
  }
  assert.deepEqual(spells.filter(spell => spell.system.classes?.value === "arcane-hidden"), []);
});

test("spells payload ledger and setHash match the pack bytes", () => {
  const payload = readJson(PAYLOAD);
  const bytes = readFileSync(join(ROOT, PACK));
  const record = payload.files.find(entry => entry.path === PACK);
  assert.ok(record, `payload is missing ${PACK}`);
  assert.equal(record.size, bytes.length);
  assert.equal(record.sha256, sha256(bytes));
  assert.equal(payload.fileCount, payload.files.length);
  assert.equal(payload.bytes, payload.files.reduce((sum, entry) => sum + entry.size, 0));

  const canonical = [...payload.files]
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map(entry => `${entry.path}\n${entry.size}\n${entry.sha256}\n`)
    .join("");
  assert.equal(payload.setHash, sha256(canonical));
});

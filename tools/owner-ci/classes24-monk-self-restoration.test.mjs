// 聚焦数据回归：2024 武僧 L10 的 Self-Restoration 条目。
//
// 背景：上游 5.3.x 的 monk.yml 在 L10 ItemGrant 里引用了 phbmnkSelfrestor，但
// classes24 包里没有这条文档，导致前端严格拒升 L10。本门同时守住三件事：
//   1. classes24 内所有 Item UUID 引用都能在同包解析（同类缺件不再静默放过）；
//   2. 源 YAML 是英文 SRD 正文 + 正确的 type/identifier/prerequisites，且不携带
//      臆造的 activities/effects；
//   3. packs-json / packs-index 派生面与源 YAML 结构一致，中文名/正文与 5E 不全书
//      的 SRD 5.2 文本一致，账本 size/sha256/setHash 自洽。
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import YAML from "js-yaml";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const PACK = "packs-json/classes24.json";
const INDEX = "packs-index/classes24.json";
const SOURCE = "packs/_source/classes24/monk/class-features/self-restoration.yml";
const CLASS_SOURCE = "packs/_source/classes24/monk/monk.yml";
const PAYLOAD = "build/artifact-files.json";

const ID = "phbmnkSelfrestor";
const UUID = `Compendium.dnd5e.classes24.Item.${ID}`;
const NAME_ZH = "返本还元";
const DESCRIPTION_ZH = "<p>凭借纯粹的意志，你能够在每次自己的回合结束时移除你身上的下列状态之一：魅惑，恐慌或中毒。<br>此外，不吃不喝不再会使你提升力竭等级。</p>";
const CJK = /[\u3400-\u4dbf\u4e00-\u9fff]/;

const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const docs = readJson(PACK);
const index = readJson(INDEX);
const entry = docs.find((doc) => doc._id === ID);
const source = YAML.load(readFileSync(join(ROOT, SOURCE), "utf8"));

// 收集顶层文档内所有非空 Item UUID 引用（advancement / activities / items 等）。
const itemUuids = (value, out = []) => {
  if (Array.isArray(value)) {
    for (const item of value) itemUuids(item, out);
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key === "uuid" && typeof child === "string" && child.startsWith("Compendium.dnd5e.")) out.push(child);
      else itemUuids(child, out);
    }
  }
  return out;
};

test("classes24 的 Item UUID 引用全部在同包可解析", () => {
  const ids = new Set(docs.map((doc) => doc._id));
  const dangling = [...new Set(itemUuids(docs))]
    .filter((uuid) => uuid.startsWith("Compendium.dnd5e.classes24.Item."))
    .filter((uuid) => !ids.has(uuid.split(".").at(-1)));
  assert.deepEqual(dangling, [], `classes24 仍有悬空引用：${dangling.join(", ")}`);
});

test("monk 的 L10 ItemGrant 在源 YAML 与派生面都引用 Self-Restoration", () => {
  const classDoc = YAML.load(readFileSync(join(ROOT, CLASS_SOURCE), "utf8"));
  const grant = (classDoc.system.advancement ?? []).find((adv) => adv.level === 10 && adv.type === "ItemGrant");
  assert.ok(grant, "monk.yml 缺少 L10 ItemGrant");
  assert.ok(grant.configuration.items.some((item) => item.uuid === UUID), "monk.yml 的 L10 ItemGrant 未引用 Self-Restoration");

  const packClass = docs.find((doc) => doc._id === classDoc._id);
  const packGrant = (packClass.system.advancement ?? []).find((adv) => adv.level === 10 && adv.type === "ItemGrant");
  assert.ok(packGrant.configuration.items.some((item) => item.uuid === UUID), "packs-json 的 monk L10 ItemGrant 未引用 Self-Restoration");
});

test("源 YAML：英文 SRD 字段完整且不含臆造的活动/效果", () => {
  assert.equal(source._id, ID);
  assert.equal(source.name, "Self-Restoration");
  assert.equal(source.type, "feat");
  assert.equal(source.system.identifier, "self-restoration");
  assert.deepEqual(source.system.type, { value: "class", subtype: "" });
  assert.deepEqual(source.system.prerequisites, { level: 10, repeatable: false });
  assert.equal(source.system.source.license, "CC-BY-4.0");
  assert.equal(source.system.source.rules, "2024");
  assert.equal(source.folder, "kK77WX8hVJHRQRda");
  assert.equal(source.sort, 1400000);
  assert.ok(source.system.description.value.includes("&amp;Reference[Charmed apply=false]"), "源正文应保留 SRD 条件引用");
  assert.ok(!CJK.test(source.system.description.value), "源 YAML 正文应保持英文 SRD 原样");
  assert.deepEqual(source.system.activities, {}, "不得臆造 activities");
  assert.deepEqual(source.effects, [], "不得臆造 effects");
});

test("派生面：中文名/正文、类型与前置等级正确", () => {
  assert.ok(entry, `packs-json 缺少 ${ID}`);
  assert.equal(entry.name, `${NAME_ZH} Self-Restoration`);
  assert.equal(entry.type, "feat");
  assert.equal(entry.system.identifier, "self-restoration");
  assert.deepEqual(entry.system.type, { value: "class", subtype: "" });
  assert.deepEqual(entry.system.prerequisites, { level: 10, repeatable: false });
  assert.equal(entry.system.source.license, "CC-BY-4.0");
  assert.equal(entry.system.description.value, DESCRIPTION_ZH);
  assert.match(entry.system.description.value, /魅惑.*恐慌.*中毒/s);
  assert.match(entry.system.description.value, /力竭等级/);
  assert.deepEqual(entry.system.activities, {});
  assert.deepEqual(entry.effects, []);
  assert.deepEqual(entry.flags.mtzh, { s: "srd52chm", m: "srd52", ds: "5echm" });
});

test("源 YAML 与 packs-json 的派生结构一致（名称/正文按中文化差异处理）", () => {
  for (const key of ["type", "folder", "img", "sort"]) assert.equal(entry[key], source[key], `${key} 不一致`);
  for (const key of ["identifier", "type", "prerequisites", "source", "requirements"]) {
    assert.deepEqual(entry.system[key], source.system[key], `system.${key} 不一致`);
  }
  assert.equal(entry.name, `${NAME_ZH} ${source.name}`, "派生名应为「中文 English」双语形态");
  assert.notEqual(entry.system.description.value, source.system.description.value, "派生正文应为中文化正文");
});

test("packs-index 行与 packs-json 派生一致", () => {
  const row = index.find((doc) => doc._id === ID);
  assert.ok(row, `packs-index 缺少 ${ID}`);
  assert.equal(row.name, entry.name);
  assert.equal(row.type, entry.type);
  assert.equal(row.img, entry.img);
  assert.equal(row.folder, entry.folder);
  assert.equal(row.sort, entry.sort);
  assert.equal(row.system.identifier, entry.system.identifier);
  assert.deepEqual(row.system.source, entry.system.source);
  assert.deepEqual(row.system.type, entry.system.type);
});

test("build/artifact-files.json 的 classes24 条目与 setHash 自洽", () => {
  const payload = readJson(PAYLOAD);
  for (const path of [PACK, INDEX]) {
    const bytes = readFileSync(join(ROOT, path));
    const record = payload.files.find((item) => item.path === path);
    assert.ok(record, `清单缺少 ${path}`);
    assert.equal(record.size, bytes.length, `${path} 的 size 与清单不符`);
    assert.equal(record.sha256, sha256(bytes), `${path} 的 sha256 与清单不符`);
  }
  assert.equal(payload.fileCount, payload.files.length, "payload.fileCount 与 files 长度不符");
  assert.equal(
    payload.bytes,
    payload.files.reduce((sum, item) => sum + item.size, 0),
    "payload.bytes 与文件 size 合计不符"
  );
  const canonical = [...payload.files]
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map((item) => `${item.path}\n${item.size}\n${item.sha256}\n`)
    .join("");
  assert.equal(payload.setHash, sha256(canonical), "payload.setHash 与 files 重算不符");
});
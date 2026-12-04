"use strict";
// Synthetic originals only. Parser text is deliberately separate from backup bytes.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname, "..");
const saveJSON = new Function(fs.readFileSync(path.join(root, "js/save-json.js"), "utf8") + "\nreturn saveJSON;")();
let reads = 0;
class FileReader {
  readAsArrayBuffer(file) {
    reads++;
    Promise.resolve().then(async () => {
      if (file.mode === "error") { this.onerror(); return; }
      if (file.mode === "abort") { this.onabort(); return; }
      this.result = file.mode === "wrong-type" ? "not bytes" : await file.arrayBuffer();
      if (file.mode === "partial") this.result = this.result.slice(0, -1);
      this.onload();
      if (file.mode === "twice") this.onerror();
    });
  }
}
const backups = new Function("saveJSON", "FileReader", fs.readFileSync(path.join(root, "js/backup-files.js"), "utf8") + "\nreturn backupFiles;")(saveJSON, FileReader);
function file(bytes, name = "Vault4.sav", mode) {
  const copy = Uint8Array.from(bytes);
  return {name, size:copy.length, mode, async arrayBuffer() { return copy.slice().buffer; }};
}
function read(input) {
  return new Promise((resolve, reject) => backups.read(input, (error, record) => error ? reject(error) : resolve(record)));
}
const decoded = async record => Buffer.from(await backups.blob(record).arrayBuffer());
const envelope = records => JSON.stringify({format:"fsse-original-backup", version:1, records});
const entry = (role = "vault", name = "Vault4.sav", base64 = "e30=") => ({role, name, base64});

async function roundtrips() {
  const originalText = '{\r\n  "name": "Café 测试 😀",\r\n  "ticks": 638999999999999999\r\n}\r\n';
  const original = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(originalText, "utf8")]);
  const record = await read(file(original));
  assert.equal(record.name, "Vault4.sav");
  assert.equal(record.base64, original.toString("base64"));
  assert.equal(record.text, originalText, "only the parser view omits the UTF-8 BOM");
  assert.equal(Object.isFrozen(record), true);
  assert.deepEqual(await decoded(record), original, "downloads retain the original BOM, CRLF, Unicode and numeric digits");
  assert.equal(saveJSON.stringify(saveJSON.parse(record.text)).includes("638999999999999999"), true);
  assert.equal(backups.blob(record).type, "application/octet-stream");

  const binary = Buffer.from(Array.from({length:100003}, (_, i) => i % 256));
  const binaryRecord = await read(file(binary, "Vault4.sav.bkp"));
  assert.equal(binaryRecord.base64, binary.toString("base64"));
  assert.deepEqual(await decoded(binaryRecord), binary, "malformed UTF-8 and every byte value remain recoverable");
  assert.equal(binaryRecord.text.includes("\ufffd"), true, "parser decoding does not pretend arbitrary bytes are valid UTF-8");
  assert.deepEqual(await decoded(await read(file([], "empty.json"))), Buffer.alloc(0));

  const presetText = '\ufeff{"name":"Résumé","tick":638999999999999999}\r\n';
  const preset = backups.source("preset.json", presetText);
  assert.equal(preset.base64, Buffer.from(presetText).toString("base64"));
  assert.equal(preset.text, presetText.slice(1));
  assert.deepEqual(await decoded(preset), Buffer.from(presetText));

  const profile = backups.source("spd.dat", "encrypted profile\r\n");
  const flags = backups.source("nvf.dat", "encrypted flags\n");
  const text = backups.makeBundle({flags, vault:record, profile});
  const raw = JSON.parse(text);
  assert.deepEqual(Object.keys(raw), ["format", "version", "records"]);
  assert.deepEqual(raw.records.map(value => value.role), ["vault", "profile", "flags"]);
  for (const value of raw.records) assert.deepEqual(Object.keys(value), ["role", "name", "base64"]);
  const restored = backups.readBundle(text);
  assert.equal(Object.getPrototypeOf(restored), null);
  assert.deepEqual(Object.keys(restored), ["vault", "profile", "flags"]);
  for (const [role, expected] of Object.entries({vault:record, profile, flags})) {
    assert.equal(Object.isFrozen(restored[role]), true);
    assert.deepEqual(restored[role], expected);
    assert.deepEqual(await decoded(restored[role]), await decoded(expected));
  }
  assert.equal(backups.makeBundle(restored), text, "bundle restore and download are deterministic");
  const workingText = {...record, text:'{"modified":true}', workingSave:{caps:99999}};
  const originalOnly = backups.readBundle(backups.makeBundle({vault:workingText, profile:null, flags:undefined}));
  assert.equal(originalOnly.vault.text, originalText, "backup content derives from original bytes, never working text or objects");
  assert.deepEqual(await decoded(originalOnly.vault), original);
  assert.deepEqual(Object.keys(backups.readBundle(backups.makeBundle({profile}))), ["profile"]);

  for (const length of [1, 2, 3, 24575, 24576, 24577, 49153]) {
    const bytes = Buffer.alloc(length, 0xad);
    const value = await read(file(bytes));
    assert.equal(value.base64, bytes.toString("base64"), "canonical base64 across encoder and decoder chunk boundaries");
    assert.deepEqual(await decoded(value), bytes);
  }
}

async function invalidFiles() {
  const badNames = ["", ".sav", "/Vault4.sav", "a/Vault4.sav", "a\\Vault4.sav", "C:Vault4.sav", "../Vault4.sav",
    " Vault4.sav", "Vault4.sav ", "Vault4.sav.", "Vault4.sav\n", "Vault\u0000.sav", "Vault\u0085.sav", "Vault\u202e.sav",
    "CON.sav", "con.sav.bkp", "NUL.json", "LPT9.dat", "COM1.bkp", "a?.sav", "a*.sav", "a|.sav", "a\".sav", "<a>.sav",
    "Vault4.exe", "Vault4.sav.exe", "vault.csv", "no-extension", "a".repeat(201) + ".sav"];
  for (const name of badNames) {
    const before = reads;
    await assert.rejects(read(file([1, 2, 3], name)), /filename/);
    assert.equal(reads, before, "unsafe filenames fail before file I/O");
    assert.throws(() => backups.readBundle(envelope([entry("vault", name)])), /filename/);
  }
  for (const name of ["Vault4.SAV", "spd.DAT", "Café-测试.json", "Vault4.sav.bkp"]) {
    assert.equal((await read(file([1], name))).name, name);
  }
  for (const size of [-1, 1.5, NaN, Infinity, 30000001]) {
    const before = reads;
    await assert.rejects(read({name:"Vault4.sav", size}), /30 MB/);
    assert.equal(reads, before);
  }
  await assert.rejects(read(null), /30 MB/);
  for (const mode of ["error", "abort", "wrong-type", "partial"]) {
    await assert.rejects(read(file([1, 2, 3], "Vault4.sav", mode)), /could not be read|cancelled/);
  }
  let calls = 0;
  await new Promise((resolve, reject) => backups.read(file([1], "Vault4.sav", "twice"), (error, record) => {
    calls++;
    if (error) reject(error); else { assert.equal(record.base64, "AQ=="); resolve(); }
  }));
  assert.equal(calls, 1, "the callback resolves only once even if a reader emits a late error");
  assert.throws(() => backups.read(file([1])), /callback/);
}

function invalidBundles() {
  const good = {format:"fsse-original-backup", version:1, records:[entry()]};
  for (const value of [null, [], {}, {...good, version:2}, {...good, format:"other"}, {...good, extra:true},
    {...good, records:null}, {...good, records:[]}, {...good, records:[entry(), entry(), entry(), entry()]},
    {...good, records:[entry(), entry()]}, {...good, records:[entry("unknown")]}, {...good, records:[entry("__proto__")]},
    {...good, records:[entry("constructor")]}, {...good, records:[{...entry(), extra:true}]},
    {...good, records:[{name:"Vault4.sav", base64:"e30="}]}, {...good, records:[null]},
    {...good, records:[{...entry(), name:7}]}, {...good, records:[{...entry(), base64:7}]}]) {
    assert.throws(() => backups.readBundle(JSON.stringify(value)));
  }
  const duplicateRoot = '{"format":"fsse-original-backup","format":"fsse-original-backup","version":1,"records":[]}';
  const duplicateEntry = '{"format":"fsse-original-backup","version":1,"records":[{"role":"vault","role":"profile","name":"x.dat","base64":"e30="}]}';
  assert.throws(() => backups.readBundle(duplicateRoot), /Duplicate JSON key/);
  assert.throws(() => backups.readBundle(duplicateEntry), /Duplicate JSON key/);
  const pollutedRoot = '{"format":"fsse-original-backup","version":1,"records":[],"__proto__":{"backupPolluted":true}}';
  const pollutedEntry = '{"format":"fsse-original-backup","version":1,"records":[{"role":"vault","name":"x.sav","base64":"e30=","__proto__":{"backupPolluted":true}}]}';
  assert.throws(() => backups.readBundle(pollutedRoot));
  assert.throws(() => backups.readBundle(pollutedEntry));
  assert.equal(Object.prototype.backupPolluted, undefined);
  assert.equal({}.backupPolluted, undefined);
  for (const base64 of ["A", "AAA", "====", "A===", "AA=A", "AA==AA==", "AA A", "Zg=\n", "Zh==", "Zm9=", "_w==", "!!!!", "data:;base64,e30="]) {
    assert.throws(() => backups.readBundle(envelope([entry("vault", "x.sav", base64)])), /base64/);
    assert.throws(() => backups.blob({name:"x.sav", base64}), /base64/);
  }
  for (const value of [null, [], {}, {vault:null}, {extra:null}, Object.create({vault:backups.source("x.sav", "x")})]) {
    assert.throws(() => backups.makeBundle(value));
  }
  assert.throws(() => backups.makeBundle(JSON.parse('{"__proto__":{}}')), /Unknown backup role/);
  assert.throws(() => backups.makeBundle({vault:{name:"x.sav"}}), /record/);
  assert.throws(() => backups.blob({name:"x.sav"}), /record/);
  assert.throws(() => backups.blob(Object.create({name:"x.sav", base64:"e30="})), /record/);
  assert.throws(() => backups.readBundle(undefined), /30 MB/);
  assert.throws(() => backups.source("x.sav", {}), /text/);

  const overLimit = "A".repeat(30000004);
  assert.throws(() => backups.source("x.sav", overLimit), /30 MB/);
  assert.throws(() => backups.readBundle(overLimit), /30 MB/);
  assert.throws(() => backups.makeBundle({vault:{name:"x.sav", base64:overLimit}}), /30 MB/);
  const atBase64Limit = "A".repeat(30000000);
  assert.throws(() => backups.makeBundle({vault:backups.source("v.sav", "original"), profile:{name:"spd.dat", base64:atBase64Limit}}), /30 MB/,
    "the total container is bounded, not only each individual original");
  const multibyteOversize = "€".repeat(10000001);
  assert.throws(() => backups.source("x.json", multibyteOversize), /30 MB/, "UTF-8 byte size, not string length, sets the original limit");
  assert.throws(() => backups.readBundle(multibyteOversize), /30 MB/, "UTF-8 byte size also bounds imported containers");
}

(async () => {
  await roundtrips();
  await invalidFiles();
  invalidBundles();
  console.log("PASS: exact original-byte backups, three-role roundtrips, strict bundle validation, callback errors and size bounds");
})().catch(error => { console.error(error); process.exitCode = 1; });

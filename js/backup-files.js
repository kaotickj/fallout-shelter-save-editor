/* Original file transport. Game schemas are validated by the importing controller.
 * Base64 always represents the original bytes; decoded text is only a parser view.
 * Load after save-json.js so backup containers reject duplicate JSON keys. */
var backupFiles = (function () {
  "use strict";
  var MAX_FILE = 30000000, MAX_BUNDLE = 30000000;
  var FORMAT = "fsse-original-backup", VERSION = 1;
  var ROLES = ["vault", "profile", "flags"], CHUNK = 24576;
  var own = function (value, key) { return Object.prototype.hasOwnProperty.call(value, key); };
  function object(value) { return !!value && typeof value === "object" && !Array.isArray(value); }
  function filename(name) {
    if (typeof name !== "string" || !name.length || name.length > 200 || name !== name.trim() ||
        /[\\/<>:"|?*\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name) ||
        name === "." || name === ".." || /[. ]$/.test(name) ||
        /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(name) ||
        !/^.+\.(?:sav|dat|json|bkp)$/i.test(name)) {
      throw Error("Use a safe save filename ending in .sav, .dat, .json or .bkp, without a folder path.");
    }
    return name;
  }
  function encode(bytes) {
    if (bytes.byteLength > MAX_FILE) throw Error("Original file exceeds the 30 MB limit.");
    var parts = [];
    // The chunk length is divisible by three, so only the last chunk is padded.
    for (var i = 0; i < bytes.length; i += CHUNK) {
      parts.push(btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK))));
    }
    return parts.join("");
  }
  function decode(base64) {
    if (typeof base64 !== "string" || base64.length % 4 || base64.length > Math.ceil(MAX_FILE / 3) * 4)
      throw Error("Original file has invalid or oversized base64 data.");
    var padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
    var firstPad = base64.indexOf("=");
    if (firstPad !== -1 && firstPad !== base64.length - padding)
      throw Error("Original file has invalid base64 padding.");
    var size = base64.length / 4 * 3 - padding;
    if (size > MAX_FILE) throw Error("Original file exceeds the 30 MB limit.");
    var bytes = new Uint8Array(size), offset = 0;
    for (var i = 0; i < base64.length; i += 32768) {
      var part = base64.slice(i, i + 32768), binary;
      try { binary = atob(part); } catch (error) { throw Error("Original file has invalid base64 data."); }
      // Reject whitespace, alternate encodings and nonzero unused padding bits.
      if (btoa(binary) !== part) throw Error("Original file must use canonical base64 data.");
      for (var j = 0; j < binary.length; j++) bytes[offset++] = binary.charCodeAt(j);
    }
    if (offset !== size) throw Error("Original file has inconsistent base64 data.");
    return bytes;
  }
  function fromBytes(name, bytes) {
    return Object.freeze({name: filename(name), base64: encode(bytes), text: new TextDecoder("utf-8").decode(bytes)});
  }
  function recordBytes(record) {
    if (!object(record) || !own(record, "name") || !own(record, "base64")) throw Error("Original file record is missing.");
    filename(record.name);
    return decode(record.base64);
  }
  function read(file, callback) {
    if (typeof callback !== "function") throw Error("A file-read callback is required.");
    var reader, finished = false;
    function finish(error, record) {
      if (finished) return;
      finished = true;
      callback(error, record);
    }
    try {
      if (!file || !Number.isInteger(file.size) || file.size < 0 || file.size > MAX_FILE)
        throw Error("Choose a file no larger than 30 MB.");
      filename(file.name);
      reader = new FileReader();
      reader.onerror = function () { finish(Error("The original file could not be read.")); };
      reader.onabort = function () { finish(Error("Reading the original file was cancelled.")); };
      reader.onload = function () {
        var record;
        try {
          if (Object.prototype.toString.call(reader.result) !== "[object ArrayBuffer]" || reader.result.byteLength !== file.size)
            throw Error("The original file could not be read completely.");
          record = fromBytes(file.name, new Uint8Array(reader.result));
        } catch (error) { finish(error); return; }
        finish(null, record);
      };
      reader.readAsArrayBuffer(file);
    } catch (error) { finish(error); }
    return reader || null;
  }
  function source(name, text) {
    if (typeof text !== "string" || text.length > MAX_FILE) throw Error("Original text is missing or exceeds the 30 MB limit.");
    return fromBytes(name, new TextEncoder().encode(text));
  }
  function blob(record) { return new Blob([recordBytes(record)], {type: "application/octet-stream"}); }
  function keys(value, expected) {
    return object(value) && Object.keys(value).length === expected.length && expected.every(function (key) { return own(value, key); });
  }
  function boundedText(text) {
    if (typeof text !== "string" || text.length > MAX_BUNDLE || new TextEncoder().encode(text).byteLength > MAX_BUNDLE)
      throw Error("Backup bundle exceeds the 30 MB limit.");
  }
  function makeBundle(recordsByRole) {
    if (!object(recordsByRole) || (Object.getPrototypeOf(recordsByRole) !== Object.prototype && Object.getPrototypeOf(recordsByRole) !== null))
      throw Error("Expected an original-file map.");
    Object.keys(recordsByRole).forEach(function (role) {
      if (ROLES.indexOf(role) === -1) throw Error("Unknown backup role: " + role);
    });
    var records = [], estimatedSize = 0;
    ROLES.forEach(function (role) {
      if (!own(recordsByRole, role) || recordsByRole[role] == null) return;
      var record = recordsByRole[role];
      if (!object(record) || typeof record.base64 !== "string") throw Error("Original file record is missing.");
      estimatedSize += record.base64.length;
      if (estimatedSize > MAX_BUNDLE) throw Error("Backup bundle exceeds the 30 MB limit.");
      recordBytes(record);
      // Do not serialize the parser text or any working save object.
      records.push({role: role, name: record.name, base64: record.base64});
    });
    if (!records.length) throw Error("Load an original file before creating a backup bundle.");
    var text = JSON.stringify({format: FORMAT, version: VERSION, records: records});
    boundedText(text);
    return text;
  }
  function readBundle(text) {
    boundedText(text);
    if (typeof saveJSON === "undefined") throw Error("The backup JSON reader is unavailable.");
    var bundle = saveJSON.parse(text);
    if (!keys(bundle, ["format", "version", "records"]) || bundle.format !== FORMAT || bundle.version !== VERSION ||
        !Array.isArray(bundle.records) || !bundle.records.length || bundle.records.length > ROLES.length)
      throw Error("Unsupported original-file backup bundle.");
    var records = Object.create(null), total = 0;
    bundle.records.forEach(function (entry) {
      if (!keys(entry, ["role", "name", "base64"]) || ROLES.indexOf(entry.role) === -1 || own(records, entry.role))
        throw Error("Backup bundle has an unknown or duplicate file role.");
      var bytes = recordBytes(entry);
      total += bytes.byteLength;
      if (total > MAX_BUNDLE) throw Error("Backup bundle exceeds the total original-file size limit.");
      records[entry.role] = Object.freeze({name: entry.name, base64: entry.base64, text: new TextDecoder("utf-8").decode(bytes)});
    });
    return records;
  }
  return {read: read, source: source, blob: blob, makeBundle: makeBundle, readBundle: readBundle};
})();

/* Local, immutable-by-copy editing snapshots and an exact JSON comparison.
 * Snapshot values are strings, normally canonical saveJSON text. Nothing is
 * written to disk, storage or the network by this module. */
var editHistory = (function () {
  "use strict";
  var own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };

  function copySnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) throw Error("Expected a map of named snapshot strings.");
    var prototype = Object.getPrototypeOf(snapshot);
    if (prototype !== null && Object.getPrototypeOf(prototype) !== null) throw Error("Snapshot maps must be plain objects.");
    var result = {};
    Reflect.ownKeys(snapshot).forEach(function (key) {
      var property = Object.getOwnPropertyDescriptor(snapshot, key);
      if (typeof key !== "string" || !property.enumerable || !own(property, "value") || typeof property.value !== "string")
        throw Error("Snapshot values must be enumerable string data properties.");
      // __proto__ and constructor are ordinary map keys, never assignments to
      // the result's prototype or executable property paths.
      Object.defineProperty(result, key, {value:property.value, enumerable:true, writable:true, configurable:true});
    });
    return result;
  }
  function sameSnapshot(left, right) {
    var keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every(function (key) { return own(right, key) && left[key] === right[key]; });
  }
  function utf8Bytes(text) {
    var count = 0;
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      if (code < 0x80) count++;
      else if (code < 0x800) count += 2;
      else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length && text.charCodeAt(i + 1) >= 0xdc00 && text.charCodeAt(i + 1) <= 0xdfff) { count += 4; i++; }
      else count += 3;
    }
    return count;
  }
  function optionInteger(value, fallback, minimum, name) {
    if (value === undefined) return fallback;
    if (!Number.isSafeInteger(value) || value < minimum) throw Error(name + " must be an integer of at least " + minimum + ".");
    return value;
  }
  function labelText(value, fallback) {
    if (value === undefined) return fallback;
    if (typeof value !== "string") throw Error("History labels must be strings.");
    return value;
  }
  function create(options) {
    options = options || {};
    var maxEntries = optionInteger(options.maxEntries, 100, 1, "maxEntries");
    var maxBytes = optionInteger(options.maxBytes, 32000000, 1, "maxBytes");
    var entries = [], index = -1, bytes = 0, trimmed = 0, baseline = null, originalBytes = 0, coalescing = false;
    // Byte accounting is UTF-8 snapshot JSON plus labels/merge keys, not a heap
    // measurement. The retained original is separate. If the current entry
    // alone exceeds the budget, keep it and expose state().overBudget.
    function entry(snapshot, label, mergeKey) {
      return {snapshot:snapshot, label:label, mergeKey:mergeKey,
        bytes:utf8Bytes(JSON.stringify(snapshot)) + utf8Bytes(label) + (mergeKey === null ? 0 : utf8Bytes(mergeKey))};
    }
    function bound() {
      // Records are made only at the tip. Keep the newest undo state whenever
      // it and the current state fit; discard older entries before either one.
      while (entries.length > 1 && (entries.length > maxEntries || bytes > maxBytes)) {
        bytes -= entries.shift().bytes; index--; trimmed++;
      }
    }
    function current() { return index < 0 ? null : copySnapshot(entries[index].snapshot); }
    function reset(snapshot, label) {
      var copied = copySnapshot(snapshot), first = entry(copied, labelText(label, "Original"), null);
      baseline = copySnapshot(copied); originalBytes = utf8Bytes(JSON.stringify(baseline));
      entries = [first]; index = 0; bytes = first.bytes; trimmed = 0; coalescing = false;
      return current();
    }
    function recordEntry(snapshot, metadata) {
      metadata = metadata || {};
      var copied = copySnapshot(snapshot), label = labelText(metadata.label, "Edit"), mergeKey = metadata.mergeKey;
      if (mergeKey === undefined || mergeKey === null || mergeKey === "") mergeKey = null;
      else if (typeof mergeKey !== "string") throw Error("History merge keys must be strings.");
      return entry(copied, label, mergeKey);
    }
    function record(snapshot, metadata) {
      if (index < 0) throw Error("Initialize editing history with reset before recording changes.");
      var next = recordEntry(snapshot, metadata), copied = next.snapshot, mergeKey = next.mergeKey;
      if (sameSnapshot(copied, entries[index].snapshot)) return false;
      var canMerge = coalescing && mergeKey !== null &&
        index > 0 && index === entries.length - 1 && entries[index].mergeKey === mergeKey;
      if (canMerge) {
        bytes -= entries[index].bytes;
        if (sameSnapshot(copied, entries[index - 1].snapshot)) {
          // A coalesced edit that returns to its starting state is no longer an
          // undo step. It still changed the previously current working state.
          entries.pop(); index--; coalescing = false;
          return true;
        }
        entries[index] = next; bytes += next.bytes;
      } else {
        while (entries.length > index + 1) bytes -= entries.pop().bytes;
        entries.push(next); index++; bytes += next.bytes;
      }
      coalescing = mergeKey !== null;
      bound();
      return true;
    }
    function undo() {
      if (index <= 0) return null;
      index--; coalescing = false;
      return current();
    }
    function redo() {
      if (index < 0 || index >= entries.length - 1) return null;
      index++; coalescing = false;
      return current();
    }
    // Destructive commands require their immediate before/after pair to fit.
    // Include the current entry's real label and merge key; estimating from
    // snapshot length alone can promise Undo that record() would then prune.
    function canRetainUndo(snapshot, label, pendingSnapshot, pendingMetadata) {
      if (index < 0) return false;
      var copied = copySnapshot(snapshot), next = entry(copied, labelText(label, "Edit"), null), previous = entries[index];
      // A command can run before Angular records the latest input. Simulate
      // that pending record, including a coalesced return to an older state,
      // without changing history merely to discover the command is too large.
      if (pendingSnapshot !== undefined) {
        var pendingEntry = recordEntry(pendingSnapshot, pendingMetadata);
        if (!sameSnapshot(pendingEntry.snapshot, previous.snapshot)) {
          var collapses = coalescing && pendingEntry.mergeKey !== null && index > 0 &&
            index === entries.length - 1 && previous.mergeKey === pendingEntry.mergeKey &&
            sameSnapshot(pendingEntry.snapshot, entries[index - 1].snapshot);
          previous = collapses ? entries[index - 1] : pendingEntry;
        }
      }
      return !sameSnapshot(copied, previous.snapshot) && maxEntries >= 2 && previous.bytes + next.bytes <= maxBytes;
    }
    function state() {
      return {canUndo:index > 0, canRedo:index >= 0 && index < entries.length - 1, count:entries.length, index:index,
        labels:entries.map(function (item) { return item.label; }), currentLabel:index < 0 ? null : entries[index].label,
        undoLabel:index > 0 ? entries[index].label : null, redoLabel:index >= 0 && index < entries.length - 1 ? entries[index + 1].label : null,
        bytes:bytes, originalBytes:originalBytes, trimmed:trimmed, overBudget:bytes > maxBytes,
        maxEntries:maxEntries, maxBytes:maxBytes};
    }
    return {reset:reset, record:record, undo:undo, redo:redo, current:current, state:state, canRetainUndo:canRetainUndo,
      original:function () { return baseline === null ? null : copySnapshot(baseline); }};
  }

  var missing = {missing:true};
  function documentNode(text) {
    if (text === undefined) return missing;
    if (typeof text !== "string") throw Error("Expected JSON text, or undefined for a missing document.");
    var first = text.trimStart()[0];
    if (first === "{" || first === "[") return {value:saveJSON.parse(text), parent:null, key:null};
    // Scalar roots also need a parent for exact-number metadata. Reject any
    // additional wrapper properties so invalid multi-value input cannot pass.
    var holder = saveJSON.parse('{"value":' + text + '}');
    if (Object.keys(holder).length !== 1 || !own(holder, "value")) throw Error("Expected one JSON value.");
    return {value:holder.value, parent:holder, key:"value"};
  }
  function nodeType(node) {
    if (node === missing) return "missing";
    if (node.value === null) return "null";
    return Array.isArray(node.value) ? "array" : typeof node.value;
  }
  function child(node, key) {
    return node === missing || !own(node.value, key) ? missing : {value:node.value[key], parent:node.value, key:key};
  }
  function display(node) {
    var type = nodeType(node), value, text;
    if (type === "missing") return {type:type, value:null, text:"(missing)"};
    if (type === "number") value = saveJSON.numberToken(node.parent, node.key);
    else if (type === "object" || type === "array") value = saveJSON.stringify(node.value);
    else value = node.value;
    if (type === "string") text = JSON.stringify(value);
    else if (type === "null") text = "null";
    else if (type === "boolean") text = value ? "true" : "false";
    else text = value;
    return {type:type, value:value, text:text};
  }
  function pointer(path, key) { return path + "/" + String(key).replace(/~/g, "~0").replace(/\//g, "~1"); }
  function diff(beforeJSON, afterJSON, options) {
    options = options || {};
    var limit = optionInteger(options.limit, 200, 0, "Diff limit"), total = 0, rows = [];
    function changed(before, after, path) {
      total++;
      if (rows.length < limit) rows.push({path:path, type:before === missing ? "added" : after === missing ? "removed" : "changed", before:display(before), after:display(after)});
    }
    function walk(before, after, path) {
      var beforeType = nodeType(before), afterType = nodeType(after);
      if (beforeType === "missing" && afterType === "missing") return;
      var present = before === missing ? after : before;
      if (before === missing || after === missing) {
        var presentType = nodeType(present);
        if (presentType === "object" || presentType === "array") {
          var keys = Object.keys(present.value);
          if (keys.length) {
            keys.forEach(function (key) { walk(child(before, key), child(after, key), pointer(path, key)); });
            return;
          }
        }
        changed(before, after, path); return;
      }
      // A type change replaces the node as a whole. Same-type containers are
      // traversed to their leaves, including otherwise invisible empty nodes.
      if (beforeType !== afterType) { changed(before, after, path); return; }
      if (beforeType === "object" || beforeType === "array") {
        var beforeKeys = Object.keys(before.value), afterKeys = Object.keys(after.value);
        beforeKeys.forEach(function (key) { walk(child(before, key), child(after, key), pointer(path, key)); });
        afterKeys.forEach(function (key) { if (!own(before.value, key)) walk(missing, child(after, key), pointer(path, key)); });
        return;
      }
      if (beforeType === "number") {
        if (saveJSON.numberToken(before.parent, before.key) !== saveJSON.numberToken(after.parent, after.key)) changed(before, after, path);
      } else if (before.value !== after.value) changed(before, after, path);
    }
    // Arrays are compared by index. Added/removed positions and reordering are
    // visible; no IDs are guessed and no move/identity matching is performed.
    walk(documentNode(beforeJSON), documentNode(afterJSON), "");
    return {total:total, rows:rows, truncated:total > rows.length};
  }
  return {create:create, diff:diff};
})();

/* Prepare an exact removal of selected instances from the vault inventory. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.inventoryBatch = factory(root.saveJSON, root.overseerOps);
}(typeof globalThis === "object" ? globalThis : this, function (codec, overseer) {
  "use strict";

  const itemTypes = new Set(["Weapon", "Outfit", "Junk", "Pet"]);
  const record = item => !!item && typeof item === "object" && !Array.isArray(item);
  const selectable = item => record(item) && typeof item.id === "string" && !!item.id && itemTypes.has(item.type);

  function prepare(save, indices) {
    const items = overseer.inventory(save);
    if (!Array.isArray(indices) || !indices.length) throw Error("Select stored items to remove.");
    const selected = new Set(indices);
    if (!items.every(record) || selected.size !== indices.length ||
        !indices.every(index => Number.isSafeInteger(index) && index >= 0 && selectable(items[index])))
      throw Error("A selected inventory entry is unavailable or unsupported.");

    const removals = items.filter((_, index) => selected.has(index));
    const before = codec.stringify(save);
    const next = codec.parse(before);
    next.vault.inventory.items = overseer.inventory(next).filter((_, index) => !selected.has(index));
    const groups = new Map();
    for (const item of removals) {
      const label = item.extraData?.uniqueName || item.id;
      const key = JSON.stringify([item.type, label]);
      if (!groups.has(key)) groups.set(key, {label, type:item.type, count:0});
      groups.get(key).count++;
    }
    return {before, after:codec.stringify(next), count:removals.length, groups:[...groups.values()]};
  }

  return Object.freeze({selectable, prepare});
}));

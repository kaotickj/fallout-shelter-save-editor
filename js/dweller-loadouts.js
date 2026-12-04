/* Device-local equipment presets. This module never receives vault data. */
var dwellerLoadouts = (function () {
  "use strict";

  const prefix = "fsse-dweller-loadout-v1:";
  const fields = ["name", "outfit", "weapon"];

  function normalizeName(value) {
    if (typeof value !== "string") return null;
    const name = value.trim().normalize("NFC");
    return name && name.length <= 60 && !/[\x00-\x1f\x7f-\x9f]/.test(name) ? name : null;
  }

  function keyFor(name) {
    return prefix + name.toLowerCase().normalize("NFC");
  }

  function validSlot(value) {
    return value === null || typeof value === "string" && value.length > 0;
  }

  function readRecord(raw, key) {
    let record;
    try { record = JSON.parse(raw); } catch (_) { return null; }
    if (!record || typeof record !== "object" || Array.isArray(record) ||
        Object.keys(record).length !== fields.length ||
        !fields.every(field => Object.hasOwn(record, field))) return null;
    const name = normalizeName(record.name);
    if (!name || name !== record.name || keyFor(name) !== key ||
        !validSlot(record.outfit) || !validSlot(record.weapon) ||
        !(record.outfit || record.weapon)) return null;
    return record;
  }

  function create(getStorage, catalog) {
    const outfitIds = new Set(catalog.outfits.map(item => item.id));
    const weaponIds = new Set(catalog.weapons.map(item => item.id));

    function access(action, message) {
      try { return action(getStorage()); }
      catch (_) { throw Error(message); }
    }

    function isAvailable({outfit, weapon}) {
      return (outfit === null || outfitIds.has(outfit)) && (weapon === null || weaponIds.has(weapon));
    }

    return Object.freeze({
      list() {
        return access(storage => {
          const entries = [];
          for (let index = 0, length = storage.length; index < length; index++) {
            const key = storage.key(index);
            if (!key?.startsWith(prefix)) continue;
            const record = readRecord(storage.getItem(key), key);
            if (record) entries.push({...record, available: isAvailable(record)});
          }
          return entries.sort((first, second) => first.name.localeCompare(second.name));
        }, "Saved loadouts could not be read from browser storage.");
      },

      add(input, gear) {
        const name = normalizeName(input);
        if (!name) throw Error("Enter a loadout name of up to 60 characters.");
        const outfit = gear?.outfit === "" ? null : (gear?.outfit ?? null);
        const weapon = gear?.weapon === "" ? null : (gear?.weapon ?? null);
        if (outfit === null && weapon === null) throw Error("Choose an outfit, a weapon, or both.");
        const record = {name, outfit, weapon};
        if (!isAvailable(record)) throw Error("Choose equipment from the batch editor catalog.");

        const key = keyFor(name);
        if (access(storage => storage.getItem(key), "Saved loadouts could not be read from browser storage.") !== null)
          throw Error("A loadout with that name already exists.");
        access(storage => storage.setItem(key, JSON.stringify(record)), "The loadout could not be saved in browser storage.");
        return {...record, available: true};
      },

      remove(input) {
        const name = normalizeName(input);
        if (!name) throw Error("Choose a saved loadout to delete.");
        const key = keyFor(name);
        const raw = access(storage => storage.getItem(key), "Saved loadouts could not be read from browser storage.");
        if (!readRecord(raw, key)) throw Error("That loadout is no longer available.");
        access(storage => storage.removeItem(key), "The loadout could not be deleted from browser storage.");
      }
    });
  }

  return Object.freeze({prefix, create});
}());

if (typeof module === "object" && module.exports) module.exports = dwellerLoadouts;

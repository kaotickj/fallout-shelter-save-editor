/* Store catalog IDs as browser preferences, independent of the imported vault. */
var gearFavorites = (function () {
  "use strict";

  const prefix = "fsse-gear-favorite-v1:";
  const kinds = ["outfit", "weapon"];

  function create(getStorage, catalog) {
    const ids = Object.fromEntries(kinds.map(kind => [kind, new Set(catalog[kind].map(item => item.id))]));
    const known = (kind, id) => kinds.includes(kind) && ids[kind].has(id);

    function access(action, message) {
      try { return action(getStorage()); }
      catch (_) { throw Error(message); }
    }

    function trackingKey(kind, id) {
      return prefix + kind + ":" + id;
    }

    return Object.freeze({
      known,
      list() {
        return access(storage => {
          const favorites = {outfit: new Set(), weapon: new Set()};
          for (let index = 0, length = storage.length; index < length; index++) {
            const key = storage.key(index);
            if (!key?.startsWith(prefix)) continue;
            const [kind, ...parts] = key.slice(prefix.length).split(":");
            const id = parts.join(":");
            if (known(kind, id) && storage.getItem(key) === "1") favorites[kind].add(id);
          }
          return favorites;
        }, "Equipment favorites could not be read from browser storage.");
      },

      toggle(kind, id) {
        if (!known(kind, id)) throw Error("Choose a catalog outfit or weapon to mark as a favorite.");
        const key = trackingKey(kind, id);
        return access(storage => {
          if (storage.getItem(key) === "1") storage.removeItem(key);
          else storage.setItem(key, "1");
        }, "Equipment favorites could not be updated in browser storage.");
      }
    });
  }

  const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function choices(items, starred, query, only, selected) {
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
    return items.filter(({id, name, label}) => {
      if (id === selected) return true;
      if (only && !starred.has(id)) return false;
      const source = normalize((label || name) + " " + id);
      return terms.every(term => source.includes(term));
    }).sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)) ||
      a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }

  return Object.freeze({prefix, create, choices});
}());

if (typeof module === "object" && module.exports) module.exports = gearFavorites;

/* Read-only family relationships from a vault's resident records. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.familyOps = factory(root.saveJSON);
}(typeof globalThis === "object" ? globalThis : this, function (codec) {
  "use strict";

  const noReference = -1;
  const minShort = -32768;
  const maxShort = 32767;
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const isRecord = value => !!value && typeof value === "object" && !Array.isArray(value);
  const link = (status, id = null, person = null) => ({status, id, person});

  function shortId(record, key, minimum) {
    if (!record || !own(record, key)) return null;
    const value = record[key];
    if (!Number.isInteger(value) || value < minimum || value > maxShort || Object.is(value, -0)) return null;
    // An imported decimal can round to an integer in JavaScript. Use the
    // exact save token so it cannot be mistaken for a reference to a resident.
    return codec.numberToken(record, key) === String(value) ? value : null;
  }

  function insertUnique(index, key, value) {
    if (key !== null) index.set(key, index.has(key) ? null : value);
  }

  function ancestryId(record, id, templates) {
    if (!own(record, "uniqueData") || record.uniqueData === "") return id;
    const alias = templates.get(record.uniqueData);
    return alias === noReference ? id : alias ?? null;
  }

  function ancestryRecord(relations) {
    if (relations === null) return null;
    if (!relations || !own(relations, "ascendants")) return undefined;
    const slots = relations.ascendants;
    return Array.isArray(slots) && slots.length === 6 ? slots : null;
  }

  function savedLink(fields, key, minimum, identities, concrete, subject) {
    if (fields === undefined || (isRecord(fields) && !own(fields, key))) return link("unrecorded");
    const id = shortId(fields, key, minimum);
    if (id === null) return link("invalid");
    if (id === noReference) return link("unrecorded");

    const person = identities.get(id);
    if (person === undefined) return link("unresolved", id);
    if (person === null || concrete.get(person.id) === null) return link("ambiguous", id);
    if (person.id === null) return link("unresolved", id);
    if (person.index === subject.index) return link("self", id);
    return link("resolved", id, person);
  }

  function build(roster, uniqueDefinitions) {
    const templates = new Map();
    for (const definition of Array.isArray(uniqueDefinitions) ? uniqueDefinitions : []) {
      if (isRecord(definition) && own(definition, "id") && typeof definition.id === "string" && definition.id) {
        insertUnique(templates, definition.id, shortId(definition, "ascendancyId", minShort));
      }
    }

    const people = [];
    const concrete = new Map();
    const ancestry = new Map();
    const records = Array.isArray(roster) ? roster : [];
    records.forEach((record, index) => {
      if (!isRecord(record)) return;
      const id = shortId(record, "serializeId", 0);
      const name = ["name", "lastName"].map(key =>
        own(record, key) && typeof record[key] === "string" ? record[key].trim() : ""
      ).filter(Boolean).join(" ") || "Unnamed dweller";
      const person = {index, label:"", name, id};
      people.push(person);
      insertUnique(concrete, id, person);
      insertUnique(ancestry, ancestryId(record, id, templates), person);
    });

    const details = new Map();
    for (const person of people) {
      const {id, index, name} = person;
      const uniqueId = concrete.get(id) === person;
      const identityLabel = id === null ? [] : ["#" + id];
      if (!uniqueId) identityLabel.push("record " + (index + 1));
      person.label = name + " (" + identityLabel.join(", ") + ")";
      const record = records[index];
      const relations = own(record, "relations") ? (isRecord(record.relations) ? record.relations : null) : undefined;
      const slots = ancestryRecord(relations);
      const ancestor = slot => savedLink(slots, slot, minShort, ancestry, concrete, person);
      details.set(index, {
        person,
        branches: [
          {parent:ancestor(0), grandparents:[ancestor(2), ancestor(3)]},
          {parent:ancestor(1), grandparents:[ancestor(4), ancestor(5)]}
        ],
        children: [],
        currentPartner: savedLink(relations, "partner", noReference, concrete, concrete, person),
        lastPartner: savedLink(relations, "lastPartner", noReference, concrete, concrete, person),
        childLookupAvailable: uniqueId && ancestry.get(ancestryId(record, id, templates)) === person
      });
    }

    for (const child of details.values()) {
      const seen = new Set();
      for (const {parent} of child.branches) {
        if (parent.status !== "resolved" || seen.has(parent.person.index)) continue;
        seen.add(parent.person.index);
        details.get(parent.person.index).children.push(link("resolved", child.person.id, child.person));
      }
    }

    return {people, get: index => details.get(index) ?? null};
  }

  return Object.freeze({build});
}));

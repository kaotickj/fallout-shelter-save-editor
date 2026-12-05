/* Edit two fields of an existing pet through a precision-preserving copy. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.petCustomization = factory(root.saveJSON, root.dwellerBatch, root.shelterPetCatalog.pets);
}(typeof globalThis === "object" ? globalThis : this, function (codec, batch, catalog) {
  "use strict";

  const definitions = new Map(catalog.map(pet => [pet.id, pet]));
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const singleLine = /^[^\u0000-\u001f\u007f]+$/;

  function readPet(pet) {
    const definition = definitions.get(pet?.id);
    const data = pet?.extraData;
    if (!definition || pet.type !== "Pet" || typeof data?.uniqueName !== "string" ||
        data.bonus !== definition.bonus || !Number.isFinite(data.bonusValue) ||
        !inRange(data.bonusValue, definition)) return null;
    return {
      name: data.uniqueName, bonus: codec.numberToken(data, "bonusValue"),
      effect: data.bonus, min: definition.min, max: definition.max
    };
  }

  // Steam loads the saved number into a float and compares inclusive bounds
  // in that same precision. The local catalog was checked against those bounds.
  function inRange(number, pet) {
    const value = Math.fround(number);
    return value >= Math.fround(pet.min) && value <= Math.fround(pet.max);
  }

  function inspect(save) {
    if (!save || !batch.supportedVersion(save)) throw Error("Pet customization supports Fallout Shelter 2.7.0 saves.");
    const choices = [];
    const items = save.vault?.inventory?.items;
    if (Array.isArray(items)) items.forEach((item, index) => {
      const pet = readPet(item);
      if (!pet) return;
      choices.push({
        ...pet, key: "stored:" + index, group: "Stored",
        label: (pet.name || item.id) + " · storage item " + (index + 1),
        index
      });
    });

    let residents;
    try {
      residents = batch.eligibility(save);
    } catch (error) {
      // An unfamiliar roster does not make a separate storage slot ambiguous.
      return {choices, equippedIssue: error.message};
    }
    for (const person of residents) {
      if (person.reason) continue;
      const dweller = save.dwellers.dwellers[person.index];
      const level = dweller.experience?.currentLevel;
      if (!Number.isInteger(level) || level < 1 || level > 50 ||
          [dweller.pregnant, dweller.babyReady].some(flag => flag !== undefined && flag !== false)) continue;
      const pet = readPet(dweller.equippedPet);
      if (!pet) continue;
      const name = [dweller.name, dweller.lastName].filter(part => typeof part === "string" && part.trim()).join(" ");
      choices.push({
        ...pet, key: "equipped:" + person.id, group: "Equipped",
        label: (pet.name || dweller.equippedPet.id) + " · " + (name || "Dweller") + " #" + person.id,
        ownerIndex: person.index
      });
    }
    return {choices, equippedIssue: ""};
  }

  function prepare(save, key, draft) {
    const entry = inspect(save).choices.find(pet => pet.key === key);
    if (!entry) throw Error("Choose an available pet.");
    if (!draft) throw Error("Enter a name or bonus value.");
    const edits = [];
    if (draft.name !== entry.name) {
      if (typeof draft.name !== "string" || !draft.name.trim() || !singleLine.test(draft.name))
        throw Error("Enter a nonblank pet name on one line.");
      edits.push({field: "uniqueName", label: "Name", from: entry.name, to: draft.name});
    }
    if (draft.bonus !== entry.bonus) {
      const number = Number(draft.bonus);
      if (typeof draft.bonus !== "string" || !decimal.test(draft.bonus.trim()) ||
          !Number.isFinite(number) || number < entry.min || number > entry.max)
        throw Error("Enter a bonus from " + entry.min + " to " + entry.max + " for " + entry.effect + ".");
      if (Math.fround(number) !== Math.fround(Number(entry.bonus)))
        edits.push({field: "bonusValue", label: "Bonus", from: entry.bonus, to: number});
    }
    if (!edits.length) throw Error("Change the name or bonus before previewing.");

    const before = codec.stringify(save);
    const next = codec.parse(before);
    const target = entry.ownerIndex === undefined ? next.vault.inventory.items[entry.index] :
      next.dwellers.dwellers[entry.ownerIndex].equippedPet;
    for (const edit of edits) target.extraData[edit.field] = edit.to;
    return {before, after: codec.stringify(next), label: entry.label, edits};
  }

  return {inspect, prepare};
}));

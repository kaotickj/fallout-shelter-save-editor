/* Prepare an exact vault JSON edit without replacing the working save. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.vaultJSON = factory(root.saveJSON, root.editHistory);
}(typeof globalThis === "object" ? globalThis : this, function (codec, history) {
  "use strict";

  const maxDraftBytes = 30000000;

  function prepare(before, draft, validateVault) {
    if (typeof before !== "string" || !before) throw Error("Open a vault before previewing changes.");
    if (typeof draft !== "string") throw Error("Enter vault JSON.");
    if (draft.length > maxDraftBytes || new TextEncoder().encode(draft).byteLength > maxDraftBytes) {
      throw Error("Vault JSON exceeds the 30 MB input limit.");
    }

    const candidate = codec.parse(draft.replace(/^\uFEFF/, ""));
    validateVault(candidate);
    const after = codec.stringify(candidate);
    if (after === before) throw Error("No saved values changed.");

    const review = history.diff(before, after, {limit: 500});
    if (!review.total) throw Error("No saved values changed.");
    return {before, after, review};
  }

  return {prepare};
}));

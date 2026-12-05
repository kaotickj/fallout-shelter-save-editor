/* Browse the quest catalog's recorded prerequisite links. */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory;
  else root.questPaths = factory(root.missionCatalog);
}(typeof globalThis === "object" ? globalThis : this, function (catalog) {
  "use strict";

  const byId = new Map(catalog.map(quest => [quest.id, quest]));
  // Story quests with a difficulty suffix share one completion step.
  const stepId = id => byId.get(id)?.type === 0 ? id.replace(/_Diff\d+$/, "_Diff") : id;
  const names = new Map(), nodes = new Map(), questlines = new Map(), followUps = new Map();
  for (const quest of catalog) {
    const id = stepId(quest.id);
    if (!names.has(id)) names.set(id, quest.title);
    if (quest.type !== 0 || quest.repeatable || !quest.line || nodes.has(id)) continue;
    const node = {id, title:quest.title, line:quest.line, prerequisites:[...new Set(quest.deps.map(stepId))]};
    nodes.set(id, node);
    if (!questlines.has(quest.line)) questlines.set(quest.line, []);
    questlines.get(quest.line).push(node);
    for (const dependency of node.prerequisites) {
      if (!followUps.has(dependency)) followUps.set(dependency, []);
      followUps.get(dependency).push(id);
    }
  }

  const lines = Object.freeze([...questlines.keys()].sort((a, b) => a.localeCompare(b)));

  function describe(line, selectedId, history) {
    const entries = questlines.get(line) || [];
    const completed = Array.isArray(history) ? new Set(history.map(stepId)) : null;
    const summary = id => ({id, title:names.get(id) || id, line:nodes.get(id)?.line,
      recorded:completed ? completed.has(id) : null});
    const steps = entries.map(node => summary(node.id));
    const selected = entries.find(node => node.id === selectedId) || entries[0];
    if (!selected) return {steps, current:null};
    return {steps, current:{...summary(selected.id),
      prerequisites:selected.prerequisites.map(summary), next:(followUps.get(selected.id) || []).map(summary)}};
  }

  return Object.freeze({lines, describe});
}));

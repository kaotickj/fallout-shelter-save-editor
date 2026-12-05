var key = [2815074099, 1725469378, 4039046167, 874293617, 3063605751, 3133984764, 4097598161, 3620741625];
var iv = sjcl.codec.hex.toBits("7475383967656A693334307438397532");
sjcl.beware["CBC mode is dangerous because it doesn't protect message integrity."]();
var isLoaded = false;
var vaultReadSequence = 0;

function validateVault(save) {
  function reference(value) { return value == null || ["string", "number", "boolean"].indexOf(typeof value) !== -1; }
  if (!save || typeof save !== "object" || Array.isArray(save) || !save.vault || !save.dwellers) {
    throw new Error("This is not a vault save. Open seasonal companion files in the Seasonal tab.");
  }
  if (!Array.isArray(save.dwellers.dwellers) || !Array.isArray(save.dwellers.actors) ||
      !save.vault.wasteland || !Array.isArray(save.vault.wasteland.teams) ||
      save.dwellers.dwellers.concat(save.dwellers.actors).some(function (row) {
        return !row || typeof row !== "object" || Array.isArray(row) || !reference(row.serializeId);
      }) ||
      save.vault.wasteland.teams.some(function (team) {
        return !team || !Array.isArray(team.dwellers) || !Array.isArray(team.actors) ||
          !team.dwellers.every(reference) || !team.actors.every(reference);
      })) {
    throw new Error("This vault has an unsupported resident or expedition structure. The current session was not replaced.");
  }
  return save;
}

function decodeVault(text) {
  var raw = text.replace(/^\uFEFF/, "").trim();
  if (raw.charAt(0) !== "{") {
    raw = sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(
      new sjcl.cipher.aes(key), sjcl.codec.base64.toBits(raw), iv));
  }
  return validateVault(saveJSON.parse(raw));
}

function editorScope() { return angular.element($('body').get(0)).scope(); }

function readVaultFile(file) {
  var scope = editorScope();
  if (scope.session && scope.session.bundleLoading) return;
  var ticket = ++vaultReadSequence;
  if (scope.sessionSourceStarted) scope.sessionSourceStarted("vault");
  scope.$applyAsync();
  backupFiles.read(file, function (error, record) {
    scope.$applyAsync(function () {
      if (ticket !== vaultReadSequence) return;
      try {
        if (error) throw error;
        var data = decodeVault(record.text);
        applyVault(scope, file.name, data, true);
        scope.registerOriginalFile("vault", record, data);
        scope.section = "vault";
      } catch (problem) {
        if (scope.session) scope.session.status = "[BLOCKED] " + problem.message;
        alert("Could not open save: " + problem.message);
      }
      if (scope.sessionSourceFinished) scope.sessionSourceFinished("vault");
    });
  });
}

function applyVault(scope, fileName, save, resetFilename) {
  if (save) validateVault(save);
  scope.save = save;
  scope.fileName = fileName;
  isLoaded = !!save;
  scope.closeDweller(); scope.closeOther(); scope.closeTeam(); scope.actor = {};
  if (scope.petDraft) scope.petDraft.stored = null;
  if (resetFilename) {
    document.getElementById("presetSaveName").value = fileName || "Vault1.sav";
    scope.$broadcast("vault:imported");
  }
}

var dwellerColorPattern = /^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function isDwellerColor(value) {
  return Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

function formatDwellerColor(value) {
  return isDwellerColor(value) ? (value & 0xffffff).toString(16).padStart(6, "0").toUpperCase() : "";
}

function parseDwellerColor(text, current) {
  if (typeof text !== "string" || !dwellerColorPattern.test(text)) return null;
  var hex = text.replace(/^#/, "");
  if (hex.length === 3) hex = hex.replace(/./g, digit => digit + digit);
  // Fallout Shelter stores the opacity in the high byte of the packed color.
  var alpha = isDwellerColor(current) ? current >>> 24 : 0xff;
  return alpha * 0x1000000 + parseInt(hex, 16);
}

function refreshDwellerColorPreviews() {
  // Let Angular render the selected resident's fields before updating swatches.
  $('.dweller_info .jscolor').each(function () {
    if (this.jscolor) this.jscolor.importColor();
  });
}

$(document).ready(function () {
  // Older preset links used a second '?' where a query normally uses '&'.
  var query = window.location.search.replace(/^(\?preset=[A-Za-z0-9_-]+)\?savename=/, "$1&savename=");
  var parameters = new URLSearchParams(query);
  if (parameters.has("preset") && parameters.has("savename"))
    preset(parameters.get("preset"), parameters.get("savename"));
});

function handleFileSelect(evt) {
  try {
    evt.stopPropagation(); evt.preventDefault();
    var file = evt.target.files[0];
    if (file) readVaultFile(file);
  } catch (error) { alert("Error: " + (error.message || error)); }
  finally { evt.target.value = null; }
}

function decrypt(evt, fileName, text) {
  edit(fileName, decodeVault(text), typeof backupFiles === "undefined" ? null : backupFiles.source(fileName, text));
}

function vaultExportFilename(fileName) {
  fileName = fileName.trim().replace(/\.(txt|json|bkp)$/i, "");
  if (!/\.sav$/i.test(fileName)) fileName += ".sav";
  if (typeof backupFiles !== "undefined") backupFiles.source(fileName, "");
  return fileName;
}

function encrypt(fileName, save) {
  fileName = vaultExportFilename(fileName);
  var compactJsonStr = saveJSON.stringify(save);
  var plainBits = sjcl.codec.utf8String.toBits(compactJsonStr);
  var prp = new sjcl.cipher.aes(key);
  var cipherBits = sjcl.mode.cbc.encrypt(prp, plainBits, iv);
  var base64Str = sjcl.codec.base64.fromBits(cipherBits);
  var verified = sjcl.codec.utf8String.fromBits(sjcl.mode.cbc.decrypt(prp, sjcl.codec.base64.toBits(base64Str), iv));
  if (verified !== compactJsonStr) throw Error("The encrypted vault did not match the current save.");
  var blob = new Blob([base64Str], {
    type: "text/plain"
  });
  saveAs(blob, fileName);
  // Presentation notification after serialization succeeds and export is handed
  // to the platform. It carries no save data and does not alter the export.
  if (typeof window !== "undefined" && typeof window.CustomEvent === "function" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new window.CustomEvent("terminal:export"));
  }
}

document.getElementById("sav_file").addEventListener("change", function (e) {
  $('.box').removeClass('hover').addClass('ready');

  handleFileSelect(e);
}, false);

document.ondragover = document.ondrop = function (e) {
  e.preventDefault();
  return false;
};

$('body .container .box')
  .on('dragover', function (e) {
    $('.box').addClass('hover');

  })
  .on('dragleave', function (e) {
    $('.box').removeClass('hover');

  })
  .on('drop', function (e) {
    $('.box').removeClass('hover').addClass('ready');

    if ($(e.target).closest('[data-seasonal-panel], [data-history-controls]').length) {
      e.preventDefault();
      return false;
    }

    var file = e.originalEvent.dataTransfer.files[0];
    if (file) readVaultFile(file);
    e.preventDefault();
    return false;
  });


// Modifications
function edit(fileName, save, sourceRecord) {
  validateVault(save);
  var scope = editorScope();
  function accept() {
    applyVault(scope, fileName, save, true);
    if (scope.registerOriginalFile && sourceRecord) scope.registerOriginalFile("vault", sourceRecord, save);
    scope.section = "vault";
  }
  if (scope.$root && scope.$root.$$phase) accept(); else scope.$apply(accept);
}

var app = angular.module('shelter', []);

app.controller('dwellerController', function ($scope) {
  $scope.section = 'vault';
  $scope.plannerView = {existing: false};
  if (typeof window !== "undefined" && window.location && typeof URLSearchParams !== "undefined") {
    var initialView = new URLSearchParams(window.location.search).get("view");
    if (initialView === "tools") $scope.section = "extras";
    if (initialView === "decryptor" || initialView === "disclaimer" || initialView === "about" || initialView === "radio" || initialView === "seasonal" || initialView === "changes" || initialView === "planner") $scope.section = initialView;
  }

  $scope.fileName = '';
  $scope.dweller = {};
  $scope.statsName = ['Unknown', 'S.', 'P.', 'E.', 'C.', 'I.', 'A.', 'L.'];
  $scope.other = {};
  $scope.wastelandTeams = [];
  $scope.wastelandTeams2 = [];
  $scope.team = {};
  $scope.actor = {};

  var _save = {},
    _lunchboxCount = 0,
    _handyCount = 0,
    _petCarrierCount = 0,
    _starterPackCount = 0,
    _vaultName = -1,
    _skinColor = null,
    _hairColor = null,
    _firstName = null,
    _otherName = null;

  Object.defineProperty($scope, 'firstName', {
    get: function () {
      return _firstName
    },
    set: function (val) {
      _firstName = val;
      if (val.trim().length == 0) {
        $scope.dweller.name = "Vault Dweller";
      }
      else {
        $scope.dweller.name = val;
      }
    }
  });

  Object.defineProperty($scope, 'otherName', {
    get: function () {
      return _otherName
    },
    set: function (val) {
      _otherName = val;
      if (val.trim().length == 0) {
        $scope.other.name = "Vault Other";
      }
      else {
        $scope.other.name = val;
      }
    }
  });

  Object.defineProperty($scope, 'vaultName', {
    get: function () {
      if (_vaultName == -1 && $scope.save !== undefined && $scope.save.vault !== undefined) _vaultName = parseInt($scope.save.vault.VaultName);
      return _vaultName
    },
    set: function (val) {
      if (val == null) val = 0;
      _vaultName = val;
      var str = "" + val;
      while (str.length < 3) str = "0" + str;
      $scope.save.vault.VaultName = str;
    }
  });

  $scope.dwellerColorPattern = dwellerColorPattern;
  Object.defineProperty($scope, 'skinColor', {
    get: function () {
      return _skinColor
    },
    set: function (val) {
      _skinColor = val;
      var color = parseDwellerColor(val, $scope.dweller.skinColor);
      if (color !== null) $scope.dweller.skinColor = color;
    }
  });

  Object.defineProperty($scope, 'hairColor', {
    get: function () {
      return _hairColor
    },
    set: function (val) {
      _hairColor = val;
      var color = parseDwellerColor(val, $scope.dweller.hairColor);
      if (color !== null) $scope.dweller.hairColor = color;
    }
  });

  Object.defineProperty($scope, 'save', {
    get: function () {
      return _save
    },
    set: function (val) {
      _save = val || {};
      $scope.wastelandTeams = [];
      $scope.wastelandTeams2 = [];
      _vaultName = -1;
      if (!val) { _lunchboxCount = _handyCount = _petCarrierCount = _starterPackCount = 0; return; }
      extractCount();
      extractTeams();
    }
  });

  Object.defineProperty($scope, 'lunchboxCount', {
    get: function () {
      return _lunchboxCount
    },
    set: function (val) {
      changeBoxCount(0, val);
    }
  });

  Object.defineProperty($scope, 'handyCount', {
    get: function () {
      return _handyCount
    },
    set: function (val) {
      changeBoxCount(1, val);
    }
  });

  Object.defineProperty($scope, 'petCarrierCount', {
    get: function () {
      return _petCarrierCount
    },
    set: function (val) {
      changeBoxCount(2, val);
    }
  });

  Object.defineProperty($scope, 'starterPackCount', {
    get: function () {
      return _starterPackCount
    },
    set: function (val) {
      changeBoxCount(3, val);
    }
  });


  // Pet instances use catalog-bound effects, not ID-only writes.
  var petDefinitions = Object.create(null);
  $scope.petCatalog = typeof shelterPetCatalog !== "undefined" ? shelterPetCatalog.pets : [];
  $scope.petCatalogVersion = typeof shelterPetCatalog !== "undefined" ? shelterPetCatalog.gameVersion : "";
  $scope.petCatalog.forEach(function (p) { petDefinitions[p.id] = p; });
  $scope.petDraft = {id: "", strength: "max", stored: null};
  $scope.petLabel = function (p) {
    return p.name + " | " + p.breed + " | " + (p.rarity === "None" ? "Unspecified rarity" : p.rarity) +
      (p.hidden ? " | Hidden" : "") + (p.craftOnly ? " | Craft-only" : "") +
      (p.lunchboxOnly ? " | Carrier-only" : "") + " [" + p.id + "]";
  };
  $scope.selectedPetDefinition = function () { return petDefinitions[$scope.petDraft.id]; };
  function selectedDweller() {
    var list = $scope.save && $scope.save.dwellers && $scope.save.dwellers.dwellers;
    return Array.isArray(list) && list.indexOf($scope.dweller) !== -1 ? $scope.dweller : null;
  }
  function completePet(pet) {
    return !!(pet && typeof pet === "object" && !Array.isArray(pet) &&
      typeof pet.id === "string" && pet.id.trim() && pet.type === "Pet" &&
      pet.extraData && typeof pet.extraData === "object" && !Array.isArray(pet.extraData) &&
      typeof pet.extraData.uniqueName === "string" && typeof pet.extraData.bonus === "string" &&
      pet.extraData.bonus.trim() && typeof pet.extraData.bonusValue === "number" && isFinite(pet.extraData.bonusValue));
  }
  function compatiblePet(pet) {
    if (!completePet(pet)) return false;
    var p = petDefinitions[pet.id];
    return !p || (pet.extraData.bonus === p.bonus && pet.extraData.bonusValue >= p.min && pet.extraData.bonusValue <= p.max);
  }
  function newPet(p, strength) {
    return {id:p.id,type:"Pet",hasBeenAssigned:false,hasRandonWeaponBeenAssigned:false,
      extraData:{uniqueName:p.name,bonus:p.bonus,bonusValue:strength==="min"?p.min:p.max}};
  }
  function inventoryItems() {
    var inventory = $scope.save && $scope.save.vault && $scope.save.vault.inventory;
    return inventory && Array.isArray(inventory.items) ? inventory.items : null;
  }
  function approveSpecial(p) {
    return !p.hidden || confirm("This pet is marked hidden in the extracted game data. Compatibility is not verified. Create it anyway?");
  }
  $scope.hasPetSlot = function () {
    var d=selectedDweller();
    return !!d && Object.prototype.hasOwnProperty.call(d,"equippedPet");
  };
  $scope.hasCompletePet = function () {
    var d=selectedDweller();
    return !!d && compatiblePet(d.equippedPet);
  };
  $scope.petEquipBlock = function () {
    var d=selectedDweller();
    if (!d) return "Select a dweller.";
    if ($scope.hasPetSlot()) return "Unequip the current pet first.";
    if (!d.experience || d.experience.currentLevel <= 0 || !d.health || !(d.health.healthValue > 0))
      return "Select a living adult dweller.";
    var queue=$scope.save.dwellerSpawner && $scope.save.dwellerSpawner.dwellersWaiting;
    if (!Array.isArray(queue)) return "Entrance queue format is unsupported.";
    if (queue.some(function(w){return w && w.charType==="Dweller" && w.dwellerId===d.serializeId;}))
      return "Admit this dweller into the vault in-game before equipping a pet.";
    return "";
  };
  $scope.canEquipPet = function () {
    return !$scope.petEquipBlock() && !!$scope.selectedPetDefinition();
  };
  $scope.storedPetChoices = function () {
    var items=inventoryItems();
    return items ? items.filter(compatiblePet) : [];
  };
  $scope.canEquipStoredPet = function () {
    var items=inventoryItems(), pet=$scope.petDraft.stored;
    return !$scope.petEquipBlock() && !!items && items.indexOf(pet)!==-1 && compatiblePet(pet);
  };
  $scope.equipStoredPet = function () {
    if (!$scope.canEquipStoredPet()) return;
    var items=inventoryItems(),pet=$scope.petDraft.stored;
    $scope.dweller.equippedPet=pet;
    items.splice(items.indexOf(pet),1);
    $scope.petDraft.stored=null;
  };
  $scope.canRepairPet = function () {
    var d=selectedDweller(), pet=d && d.equippedPet;
    return !!(pet && petDefinitions[pet.id] && !compatiblePet(pet));
  };
  $scope.equipPet = function () {
    var p=$scope.selectedPetDefinition();
    if ($scope.canEquipPet() && approveSpecial(p)) $scope.dweller.equippedPet=newPet(p,$scope.petDraft.strength);
  };
  $scope.addPetToStorage = function () {
    var p=$scope.selectedPetDefinition();
    if (!p || !selectedDweller()) return;
    var items=inventoryItems();
    if (!items) { alert("Unable to create pet: unsupported inventory format. No changes made."); return; }
    if (approveSpecial(p)) items.push(newPet(p,$scope.petDraft.strength));
  };
  $scope.repairPet = function () {
    if (!$scope.canRepairPet() || !confirm("Repair this pet using its verified catalog definition?")) return;
    var old=$scope.dweller.equippedPet, canonical=newPet(petDefinitions[old.id],"max");
    var repaired=Object.assign({},old,canonical);
    repaired.extraData=Object.assign({},old.extraData && typeof old.extraData==="object" &&
      !Array.isArray(old.extraData)?old.extraData:{},canonical.extraData);
    if (old.extraData && typeof old.extraData.uniqueName==="string" && old.extraData.uniqueName.trim())
      repaired.extraData.uniqueName=old.extraData.uniqueName;
    $scope.dweller.equippedPet=repaired;
  };
  $scope.unequipPet = function () {
    var d=selectedDweller();
    if (!d || !compatiblePet(d.equippedPet)) return;
    var items=inventoryItems();
    if (!items) { alert("Unable to return pet to storage: unsupported inventory format. No changes made."); return; }
    items.push(d.equippedPet); delete d.equippedPet;
  };
  $scope.removeInvalidPet = function () {
    var d=selectedDweller();
    if (!d || !$scope.hasPetSlot() || compatiblePet(d.equippedPet)) return;
    if (confirm("Remove this invalid pet record? It cannot safely be moved to storage.")) delete d.equippedPet;
  };

  // Management actions use the editor's existing scope and local save.
  $scope.overseerCatalog = typeof overseerCatalog !== "undefined" ? overseerCatalog : null;
  $scope.management = {type:"Weapon",id:"",quantity:1,search:"",query:"",rarityFilter:"",sort:"serializeId",name:"Vault",lastName:"Dweller",gender:2,rarity:"Normal",uniqueId:"",guide:"weapons"};
  function manage(fn){try{if(!$scope.overseerCatalog||typeof overseerOps==="undefined")throw Error("Management catalog unavailable.");fn();}catch(e){alert(e.message);}}
  $scope.inventoryChoices=function(){return $scope.overseerCatalog?overseerOps.choices($scope.overseerCatalog,$scope.management.type).filter(x=>x.id!=="Fist"):[];};
  $scope.inventoryRows=function(){var s=$scope.save;return s&&s.vault&&s.vault.inventory&&Array.isArray(s.vault.inventory.items)?s.vault.inventory.items:[];};
  $scope.changeInventory=function(append){if(!append&&!confirm("Set item quantity? Surplus items will be removed."))return;manage(()=>{var m=$scope.management;overseerOps.count($scope.save,$scope.overseerCatalog,m.type,m.id,m.quantity,append);});};
  $scope.removeInventory=function(item){if(confirm("Remove this stored item?"))manage(()=>overseerOps.remove($scope.save,item));};
  $scope.createResident=function(){manage(()=>{var m=$scope.management,def=$scope.overseerCatalog.unique.find(x=>x.id===m.uniqueId);if(def&&def.isHidden&&!confirm("Hidden character. Compatibility is unverified. Create anyway?"))return;overseerOps.create($scope.save,$scope.overseerCatalog,m);alert("Resident added to the entrance queue.");});};
  $scope.duplicateResident=function(){if(confirm("Create a new level-one dweller with this appearance and SPECIAL, without family, equipment or unique identity?"))manage(()=>{overseerOps.duplicate($scope.save,$scope.overseerCatalog,$scope.dweller);alert("Resident added to the entrance queue.");});};
  $scope.residentMatches=function(d){var m=$scope.management;return (!m.rarityFilter||d.rarity===m.rarityFilter)&&(!m.query||(d.name+" "+d.lastName+" "+d.serializeId).toLowerCase().includes(m.query.toLowerCase()));};
  $scope.appearanceChoices=function(kind){return $scope.overseerCatalog?$scope.overseerCatalog.appearance.filter(x=>x.attribute===kind&&x.gender===($scope.dweller.gender===1?2:1)):[];};
  $scope.setAppearance=function(kind,id){if($scope.appearanceChoices(kind).some(x=>x.id===id))$scope.dweller[kind==="Hair"?"hair":"faceMask"]=id;};
  $scope.clearFaceMask=function(){delete $scope.dweller.faceMask;};
  $scope.collectGuide=function(){manage(()=>overseerOps.collect($scope.save,$scope.overseerCatalog,$scope.management.guide));};
  $scope.exportStatistics=function(){manage(()=>saveAs(new Blob([overseerOps.csv($scope.save)],{type:"text/csv;charset=utf-8"}),"vault-dwellers.csv"));};

  $scope.setDwellerEquipment = function (type) {
    var weapon = type === "Weapon", draft = weapon ? "weaponId" : "outfitId";
    manage(function () {
      try {
        overseerOps.equipResident($scope.save, $scope.dweller, type, $scope.management[draft],
          weapon ? $scope.dwellerweaponlist : $scope.dwelleroutfitslist);
      } finally {
        $scope.management[draft] = $scope.dweller[weapon ? "equipedWeapon" : "equipedOutfit"]?.id;
      }
    });
  };

  $scope.editDweller = function (dweller) {
    $scope.dweller = dweller;
    $scope.dwellerLevelError = "";
    _firstName = $scope.dweller.name;
    $scope.management.weaponId = dweller.equipedWeapon?.id;
    $scope.management.outfitId = dweller.equipedOutfit?.id;
    _skinColor = formatDwellerColor(dweller.skinColor);
    _hairColor = formatDwellerColor(dweller.hairColor);
    setTimeout(refreshDwellerColorPreviews, 0);
  };

  $scope.editOthers = function (other) {
    $scope.other = other;
    _otherName = $scope.other.name;
  };

  $scope.inspectActor = function (actor) {
    if ($scope.save.dwellers.actors.indexOf(actor) === -1) return;
    $scope.editOthers(actor);
    $scope.section = "Others";
  };

  $scope.maxhappinessAll = function () {
    manage(function () {
      overseerOps.maxHappiness($scope.save);
      alert("Dweller happiness set to 100.");
    });
  };

  $scope.healAll = function () {
    manage(function () {
      var count = overseerOps.healAll($scope.save);
      alert(count ? "Restored health and removed radiation for " + count + " living dwellers." : "No living dwellers to heal.");
    });
  };

  $scope.maxSpecialAll = function () {
    manage(function () {
      overseerOps.maxSpecial($scope.save.dwellers.dwellers);
      alert("All seven SPECIAL stats set to 10.");
    });
  };

  $scope.maxSpecial = function () {
    manage(function () { overseerOps.maxSpecial([$scope.dweller]); });
  };

  $scope.removeRocks = function () {
    var vault = $scope.save.vault;
    if (!vault || !Array.isArray(vault.rocks)) {
      alert("Rock removal unavailable. This vault has no supported rock list.");
      return;
    }
    if (!vault.rocks.length) {
      alert("This vault has no saved rocks.");
      return;
    }
    vault.rocks = [];
    alert("Removed the vault's rocks.");
  };

  $scope.closeDweller = function (dweller) {
    $scope.dweller = {};
    $scope.dwellerLevelError = "";
  };

  $scope.setIndividualLevel = function (value) {
    var row = $scope.dweller, save = $scope.save;
    var roster = save.dwellers?.dwellers;
    $scope.dwellerLevelError = "";
    if (!Array.isArray(roster) || !roster.includes(row) || !row.experience ||
        !Number.isInteger(value) || value < 1 || value > 50) return;
    try {
      if (dwellerBatch.supportedVersion(save)) {
        var person = dwellerBatch.eligibility(save)[roster.indexOf(row)];
        if (person.reason) throw Error(person.reason + ". Choose an admitted living adult.");
        dwellerBatch.applyLevel(row, value);
      } else {
        row.experience.currentLevel = value;
      }
    } catch (error) {
      $scope.dwellerLevelError = error.message;
    }
  };

  $scope.editTeam = function (team) {
    $scope.team = team;
  };

  $scope.closeTeam = function () {
    $scope.team = {};
  };

  $scope.dwellerExpedition = function () {
    var matching = $scope.wastelandTeams.filter(function (team) { return team.dweller === $scope.dweller; });
    return matching.length === 1 ? matching[0] : null;
  };

  $scope.openDwellerExpedition = function () {
    var current = $scope.dwellerExpedition();
    if (!current) return;
    $scope.editTeam(current);
    $scope.section = "wastelandD";
  };

  $scope.closeOther = function () {
    $scope.other = {};
  };

  $scope.download = function () {
    if ($scope.sessionExport) { $scope.sessionExport(); return; }
    try { encrypt(document.getElementById("presetSaveName").value, $scope.save); } catch(e) { alert("Export blocked: " + (e.message || e)); }
  };

  $scope.clearemergency = function () {
    // Preserve the established reload-based operation. The game owns emergency
    // tasks and completion bookkeeping; leave those records intact here.
    var rooms = $scope.save.vault && $scope.save.vault.rooms;
    if (!Array.isArray(rooms) || rooms.some(function (room) {
      return !room || typeof room !== "object" || Array.isArray(room) ||
        typeof room.currentStateName !== "string" || !room.currentStateName.trim();
    })) {
      alert("Emergency clearing unavailable. This vault has unsupported room states.");
      return;
    }
    var reset = rooms.filter(function (room) { return room.currentStateName !== "Idle"; });
    if (!reset.length) {
      alert("The saved room states are already idle.");
      return;
    }
    reset.forEach(function (room) { room.currentStateName = "Idle"; });
    alert("Emergency-clearing changes prepared. Save vault, then load the exported save in Fallout Shelter to apply them.");
  };

  $scope.acceptdwellersWaiting = function () {
    manage(function () {
      var count = overseerOps.acceptWaiting($scope.save);
      alert(count ? "Prepared " + count + " waiting dwellers for admission when the vault loads." :
        "No eligible waiting dwellers found.");
    });
  };

  $scope.unlockthemes = function () {
    var themes = $scope.save.survivalW?.collectedThemes?.themeList;
    if (themes === undefined || (Array.isArray(themes) && !themes.length)) {
      alert("This vault has no saved theme recipes to complete.");
      return;
    }
    var ids = new Set();
    if (!Array.isArray(themes) || themes.some(function (theme) {
      var data = theme && theme.extraData;
      if (!theme || theme.type !== "Theme" || typeof theme.id !== "string" || !theme.id ||
          ids.has(theme.id) || !data || typeof data !== "object" || Array.isArray(data) ||
          !Number.isSafeInteger(data.partsCollectedCount) || data.partsCollectedCount < 0 ||
          saveJSON.numberToken(data, "partsCollectedCount") !== String(data.partsCollectedCount) ||
          (data.IsNew !== undefined && typeof data.IsNew !== "boolean")) return true;
      ids.add(theme.id);
      return false;
    })) {
      alert("Theme recipe completion unavailable. This vault has unsupported theme records.");
      return;
    }
    var incomplete = themes.filter(function (theme) { return theme.extraData.partsCollectedCount < 9; });
    if (!incomplete.length) {
      alert("All saved theme recipes already have their parts.");
      return;
    }
    incomplete.forEach(function (theme) {
      theme.extraData.partsCollectedCount = 9;
      theme.extraData.IsNew = true;
    });
    alert("Completed saved theme recipe parts. Finish crafting those themes in Fallout Shelter.");
  };


  $scope.unlockrooms = function () {
    manage(function () {
      var count = overseerOps.unlockRooms($scope.save);
      alert(count ? "Unlocked " + count + " room types." : "Supported room types are already unlocked.");
    });
  };

  $scope.recipeCatalogAvailable = typeof recipeCatalogUpdate !== "undefined" && Array.isArray(recipeCatalogUpdate.additionalRecipes);
  $scope.recipeCatalogVersion = $scope.recipeCatalogAvailable ? recipeCatalogUpdate.gameVersion : "unavailable";
  $scope.recipeCatalogCount = 301 + ($scope.recipeCatalogAvailable ? recipeCatalogUpdate.additionalRecipes.length : 0);

  $scope.unlockrecipes = function (legacyOnly) {
    if (!legacyOnly && !$scope.recipeCatalogAvailable) {
      alert("Expanded recipe catalog unavailable. Reload the editor or use Legacy. No recipes changed.");
      return;
    }
    var survival = $scope.save && $scope.save.survivalW;
    if (!survival || typeof survival !== "object" || Array.isArray(survival)) {
      alert("Unable to unlock recipes: unsupported save format. No recipes changed.");
      return;
    }

    var existing = survival.recipes;
    // Older saves and the bundled presets may omit the recipes field.
    if (existing === undefined) {
      existing = [];
    } else if (!Array.isArray(existing) || existing.some(function (recipe) {
      return typeof recipe !== "string";
    })) {
      alert("Unable to unlock recipes: unsupported recipe format. No recipes changed.");
      return;
    }

    var knownRecipes = [
      "Shotgun_Rusty",
      "Railgun",
      "LaserPistol_Focused",
      "PlasmaThrower_Boosted",
      "PlasmaThrower_Overcharged",
      "PipePistol_LittleBrother",
      "CombatShotgun_Hardened",
      "Flamer_Rusty",
      "LaserRifle_Tuned",
      "HuntingRifle_OlPainless",
      "PlasmaRifle_Focused",
      "PipeRifle",
      "JunkJet_Tactical",
      "InstitutePistol_Improved",
      "BBGun_RedRocket",
      "032Pistol_Hardened",
      "InstitutePistol_Apotheosis",
      "InstitutePistol_Scattered",
      "InstituteRifle_Excited",
      "PipeRifle_Long",
      "GatlingLaser",
      "PlasmaThrower_DragonsMaw",
      "PlasmaRifle",
      "AssaultRifle_Rusty",
      "AlienBlaster_Destabilizer",
      "Fatman_Guided",
      "Melee_RaiderSword",
      "SniperRifle_Hardened",
      "Melee_BaseballBat",
      "PlasmaRifle_MeanGreenMonster",
      "032Pistol_WildBillsSidearm",
      "GaussRifle",
      "LaserRifle_WaserWifle",
      "InstitutePistol_Scoped",
      "Flamer_Pressurized",
      "AssaultRifle_ArmorPiercing",
      "Railgun_Rusty",
      "Minigun_Hardened",
      "InstituteRifle_VirgilsRifle",
      "JunkJet_Electrified",
      "Flamer_Hardened",
      "GatlingLaser_Focused",
      "Magnum_Hardened",
      "Railgun_Railmaster",
      "Melee_PoolCue",
      "Minigun_Enhanced",
      "GaussRifle_Rusty",
      "JunkJet_RecoilCompensated",
      "Pistol_LoneWanderer",
      "MissilLauncher",
      "LaserPistol",
      "InstitutePistol_Incendiary",
      "BBGun_ArmorPiercing",
      "Rifle_ArmorPiercing",
      "AssaultRifle_Enhanced",
      "LaserRifle_Rusty",
      "CombatShotgun",
      "GatlingLaser_Tuned",
      "SawedOffShotgun_Hardened",
      "PlasmaThrower_Agitated",
      "Magnum_Blackhawk",
      "AssaultRifle_Infiltrator",
      "PlasmaPistol_MPLXNovasurge",
      "HuntingRifle_ArmorPiercing",
      "Railgun_Enhanced",
      "SniperRifle_Enhanced",
      "GaussRifle_Accelerated",
      "PlasmaThrower_Tactical",
      "CombatShotgun_Rusty",
      "PipeRifle_Bayoneted",
      "GaussRifle_Hardened",
      "PlasmaThrower",
      "AlienBlaster_Focused",
      "SawedOffShotgun_Kneecapper",
      "Flamer_Enhanced",
      "Railgun_Hardened",
      "GaussRifle_Magnetro4000",
      "PipePistol_Auto",
      "SniperRifle_ArmorPiercing",
      "PipeRifle_NightVision",
      "MissilLauncher_Enhanced",
      "PipeRifle_Calibrated",
      "LaserMusket",
      "Rifle_Hardened",
      "Fatman_Enhanced",
      "JunkJet",
      "PlasmaRifle_Amplified",
      "Minigun_Rusty",
      "Melee_FireHydrantBat",
      "GatlingLaser_Amplified",
      "JunkJet_Flaming",
      "Shotgun_DoubleBarrelled",
      "LaserPistol_Amplified",
      "AlienBlaster_Amplified",
      "InstituteRifle_NightVision",
      "SniperRifle_VictoryRifle",
      "PlasmaPistol",
      "Minigun_LeadBelcher",
      "Melee_ButcherKnife",
      "AssaultRifle",
      "Shotgun_Hardened",
      "MissilLauncher_Hardened",
      "LaserRifle_Focused",
      "AlienBlaster",
      "Melee_Pickaxe",
      "032Pistol_ArmorPiercing",
      "SniperRifle",
      "Pistol_ArmorPiercing",
      "PlasmaPistol_Tuned",
      "Melee_KitchenKnife",
      "AssaultRifle_Hardened",
      "Fatman_Hardened",
      "Shotgun_FarmersDaughter",
      "CombatShotgun_CharonsShotgun",
      "AlienBlaster_Rusty",
      "GatlingLaser_Vengeance",
      "InstituteRifle_Long",
      "JunkJet_TechniciansRevenge",
      "LaserPistol_SmugglersEnd",
      "Flamer_Burnmaster",
      "SniperRifle_Rusty",
      "InstituteRifle",
      "MissilLauncher_MissLauncher",
      "InstituteRifle_Targeting",
      "Fatman_Rusty",
      "Rifle_LincolnsRepeater",
      "PipeRifle_BigSister",
      "Fatman",
      "GatlingLaser_Rusty",
      "Fatman_Mirv",
      "PlasmaPistol_Focused",
      "Shotgun_Enhanced",
      "PipePistol_Scoped",
      "Minigun",
      "InstitutePistol",
      "ProfessorSpecial",
      "PiperSpecial",
      "AllNightware_Lucky",
      "KnightSpecial",
      "BowlingShirt",
      "HunterGear_Bounty",
      "BattleArmor_Sturdy",
      "ColonelSpecial",
      "UtilityJumpsuit_Sturdy",
      "DooWopOutfit",
      "PowerArmor_51f",
      "PowerArmor_MkVI",
      "PowerArmor_51d",
      "PowerArmor_51a",
      "BishopSpecial",
      "FlightSuit_Advanced",
      "SodaFountainDress",
      "HandymanJumpsuit_Expert",
      "HandymanJumpsuit_Advanced",
      "GreaserSpecial",
      "ThreedogSpecial",
      "WastelandSurgeon_Doctor",
      "PowerArmor_T45f",
      "CromwellSpecial",
      "PowerArmor_T45d",
      "WandererArmor_Sturdy",
      "LifeguardOutfit",
      "WrestlerSpecial",
      "EngineerSpecial",
      "MilitaryJumpsuit_Officer",
      "PrestonSpecial",
      "HazmatSuit_Heavy",
      "CombatArmor_Heavy",
      "RaiderArmor_Sturdy",
      "SlasherSpecial",
      "AlistairSpecial",
      "SurvivorSpecial",
      "AllNightware_Naughty",
      "InstituteJumper_Advanced",
      "SurgeonSpecial",
      "MayorSpecial",
      "RiotGear_Sturdy",
      "ScifiSpecial",
      "MetalArmor_Sturdy",
      "BOSUniform",
      "SynthArmor_Heavy",
      "Vest",
      "BittercupSpecial",
      "SoldierSpecial",
      "UtilityJumpsuit_Heavy",
      "HunterGear_Mutant",
      "AbrahamSpecial",
      "EulogyJonesSpecial",
      "PowerArmor_MkIV",
      "BaseballUniform",
      "PowerArmor_T60a",
      "PowerArmor_T60d",
      "FormalWear_Lucky",
      "PowerArmor_T60f",
      "Swimsuit",
      "LabCoat_Expert",
      "LabCoat_Advanced",
      "EmpressSpecial",
      "LibrarianSpecial",
      "KingSpecial",
      "MilitaryJumpsuit_Commander",
      "ScribeRobe",
      "BOSUniform_Expert",
      "LucasSpecial",
      "PrinceSpecial",
      "WandererArmor_Heavy",
      "RadiationSuit_Expert",
      "ScientistScrubs_Commander",
      "HazmatSuit_Sturdy",
      "MetalArmor_Heavy",
      "ButchSpecial",
      "ComedianSpecial",
      "RaiderArmor_Heavy",
      "FlightSuit_Expert",
      "SportsfanSpecial",
      "RothchildSpecial",
      "LabCoat",
      "BattleArmor",
      "BattleArmor_Heavy",
      "CombatArmor",
      "CombatArmor_Sturdy",
      "WandererArmor",
      "RaiderArmor",
      "WastelandSurgeon",
      "HunterGear_Treasure",
      "RiotGear",
      "RiotGear_Heavy",
      "SequinDress",
      "WastelandSurgeon_Settler",
      "HandymanJumpsuit",
      "MechanicJumpsuit",
      "InstituteJumper_Expert",
      "UtilityJumpsuit",
      "AllNightware",
      "WorkDress",
      "MilitaryJumpsuit",
      "FormalWear",
      "FormalWear_Fancy",
      "CheckeredShirt",
      "SweaterVest",
      "PowerArmor",
      "PowerArmor_MkI",
      "ScribeRobe_Initiate",
      "ScribeRobe_Elder",
      "RadiationSuit_Advanced",
      "RadiationSuit",
      "MoviefanSpecial",
      "NinjaSuit",
      "FlightSuit",
      "HazmatSuit",
      "BOSUniform_Advanced",
      "ScientistScrubs_Officer",
      "ScientistScrubs",
      "PolkaDotDress",
      "032Pistol",
      "032Pistol_Enhanced",
      "032Pistol_Rusty",
      "AlienBlaster_Tuned",
      "BBGun",
      "BBGun_Enhanced",
      "BBGun_Hardened",
      "BBGun_Rusty",
      "CombatShotgun_DoubleBarrelled",
      "CombatShotgun_Enhanced",
      "Flamer",
      "GaussRifle_Enhanced",
      "HuntingRifle",
      "HuntingRifle_Enhanced",
      "HuntingRifle_Hardened",
      "HuntingRifle_Rusty",
      "LaserPistol_Rusty",
      "LaserPistol_Tuned",
      "LaserRifle",
      "LaserRifle_Amplified",
      "Magnum",
      "Magnum_ArmorPiercing",
      "Magnum_Enhanced",
      "Magnum_Rusty",
      "Minigun_ArmorPiercing",
      "MissilLauncher_Guided",
      "MissilLauncher_Rusty",
      "PipePistol",
      "PipePistol_HairTrigger",
      "PipePistol_Heavy",
      "Pistol",
      "Pistol_Enhanced",
      "Pistol_Hardened",
      "Pistol_Rusty",
      "PlasmaPistol_Amplified",
      "PlasmaPistol_Rusty",
      "PlasmaRifle_Rusty",
      "PlasmaRifle_Tuned",
      "Railgun_Accelerated",
      "Rifle",
      "Rifle_Enhanced",
      "Rifle_Rusty",
      "SawedOffShotgun",
      "SawedOffShotgun_DoubleBarrelled",
      "SawedOffShotgun_Enhanced",
      "SawedOffShotgun_Rusty",
      "Shotgun"];

    if (!legacyOnly) {
      knownRecipes = knownRecipes.concat(recipeCatalogUpdate.additionalRecipes);
    }

    // Preserve existing IDs and their order, including recipes from newer game versions.
    // Only append missing catalog IDs; repeated activation must not add duplicates.
    var merged = existing.slice();
    knownRecipes.forEach(function (recipe) {
      if (merged.indexOf(recipe) === -1) {
        merged.push(recipe);
      }
    });
    survival.recipes = merged;
    alert("Added " + (merged.length - existing.length) + " missing recipes from the " + (legacyOnly ? "legacy" : $scope.recipeCatalogVersion) + " catalog. Existing unlocks preserved!");
  };

  // Import must not rewrite box order, unknown types, counts, or parallel deck names.
  var boxLayout = null;
  function ordinaryBoxType(type, index, types) {
    return Number.isInteger(type) && type >= 0 && type <= 3 &&
      saveJSON.numberToken(types, index) === String(type);
  }
  function supportedBoxLayout() {
    var v = $scope.save.vault;
    if (!v || !Number.isSafeInteger(v.LunchBoxesCount) || v.LunchBoxesCount < 0 ||
        v.LunchBoxesCount > 2147483647 || saveJSON.numberToken(v, "LunchBoxesCount") !== String(v.LunchBoxesCount)) return null;
    var version = String($scope.save.appVersion || "").trim();
    var types = v.LunchBoxesByType, decks = v.LunchBoxDeckNames;
    var legacy = version !== "2.7.0" && v.SeasonPassLunchboxClaims === undefined &&
      !$scope.save.seasonId && !v.seasonId;
    // Before the typed list was introduced, the game read this count as ordinary lunch boxes.
    if (types === undefined && decks === undefined && legacy && (!version || /^1(?:\.\d+){1,2}$/.test(version))) return "count";
    if (!Array.isArray(types) || v.LunchBoxesCount !== types.length || !types.every(ordinaryBoxType)) return null;
    // Verified 2.7.0 normal and experimental controls use "Normal" for types 0–3.
    if (decks !== undefined) return version === "2.7.0" && Array.isArray(decks) &&
      decks.length === types.length && decks.every(function (deck) { return deck === "Normal"; }) ? "types" : null;
    return legacy ? "types" : null;
  }
  function extractCount() {
    var v = $scope.save.vault, types = v && v.LunchBoxesByType;
    var counts = [0,0,0,0];
    boxLayout = supportedBoxLayout();
    if (boxLayout === "count") counts[0] = v.LunchBoxesCount;
    if (Array.isArray(types)) types.forEach(function (type, index) {
      if (ordinaryBoxType(type, index, types)) counts[type]++;
    });
    _lunchboxCount = counts[0]; _handyCount = counts[1];
    _petCarrierCount = counts[2]; _starterPackCount = counts[3];
  }
  $scope.boxCountOnly = function () { return !!$scope.save.vault && boxLayout === "count"; };
  $scope.boxEditBlocked = function (type) {
    return !$scope.save.vault || !boxLayout || (boxLayout === "count" && type !== undefined && type !== 0);
  };
  function changeBoxCount(type, val) {
    if (!Number.isSafeInteger(val) || val < 0 || val > 100000) return;
    var layout = supportedBoxLayout();
    if (!layout || (layout === "count" && type !== 0)) return;
    var v = $scope.save.vault, original = v.LunchBoxesByType;
    if (layout === "count") {
      if (v.LunchBoxesCount !== val) v.LunchBoxesCount = _lunchboxCount = val;
      return;
    }
    var count = original.filter(function(t) { return t === type; }).length;
    if (count === val) return;
    var next = [], decks = Array.isArray(v.LunchBoxDeckNames) ? [] : null, kept = 0;
    original.forEach(function (value, index) {
      if (value === type) {
        if (kept === val) return;
        kept++;
      }
      next.push(value);
      if (decks) decks.push(v.LunchBoxDeckNames[index]);
    });
    for (; kept < val; kept++) { next.push(type); if (decks) decks.push("Normal"); }
    v.LunchBoxesByType = next;
    if(decks) v.LunchBoxDeckNames = decks;
    v.LunchBoxesCount = next.length;
    extractCount();
  }

  function extractTeams() {
    var teams = $scope.save.vault.wasteland.teams;
    if (!teams.length) return;
    // IDs from older saves may be strings. Keep the dweller and actor namespaces
    // independent, and skip ambiguous matches rather than selecting by order.
    function id(value) {
      if (typeof value === "string" && /^[0-9]+$/.test(value)) value = Number(value);
      return Number.isSafeInteger(value) && value >= 0 ? value : null;
    }
    function index(rows) {
      var indexed = new Map();
      rows.forEach(function (row) {
        var key = id(row.serializeId);
        if (key !== null) indexed.set(key, indexed.has(key) ? null : row);
      });
      return indexed;
    }
    function members(references, indexed) {
      return Array.from(new Set(references.map(id))).map(function (key) { return indexed.get(key); }).filter(Boolean);
    }
    var dwellers = index($scope.save.dwellers.dwellers);
    var actors = index($scope.save.dwellers.actors);
    teams.forEach(function (team) {
      members(team.dwellers, dwellers).forEach(function (dweller) {
        $scope.wastelandTeams.push({record: team, dweller: dweller});
      });
      members(team.actors, actors).forEach(function (actor) {
        if (id(actor.characterType) === 2) $scope.wastelandTeams2.push({record: team, actor: actor});
      });
    });
  }

  $scope.dwellerweaponlist = {
    "032Pistol": '.32 Pistol',
    Pistol: '10mm Pistol',
    GaussRifle_Accelerated: 'Accelerated Gauss Rifle',
    Railgun_Accelerated: 'Accelerated Railway Rifle',
    PlasmaThrower_Agitated: 'Agitated Plasma Thrower',
    AlienBlaster: 'Alien Blaster',
    AmataPistol: "Amata's Pistol",
    AlienBlaster_Amplified: 'Amplified Alien Blaster',
    GatlingLaser_Amplified: 'Amplified Gatling Laser',
    LaserPistol_Amplified: 'Amplified Laser Pistol',
    LaserRifle_Amplified: 'Amplified Laser Rifle',
    PlasmaPistol_Amplified: 'Amplified Plasma Pistol',
    PlasmaRifle_Amplified: 'Amplified Plasma Rifle',
    InstitutePistol_Apotheosis: 'Apotheosis',
    "032Pistol_ArmorPiercing": 'Armor Piercing .32 Pistol',
    Pistol_ArmorPiercing: 'Armor Piercing 10mm Pistol',
    AssaultRifle_ArmorPiercing: 'Armor Piercing Assault Rifle',
    BBGun_ArmorPiercing: 'Armor Piercing BB Gun',
    HuntingRifle_ArmorPiercing: 'Armor Piercing Hunting Rifle',
    Rifle_ArmorPiercing: 'Armor Piercing Lever-Action Rifle',
    Minigun_ArmorPiercing: 'Armor Piercing Minigun',
    Magnum_ArmorPiercing: 'Armor Piercing Scoped .44',
    SniperRifle_ArmorPiercing: 'Armor Piercing Sniper Rifle',
    AssaultRifle: 'Assault Rifle',
    PipePistol_Auto: 'Auto Pipe Pistol',
    Melee_BaseballBat: 'Baseball Bat',
    PipeRifle_Bayoneted: 'Bayoneted Pipe Rifle',
    BBGun: 'BB Gun',
    PipeRifle_BigSister: 'Big Sister',
    Magnum_Blackhawk: 'Blackhawk',
    PlasmaThrower_Boosted: 'Boosted Plasma Thrower',
    Flamer_Burnmaster: 'Burnmaster',
    Melee_ButcherKnife: 'Butcher Knife',
    PipeRifle_Calibrated: 'Calibrated Pipe Rifle',
    CombatShotgun_CharonsShotgun: "Charon's Shotgun",
    CombatShotgun: 'Combat Shotgun',
    AlienBlaster_Destabilizer: 'Destabilizer',
    CombatShotgun_DoubleBarrelled: 'Double-Barrel Combat Shotgun',
    SawedOffShotgun_DoubleBarrelled: 'Double-Barrel Sawed-Off Shotgun',
    Shotgun_DoubleBarrelled: 'Double-Barrel Shotgun',
    PlasmaThrower_DragonsMaw: "Dragon's Maw",
    JunkJet_Electrified: 'Electrified Junk Jet',
    "032Pistol_Enhanced": 'Enhanced .32 Pistol',
    Pistol_Enhanced: 'Enhanced 10mm Pistol',
    AssaultRifle_Enhanced: 'Enhanced Assault Rifle',
    BBGun_Enhanced: 'Enhanced BB Gun',
    CombatShotgun_Enhanced: 'Enhanced Combat Shotgun',
    Fatman_Enhanced: 'Enhanced Fat Man',
    Flamer_Enhanced: 'Enhanced Flamer',
    GaussRifle_Enhanced: 'Enhanced Gauss Rifle',
    HuntingRifle_Enhanced: 'Enhanced Hunting Rifle',
    Rifle_Enhanced: 'Enhanced Lever-Action Rifle',
    Minigun_Enhanced: 'Enhanced Minigun',
    MissilLauncher_Enhanced: 'Enhanced Missile Launcher',
    Railgun_Enhanced: 'Enhanced Railway Rifle',
    SawedOffShotgun_Enhanced: 'Enhanced Sawed-Off Shotgun',
    Magnum_Enhanced: 'Enhanced Scoped .44',
    Shotgun_Enhanced: 'Enhanced Shotgun',
    SniperRifle_Enhanced: 'Enhanced Sniper Rifle',
    InstituteRifle_Excited: 'Excited Institute Rifle',
    Shotgun_FarmersDaughter: "Farmer's Daughter",
    Fatman: 'Fat Man',
    Melee_FireHydrantBat: 'Fire Hydrant Bat',
    Fist: 'Fist',
    Flamer: 'Flamer',
    JunkJet_Flaming: 'Flaming Junk Jet',
    AlienBlaster_Focused: 'Focused Alien Blaster',
    GatlingLaser_Focused: 'Focused Gatling Laser',
    LaserPistol_Focused: 'Focused Laser Pistol',
    LaserRifle_Focused: 'Focused Laser Rifle',
    PlasmaPistol_Focused: 'Focused Plasma Pistol',
    PlasmaRifle_Focused: 'Focused Plasma Rifle',
    GatlingLaser: 'Gatling Laser',
    GaussRifle: 'Gauss Rifle',
    Fatman_Guided: 'Guided Fat Man',
    MissilLauncher_Guided: 'Guided Missile Launcher',
    PipePistol_HairTrigger: 'Hair Trigger Pipe Pistol',
    "032Pistol_Hardened": 'Hardened .32 Pistol',
    Pistol_Hardened: 'Hardened 10mm Pistol',
    AssaultRifle_Hardened: 'Hardened Assault Rifle',
    BBGun_Hardened: 'Hardened BB Gun',
    CombatShotgun_Hardened: 'Hardened Combat Shotgun',
    Fatman_Hardened: 'Hardened Fat Man',
    Flamer_Hardened: 'Hardened Flamer',
    GaussRifle_Hardened: 'Hardened Gauss Rifle',
    HuntingRifle_Hardened: 'Hardened Hunting Rifle',
    Rifle_Hardened: 'Hardened Lever-Action Rifle',
    Minigun_Hardened: 'Hardened Minigun',
    MissilLauncher_Hardened: 'Hardened Missile Launcher',
    Railgun_Hardened: 'Hardened Railway Rifle',
    SawedOffShotgun_Hardened: 'Hardened Sawed-Off Shotgun',
    Magnum_Hardened: 'Hardened Scoped .44',
    Shotgun_Hardened: 'Hardened Shotgun',
    SniperRifle_Hardened: 'Hardened Sniper Rifle',
    PipePistol_Heavy: 'Heavy Pipe Pistol',
    LeverActionRifle_Henrietta: 'Henrietta',
    HuntingRifle: 'Hunting Rifle',
    InstitutePistol_Improved: 'Improved Institute Pistol',
    InstitutePistol_Incendiary: 'Incendiary Institute Pistol',
    AssaultRifle_Infiltrator: 'Infiltrator',
    InstitutePistol: 'Institute Pistol',
    InstituteRifle: 'Institute Rifle',
    JunkJet: 'Junk Jet',
    Melee_KitchenKnife: 'Kitchen Knife',
    SawedOffShotgun_Kneecapper: 'Kneecapper',
    LaserMusket: 'Laser Musket',
    LaserPistol: 'Laser Pistol',
    LaserRifle: 'Laser Rifle',
    Minigun_LeadBelcher: 'Lead Belcher',
    Rifle: 'Lever-Action Rifle',
    Rifle_LincolnsRepeater: "Lincoln's Repeater",
    PipePistol_LittleBrother: 'Little Brother',
    Pistol_LoneWanderer: 'Lone Wanderer',
    InstituteRifle_Long: 'Long Institute Rifle',
    PipeRifle_Long: 'Long Pipe Rifle',
    GaussRifle_Magnetro4000: 'Magnetron 4000',
    PlasmaRifle_MeanGreenMonster: 'Mean Green Monster',
    Minigun: 'Minigun',
    Fatman_Mirv: 'MIRV',
    MissilLauncher_MissLauncher: 'Miss Launcher',
    MissilLauncher: 'Missile Launcher',
    PlasmaPistol_MPLXNovasurge: 'MPXL Novasurge',
    InstituteRifle_NightVision: 'Night-Vision Institute Rifle',
    PipeRifle_NightVision: 'Night-Vision Pipe Rifle',
    HuntingRifle_OlPainless: "Ol' Painless",
    PlasmaThrower_Overcharged: 'Overcharged Plasma Thrower',
    Melee_Pickaxe: 'Pickaxe',
    PipePistol: 'Pipe Pistol',
    PipeRifle: 'Pipe Rifle',
    PlasmaPistol: 'Plasma Pistol',
    PlasmaRifle: 'Plasma Rifle',
    PlasmaThrower: 'Plasma Thrower',
    PoliceBaton: 'PoliceBaton',
    Melee_PoolCue: 'Pool Cue',
    Flamer_Pressurized: 'Pressurized Flamer',
    Railgun_Railmaster: 'Railmaster',
    Railgun: 'Railway Rifle',
    JunkJet_RecoilCompensated: 'Recoil Compensated Junk Jet',
    BBGun_RedRocket: 'Red Rocket',
    Melee_RaiderSword: 'Relentless Raider Sword',
    "032Pistol_Rusty": 'Rusty .32 Pistol',
    Pistol_Rusty: 'Rusty 10mm Pistol',
    AlienBlaster_Rusty: 'Rusty Alien Blaster',
    AssaultRifle_Rusty: 'Rusty Assault Rifle',
    BBGun_Rusty: 'Rusty BB Gun',
    CombatShotgun_Rusty: 'Rusty Combat Shotgun',
    Fatman_Rusty: 'Rusty Fat Man',
    Flamer_Rusty: 'Rusty Flamer',
    GatlingLaser_Rusty: 'Rusty Gatling Laser',
    GaussRifle_Rusty: 'Rusty Gauss Rifle',
    HuntingRifle_Rusty: 'Rusty Hunting Rifle',
    LaserPistol_Rusty: 'Rusty Laser Pistol',
    LaserRifle_Rusty: 'Rusty Laser Rifle',
    Rifle_Rusty: 'Rusty Lever-Action Rifle',
    Minigun_Rusty: 'Rusty Minigun',
    MissilLauncher_Rusty: 'Rusty Missile Launcher',
    PlasmaPistol_Rusty: 'Rusty Plasma Pistol',
    PlasmaRifle_Rusty: 'Rusty Plasma Rifle',
    Railgun_Rusty: 'Rusty Railway Rifle',
    SawedOffShotgun_Rusty: 'Rusty Sawed-Off Shotgun',
    Magnum_Rusty: 'Rusty Scoped .44',
    Shotgun_Rusty: 'Rusty Shotgun',
    SniperRifle_Rusty: 'Rusty Sniper Rifle',
    SawedOffShotgun: 'Sawed-Off Shotgun',
    InstitutePistol_Scattered: 'Scattered Institute Pistol',
    Magnum: 'Scoped .44',
    InstitutePistol_Scoped: 'Scoped Institute Pistol',
    PipePistol_Scoped: 'Scoped Pipe Pistol',
    Shotgun: 'Shotgun',
    LaserPistol_SmugglersEnd: "Smuggler's End",
    BumperSword: 'Sniper Rifle',
    SniperRifle: 'Sniper Rifle',
    JunkJet_Tactical: 'Tactical Junk Jet',
    PlasmaThrower_Tactical: 'Tactical Plasma Thrower',
    InstituteRifle_Targeting: 'Targeting Institute Rifle',
    JunkJet_TechniciansRevenge: "Technician's Revenge",
    AlienBlaster_Tuned: 'Tuned Alien Blaster',
    GatlingLaser_Tuned: 'Tuned Gatling Laser',
    LaserPistol_Tuned: 'Tuned Laser Pistol',
    LaserRifle_Tuned: 'Tuned Laser Rifle',
    PlasmaPistol_Tuned: 'Tuned Plasma Pistol',
    PlasmaRifle_Tuned: 'Tuned Plasma Rifle',
    GatlingLaser_Vengeance: 'Vengeance',
    SniperRifle_VictoryRifle: 'Victory Rifle',
    InstituteRifle_VirgilsRifle: "Virgil's Rifle",
    LaserRifle_WaserWifle: 'Wazer Wifle',
    "032Pistol_WildBillsSidearm": "Wild Bill's Sidearm"
  };

  $scope.dwelleroutfitslist = {
    AbrahamSpecial: "Abraham's Relaxedwear",
    AlistairSpecial: "Tenpenny's Suit",
    AllNightware: 'Nightwear',
    AllNightware_Lucky: 'Lucky Nightwear',
    AllNightware_Naughty: 'Naughty Nightwear',
    AmataSpecial: "Amata's Jumpsuit",
    ArgyleSweater: 'Accountant Outfit',
    BaseballUniform: 'Baseball Uniform',
    BattleArmor: 'Battle Armor',
    BattleArmor_Heavy: 'Heavy Battle Armor',
    BattleArmor_Sturdy: 'Sturdy Battle Armor',
    BishopSpecial: 'Clergy Outfit',
    BittercupSpecial: "Bittercup's Outfit",
    BOSUniform: 'BoS Uniform',
    BOSUniform_Advanced: 'Advanced BoS Uniform',
    BOSUniform_Expert: 'Expert BoS Uniform',
    BowlingShirt: 'Drag Racer',
    BusinessDress: 'Agent Provocateur',
    BusinessSuit: 'Business Suit',
    ButchSpecial: "Tunnel Snakes' Outfit",
    CheckeredShirt: 'Spring Casualwear',
    ColonelSpecial: "Autumn's Uniform",
    CombatArmor: 'Combat Armor',
    CombatArmor_Heavy: 'Heavy Combat Armor',
    CombatArmor_Sturdy: 'Sturdy Combat Armor',
    ComedianSpecial: 'Comedian Outfit',
    costume_01: 'Casual01',
    costume_02: 'Casual02',
    costume_03: 'Casual03',
    costume_04: 'Casual04',
    costume_05: 'Casual05',
    costume_06: 'Casual06',
    costume_07: 'Casual07',
    costume_08: 'Casual08',
    costume_09: 'Casual09',
    costume_10: 'Casual10',
    CromwellSpecial: "Confessor Cromwell's Rags",
    Detective: 'Detective Outfit',
    DooWopOutfit: 'Doo-Wop Singer',
    DrLiSpecial: "Doctor Li's Outfit",
    ElderLyonsSpecial: "Elder Lyon's Robe",
    EmpressSpecial: 'Republic Robes',
    EngineerSpecial: 'Engineer Outfit',
    EulogyJonesSpecial: "Eulogy Jones' Suit",
    FarHarborSpecial: 'Tattered Longcoat',
    FlightSuit: 'Flight Suit',
    FlightSuit_Advanced: 'Advanced Flight Suit',
    FlightSuit_Expert: 'Expert Flight Suit',
    FormalWear: 'Formal Wear',
    FormalWear_Fancy: 'Fancy Formal Wear',
    FormalWear_Lucky: 'Lucky Formal Wear',
    GreaserSpecial: 'Greaser Outfit',
    HandymanJumpsuit: 'Handyman Jumpsuit',
    HandymanJumpsuit_Advanced: 'Advanced Jumpsuit',
    HandymanJumpsuit_Expert: 'Expert Jumpsuit',
    HarknessSpecial: "Harkness' Security Uniform",
    HazmatSuit: 'Wasteland Gear',
    HazmatSuit_Heavy: 'Heavy Wasteland Gear',
    HazmatSuit_Sturdy: 'Sturdy Wasteland Gear',
    Horseman_DeathJacket: "Death's Jacket",
    Horseman_FamineVestment: "Famine's Vestment",
    Horseman_PestilencePlating: "Pestilence's Plating",
    Horseman_WarArmor: "War's Armor",
    HunterGear_Bounty: 'Bounty Hunter Gear',
    HunterGear_Mutant: 'Mutant Hunter Gear',
    HunterGear_Treasure: 'Treasure Hunter Gear',
    InstituteJumper_Advanced: 'Advanced Institute Jumper',
    InstituteJumper_Expert: 'Expert Institute Jumper',
    JacketTshirt: 'Motorcycle Jacket',
    JamesSpecial: "Dad's Lab Uniform",
    JerichoSpecial: "Jericho's Leather Armor",
    JobinsonsJersey: "Rackie Jobinson's Jersey",
    jumpsuit: 'Vault Suit',
    KingSpecial: 'Medieval Ruler Outfit',
    KnightSpecial: 'Knight Armor',
    LabCoat: 'Lab Coat',
    LabCoat_Advanced: 'Advanced Lab Coat',
    LabCoat_Expert: 'Expert Lab Coat',
    LibrarianSpecial: 'Librarian Outfit',
    LifeguardOutfit: 'Lifeguard Outfit',
    LoungeShirt: 'Bowling Shirt',
    LucasSpecial: "Sheriff's Duster",
    MayorSpecial: 'Mayor Outfit',
    MechanicJumpsuit: 'Mechanic Jumpsuit',
    MetalArmor_Heavy: 'Heavy Metal Armor',
    MetalArmor_Sturdy: 'Sturdy Metal Armor',
    MetalArmorRaiderBoss: 'MetalArmorRaiderBoss',
    MilitaryJumpsuit: 'Military Fatigues',
    MilitaryJumpsuit_Commander: 'Commander Fatigues',
    MilitaryJumpsuit_Officer: 'Officer Fatigues',
    MoiraSpecial: "Moira's RobCo Jumpsuit",
    MoviefanSpecial: 'Movie Fan Outfit',
    MrBurkeSpecial: 'Mr',
    NinjaSuit: 'Ninja Outfit',
    NormalClothing: 'NormalClothing',
    PiperSpecial: "Piper's Outfit",
    PolkaDotDress: 'Polka Dot Sundress',
    PowerArmor: 'T-45a Power Armor',
    PowerArmor_51a: 'T-51a Power Armor',
    PowerArmor_51d: 'T-51d Power Armor',
    PowerArmor_51f: 'T-51f Power Armor',
    PowerArmor_MkI: 'X-01 Mk I Power Armor',
    PowerArmor_MkIV: 'X-01 Mk IV Power Armor',
    PowerArmor_MkVI: 'X-01 Mk VI Power Armor',
    PowerArmor_T45d: 'T-45d Power Armor',
    PowerArmor_T45f: 'T-45f Power Armor',
    PowerArmor_T60a: 'T-60a Power Armor',
    PowerArmor_T60d: 'T-60d Power Armor',
    PowerArmor_T60f: 'T-60f Power Armor',
    PrestonSpecial: 'Minuteman Uniform',
    PrinceSpecial: 'Nobility Outfit',
    ProfessorSpecial: 'Professor Outfit',
    RadiationSuit: 'Radiation Suit',
    RadiationSuit_Advanced: 'Advanced Radiation Suit',
    RadiationSuit_Expert: 'Expert Radiation Suit',
    RaiderArmor: 'Raider Armor',
    RaiderArmor_Heavy: 'Heavy Raider Armor',
    RaiderArmor_Sturdy: 'Sturdy Raider Armor',
    RiotGear: 'Merc Gear',
    RiotGear_Heavy: 'Heavy Merc Gear',
    RiotGear_Sturdy: 'Sturdy Merc Gear',
    RothchildSpecial: "Scribe Rothchild's Robe",
    SantaSuit_Original: 'Original Santa Suit',
    SarahSpecial: "Lyon's Pride Armor",
    ScientistScrubs: 'Junior Officer Uniform',
    ScientistScrubs_Commander: 'Commander Uniform',
    ScientistScrubs_Officer: 'Officer Uniform',
    ScifiSpecial: 'Sci-Fi Fan Outfit',
    ScribeRobe: 'Scribe Robe',
    ScribeRobe_Elder: 'Elder Robe',
    ScribeRobe_Initiate: 'Initiate Robe',
    SequinDress: 'Vault Socialite',
    SlasherSpecial: 'Horror Fan Outfit',
    SodaFountainDress: 'Soda Fountain Dress',
    SoldierSpecial: 'Soldier Uniform',
    SpecialThemeHalloween: 'Ghost Costume',
    SpecialThemeHalloween2: 'Skeleton Costume',
    SpecialThemeThanksGiving: 'Pilgrim Outfit',
    SpecialThemeXmas: 'Santa Suit',
    SpecialThemeXmas2: 'Elf Outfit',
    SportsfanSpecial: 'Sports Fan Outfit',
    StarPaladinSpecial: "Cross' Power Armor",
    SurgeonSpecial: 'Surgeon Outfit',
    SurvivorSpecial: 'Survivor Armor',
    Suspenders: 'Bespoke Attire',
    SweaterVest: 'Pre-War Suburbanite',
    Swimsuit: 'Swimsuit',
    SwingDress: 'Swing Dress',
    SynthArmor_Heavy: 'Heavy Synth Armor',
    ThreedogSpecial: "Three Dog's Outfit",
    TiedBlouse: 'Country Girl',
    UtilityJumpsuit: 'Armored Vault Suit',
    UtilityJumpsuit_Heavy: 'Heavy Vault Suit',
    UtilityJumpsuit_Sturdy: 'Sturdy Vault Suit',
    Vest: 'Post-War Casanova',
    WaitressUniform: 'Waitress Uniform',
    WandererArmor: 'Leather Armor',
    WandererArmor_Heavy: 'Heavy Leather Armor',
    WandererArmor_Sturdy: 'Sturdy Leather Armor',
    WastelandSurgeon: 'Wasteland Surgeon',
    WastelandSurgeon_Doctor: 'Wasteland Doctor',
    WastelandSurgeon_Settler: 'Wasteland Medic',
    WorkDress: 'Rural Schoolmarm',
    WrestlerSpecial: 'Wrestler Outfit'
  };
  if ($scope.overseerCatalog) {
    $scope.overseerCatalog.weapons.forEach(p=>{$scope.dwellerweaponlist[p.id]=p.name;});
    $scope.overseerCatalog.outfits.forEach(p=>{$scope.dwelleroutfitslist[p.id]=p.name;});
  }
  if (typeof editingSession !== "undefined") editingSession.attach($scope, {
    replaceVault: function (data, name, resetFilename) { applyVault($scope, name, data, resetFilename); },
    cancelReads: function () { ++vaultReadSequence; },
    exportVault: function (data) { encrypt(document.getElementById("presetSaveName").value, data); },
    decode: function (text, role) {
      if (role === "vault") return decodeVault(text);
      return seasonFiles.validate(seasonFiles.decode(text), role);
    }
  });
});

function preset(presetName, saveFileName) {
  var scope = editorScope();
  if (scope.session && scope.session.bundleLoading) return;
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(presetName)) throw Error("Choose a bundled preset by name.");
    saveFileName = vaultExportFilename(saveFileName);
  } catch (error) {
    alert("Could not open preset: " + error.message);
    return;
  }
  var ticket = ++vaultReadSequence;
  if (scope.sessionSourceStarted) scope.sessionSourceStarted("vault");
  scope.$applyAsync();
  var xhr = new XMLHttpRequest();
  var finished = false;
  function finish(error) {
    if (finished || ticket !== vaultReadSequence) return;
    finished = true;
    try {
      if (error) throw error;
      var resp = decodeVault(xhr.responseText);
      var record = backupFiles.source(presetName + ".json", xhr.responseText);
      edit(saveFileName, resp, record);
    } catch (error) {
      alert("Could not open preset: " + error.message);
    } finally {
      if (scope.sessionSourceFinished) scope.sessionSourceFinished("vault");
      scope.$applyAsync();
    }
  }
  xhr.onload = function () {
    var local = window.location.protocol === "file:" && xhr.status === 0 && !!xhr.responseText;
    finish(xhr.status === 200 || local ? null : Error("The preset could not be loaded."));
  };
  xhr.onerror = xhr.onabort = function () { finish(Error("The preset could not be loaded.")); };
  try {
    xhr.open("GET", "presets/" + presetName + ".json", true);
    xhr.send();
  } catch (error) { finish(error); }
}

/*
  Pixel Archives - Script Manager for After Effects
  Version: 1.0

  FEATURES:
  - Auto-detects all installed scripts (.jsx, .jsxbin, .js) from Scripts folder
  - Dropdown list shows all scripts (with subfolder names)
  - 1,2,3 buttons = Quick Preset launch buttons
  - Settings button (gear) = Assign / Change / Clear presets
  - RUN button = Runs the script selected in dropdown

  INSTALL:
  1. Put this file in: C:\Program Files\Adobe\Adobe After Effects\Support Files\Scripts\  (Win) 
     or /Applications/Adobe After Effects/Scripts/ (Mac)
  2. For dockable panel: Put in Scripts/ScriptUI Panels/ folder instead
  3. Restart AE -> File > Scripts > Script_Manager
     or Window > Script_Manager.jsx (if in ScriptUI Panels)

  PRESETS are saved in: Same folder as this file > ScriptManager_Presets.json
*/

(function (thisObj) {
  // ---------- CONFIG ----------
  var PRESET_FILE_NAME = "ScriptManager_Presets.json";
  var EXCLUDE_SELF = true;

  // ---------- HELPERS ----------
  function getThisFile() {
    try {
      return new File($.fileName);
    } catch (e) {
      return null;
    }
  }
  function getThisFolder() {
    var f = getThisFile();
    if (f) return f.parent;
    return new Folder(Folder.current);
  }

  function getCandidateScriptFolders() {
    var folders = [];
    var thisFolder = getThisFolder();
    if (thisFolder && thisFolder.exists) folders.push(thisFolder);

    // AE default locations
    try {
      var appPath = new Folder(app.path);
      folders.push(new Folder(appPath + "/Scripts"));
      folders.push(new Folder(appPath + "/Support Files/Scripts"));
      folders.push(new Folder(appPath + "/../Scripts")); // safety
    } catch (e) {}

    // Deduplicate
    var unique = [];
    var seen = {};
    for (var i = 0; i < folders.length; i++) {
      if (!folders[i]) continue;
      var p = folders[i].fsName;
      if (!seen[p] && folders[i].exists) {
        seen[p] = true;
        unique.push(folders[i]);
      }
    }
    // If nothing found, fallback to this folder
    if (unique.length === 0 && thisFolder) unique.push(thisFolder);
    return unique;
  }

  function scanScriptsRecursively(rootFolder, outList, rootBasePath) {
    if (!rootFolder || !rootFolder.exists) return;
    var files = rootFolder.getFiles();
    for (var i = 0; i < files.length; i++) {
      var item = files[i];
      if (item instanceof Folder) {
        // skip hidden
        if (item.name.charAt(0) == ".") continue;
        scanScriptsRecursively(
          item,
          outList,
          rootBasePath || rootFolder.fsName,
        );
      } else if (item instanceof File) {
        var ext = item.name.split(".").pop().toLowerCase();
        if (ext == "jsx" || ext == "jsxbin" || ext == "js") {
          // Exclude self
          if (EXCLUDE_SELF) {
            try {
              if (item.fsName == $.fileName) continue;
            } catch (e) {}
          }
          // Exclude preset file
          if (item.name == PRESET_FILE_NAME) continue;
          outList.push(item);
        }
      }
    }
  }

  function getDisplayName(file, baseFolders) {
    // Show relative path like "SubFolder/Script.jsx"
    var full = file.fsName;
    for (var i = 0; i < baseFolders.length; i++) {
      var base = baseFolders[i].fsName;
      if (full.indexOf(base) == 0) {
        var rel = full.substring(base.length + 1);
        return rel;
      }
    }
    return file.name;
  }

  function runScriptFile(fileObj) {
    if (!fileObj || !fileObj.exists) {
      alert("Script not found:\n" + (fileObj ? fileObj.fsName : "null"));
      return false;
    }
    try {
      $.evalFile(fileObj);
      return true;
    } catch (e) {
      alert(
        "Error running script:\n" +
          fileObj.name +
          "\n\n" +
          e.toString() +
          "\nLine: " +
          e.line,
      );
      return false;
    }
  }

  // ---------- PRESET STORAGE ----------
  function getPresetFile() {
    var folder = getThisFolder();
    return new File(folder.fsName + "/" + PRESET_FILE_NAME);
  }

  function loadPresets() {
    var presetFile = getPresetFile();
    var presets = { 1: null, 2: null, 3: null };
    if (!presetFile.exists) return presets;
    try {
      presetFile.open("r");
      var content = presetFile.read();
      presetFile.close();
      if (!content) return presets;
      var obj = null;
      if (typeof JSON !== "undefined" && JSON.parse) {
        obj = JSON.parse(content);
      } else {
        obj = eval("(" + content + ")");
      }
      for (var k in presets) {
        if (obj[k]) {
          var f = new File(obj[k]);
          if (f.exists) presets[k] = f;
          else presets[k] = null; // path invalid
        }
      }
    } catch (e) {}
    return presets;
  }

  function savePresets(presets) {
    var presetFile = getPresetFile();
    try {
      var obj = {};
      for (var k in presets) {
        obj[k] = presets[k] ? presets[k].fsName : null;
      }
      var jsonStr = "";
      if (typeof JSON !== "undefined" && JSON.stringify) {
        jsonStr = JSON.stringify(obj, null, 2);
      } else {
        jsonStr =
          '{\n  "1": ' +
          (obj["1"]
            ? '"' + obj["1"].replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'
            : "null") +
          ",\n" +
          '  "2": ' +
          (obj["2"]
            ? '"' + obj["2"].replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'
            : "null") +
          ",\n" +
          '  "3": ' +
          (obj["3"]
            ? '"' + obj["3"].replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'
            : "null") +
          "\n}";
      }
      presetFile.open("w");
      presetFile.write(jsonStr);
      presetFile.close();
      return true;
    } catch (e) {
      alert("Could not save presets:\n" + e.toString());
      return false;
    }
  }

  // ---------- SCAN ----------
  var baseFolders = getCandidateScriptFolders();
  var allScriptFiles = [];
  for (var b = 0; b < baseFolders.length; b++) {
    scanScriptsRecursively(baseFolders[b], allScriptFiles);
  }
  // Deduplicate by fsName and sort
  var map = {};
  var deduped = [];
  for (var s = 0; s < allScriptFiles.length; s++) {
    var p = allScriptFiles[s].fsName;
    if (!map[p]) {
      map[p] = true;
      deduped.push(allScriptFiles[s]);
    }
  }
  deduped.sort(function (a, b) {
    return getDisplayName(a, baseFolders).toLowerCase() >
      getDisplayName(b, baseFolders).toLowerCase()
      ? 1
      : -1;
  });

  if (deduped.length == 0) {
    alert("No scripts found in:\n" + baseFolders[0].fsName);
  }

  var presets = loadPresets();

  // ---------- UI ----------
  var win =
    thisObj instanceof Panel
      ? thisObj
      : new Window("palette", "Script Manager", undefined, {
          resizeable: true,
        });
  win.orientation = "column";
  win.alignChildren = ["fill", "top"];
  win.spacing = 10;
  win.margins = 12;

  // Title
  var titleGroup = win.add("group");
  titleGroup.orientation = "row";
  titleGroup.alignChildren = ["fill", "center"];
  var titleText = titleGroup.add("statictext", undefined, "SCRIPT MANAGER");
  titleText.graphics.font = ScriptUI.newFont(
    titleText.graphics.font.name,
    ScriptUI.FontStyle.BOLD,
    13,
  );
  var refreshBtn = titleGroup.add("button", undefined, "↻");
  refreshBtn.preferredSize.width = 30;
  refreshBtn.helpTip = "Refresh script list";

  // Dropdown
  var ddGroup = win.add("group");
  ddGroup.orientation = "column";
  ddGroup.alignChildren = ["fill", "top"];
  ddGroup.add("statictext", undefined, "Installed Scripts:");
  var dropdown = ddGroup.add("dropdownlist", undefined, []);
  dropdown.preferredSize.height = 28;
  dropdown.alignment = ["fill", "top"];

  // Populate dropdown
  function populateDropdown() {
    dropdown.removeAll();
    for (var i = 0; i < deduped.length; i++) {
      dropdown.add("item", getDisplayName(deduped[i], baseFolders));
    }
    if (dropdown.items.length > 0) dropdown.selection = 0;
  }
  populateDropdown();

  var pathLabel = ddGroup.add("statictext", undefined, "", {
    truncate: "middle",
  });
  pathLabel.characters = 35;
  pathLabel.graphics.font = ScriptUI.newFont(
    pathLabel.graphics.font.name,
    ScriptUI.FontStyle.REGULAR,
    9,
  );
  pathLabel.enabled = false;

  function updatePathLabel() {
    if (dropdown.selection) {
      var idx = dropdown.selection.index;
      if (deduped[idx]) pathLabel.text = deduped[idx].fsName;
    } else {
      pathLabel.text = "No script selected";
    }
  }

  // Preset buttons row: 1,2,3, Setting
  var presetGroup = win.add("group");
  presetGroup.orientation = "row";
  presetGroup.alignChildren = ["fill", "center"];
  presetGroup.spacing = 6;

  var btn1 = presetGroup.add("button", undefined, "1");
  var btn2 = presetGroup.add("button", undefined, "2");
  var btn3 = presetGroup.add("button", undefined, "3");
  var settingsBtn = presetGroup.add("button", undefined, "⚙ Setting");

  btn1.preferredSize.width = 45;
  btn1.preferredSize.height = 32;
  btn2.preferredSize.width = 45;
  btn2.preferredSize.height = 32;
  btn3.preferredSize.width = 45;
  btn3.preferredSize.height = 32;
  settingsBtn.preferredSize.height = 32;
  settingsBtn.alignment = ["fill", "center"];

  function getShortPresetName(file) {
    if (!file) return "";
    var n = file.name;
    if (n.length > 12) n = n.substring(0, 10) + "..";
    return n;
  }

  function updatePresetButtonsUI() {
    btn1.text = presets["1"] ? "1: " + getShortPresetName(presets["1"]) : "1";
    btn2.text = presets["2"] ? "2: " + getShortPresetName(presets["2"]) : "2";
    btn3.text = presets["3"] ? "3: " + getShortPresetName(presets["3"]) : "3";
    btn1.helpTip = presets["1"]
      ? "Run: " + presets["1"].fsName + "\n(Right-click: Assign current)"
      : "Empty - Click to assign current script";
    btn2.helpTip = presets["2"]
      ? "Run: " + presets["2"].fsName
      : "Empty - Click to assign current script";
    btn3.helpTip = presets["3"]
      ? "Run: " + presets["3"].fsName
      : "Empty - Click to assign current script";
    // Visual hint if empty
    btn1.graphics.foregroundColor = btn1.graphics.newPen(
      btn1.graphics.PenType.SOLID_COLOR,
      presets["1"] ? [0, 0, 0, 1] : [0.5, 0.5, 0.5, 1],
      1,
    );
  }

  // Run button
  var runGroup = win.add("group");
  runGroup.orientation = "column";
  runGroup.alignChildren = ["fill", "top"];
  runGroup.spacing = 6;
  var runBtn = runGroup.add("button", undefined, "▶ RUN SELECTED SCRIPT");
  runBtn.preferredSize.height = 42;
  runBtn.graphics.font = ScriptUI.newFont(
    runBtn.graphics.font.name,
    ScriptUI.FontStyle.BOLD,
    12,
  );

  var statusText = win.add(
    "statictext",
    undefined,
    "Ready - " + deduped.length + " scripts found",
    { truncate: "middle" },
  );
  statusText.graphics.font = ScriptUI.newFont(
    statusText.graphics.font.name,
    ScriptUI.FontStyle.REGULAR,
    9,
  );

  // ---------- EVENTS ----------
  dropdown.onChange = function () {
    updatePathLabel();
  };

  refreshBtn.onClick = function () {
    allScriptFiles = [];
    deduped = [];
    baseFolders = getCandidateScriptFolders();
    for (var b = 0; b < baseFolders.length; b++)
      scanScriptsRecursively(baseFolders[b], allScriptFiles);
    var map2 = {};
    var deduped2 = [];
    for (var s = 0; s < allScriptFiles.length; s++) {
      var p = allScriptFiles[s].fsName;
      if (!map2[p]) {
        map2[p] = true;
        deduped2.push(allScriptFiles[s]);
      }
    }
    deduped = deduped2;
    deduped.sort(function (a, b) {
      return getDisplayName(a, baseFolders).toLowerCase() >
        getDisplayName(b, baseFolders).toLowerCase()
        ? 1
        : -1;
    });
    populateDropdown();
    updatePathLabel();
    statusText.text = "Refreshed - " + deduped.length + " scripts found";
  };

  function getCurrentSelectedFile() {
    if (!dropdown.selection) return null;
    return deduped[dropdown.selection.index];
  }

  function handlePresetClick(num) {
    var key = num.toString();
    if (presets[key] && presets[key].exists) {
      statusText.text = "Running preset " + key + ": " + presets[key].name;
      runScriptFile(presets[key]);
    } else {
      // Assign current
      var cur = getCurrentSelectedFile();
      if (!cur) {
        alert("Select a script from dropdown first to assign to preset " + key);
        return;
      }
      presets[key] = cur;
      savePresets(presets);
      updatePresetButtonsUI();
      statusText.text = "Preset " + key + " assigned to: " + cur.name;
    }
  }

  btn1.onClick = function () {
    handlePresetClick(1);
  };
  btn2.onClick = function () {
    handlePresetClick(2);
  };
  btn3.onClick = function () {
    handlePresetClick(3);
  };

  runBtn.onClick = function () {
    var f = getCurrentSelectedFile();
    if (!f) {
      alert("Please select a script from the dropdown.");
      return;
    }
    statusText.text = "Running: " + f.name;
    runScriptFile(f);
  };

  // Settings Dialog
  function openSettingsDialog() {
    var dlg = new Window("dialog", "Preset Settings", undefined, {
      resizeable: false,
    });
    dlg.orientation = "column";
    dlg.alignChildren = ["fill", "top"];
    dlg.spacing = 10;
    dlg.margins = 16;

    dlg.add(
      "statictext",
      undefined,
      "Assign scripts to quick buttons 1, 2, 3",
    ).graphics.font = ScriptUI.newFont("dialog", ScriptUI.FontStyle.BOLD, 11);

    function addPresetRow(num) {
      var row = dlg.add("group");
      row.orientation = "row";
      row.alignChildren = ["fill", "center"];
      row.add(
        "statictext",
        undefined,
        "Preset " + num + ":",
      ).preferredSize.width = 55;
      var key = num.toString();
      var txt = presets[key] ? presets[key].fsName : "(Empty)";
      var pathTxt = row.add("edittext", undefined, txt, { readonly: false });
      pathTxt.preferredSize.width = 300;
      pathTxt.enabled = false;

      var setBtn = row.add("button", undefined, "Set Current");
      var clearBtn = row.add("button", undefined, "Clear");
      var browseBtn = row.add("button", undefined, "Browse...");

      setBtn.onClick = function () {
        var cur = getCurrentSelectedFile();
        if (!cur) {
          alert("Select a script in main window first.");
          return;
        }
        presets[key] = cur;
        pathTxt.text = cur.fsName;
      };
      clearBtn.onClick = function () {
        presets[key] = null;
        pathTxt.text = "(Empty)";
      };
      browseBtn.onClick = function () {
        var picked = File.openDialog(
          "Select a script",
          "*.jsx;*.jsxbin;*.js",
          false,
        );
        if (picked) {
          presets[key] = picked;
          pathTxt.text = picked.fsName;
        }
      };
    }

    addPresetRow(1);
    addPresetRow(2);
    addPresetRow(3);

    dlg.add("panel", undefined, "").alignment = ["fill", "top"];

    var btnGroup = dlg.add("group");
    btnGroup.orientation = "row";
    btnGroup.alignment = ["right", "top"];
    var cancelBtn = btnGroup.add("button", undefined, "Cancel", {
      name: "cancel",
    });
    var saveBtn = btnGroup.add("button", undefined, "Save", { name: "ok" });

    saveBtn.onClick = function () {
      savePresets(presets);
      updatePresetButtonsUI();
      statusText.text = "Presets saved";
      dlg.close(1);
    };

    dlg.show();
  }

  settingsBtn.onClick = openSettingsDialog;

  // Init
  updatePathLabel();
  updatePresetButtonsUI();

  // Show
  if (win instanceof Window) {
    win.center();
    win.show();
  } else {
    win.layout.layout(true);
    win.layout.resize();
  }
})(this);

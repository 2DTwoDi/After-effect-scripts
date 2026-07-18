/*
  Pixel Archives - Script Manager - DOCKABLE PANEL EDITION v1.4
  - GUARANTEED dockable when placed in ScriptUI Panels
  - Fully responsive X + Y
  - Uses your exact gear SVG icon
  - Hides .jsx/.jsxbin/.js extensions

  HOW TO DOCK (IMPORTANT):
  1. Put THIS FILE + gear_icon.svg + gear_icon_24.png in:
     Win: C:\Program Files\Adobe\Adobe After Effects\Support Files\Scripts\ScriptUI Panels\
     Mac: /Applications/Adobe After Effects/Scripts/ScriptUI Panels/
  2. Restart After Effects
  3. Go to WINDOW menu (NOT File > Scripts) -> Script_Manager_Dockable_Panel.jsx
  4. It will open as a panel - drag it to dock with Project/Timeline

  If you run from File > Scripts it WILL open as floating window - that's normal AE behavior.
*/

(function (thisObj) {
  var PRESET_FILE_NAME = "ScriptManager_Presets.json";
  var EXCLUDE_SELF = true;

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
    try {
      var appPath = new Folder(app.path);
      folders.push(new Folder(appPath + "/Scripts"));
      folders.push(new Folder(appPath + "/Support Files/Scripts"));
    } catch (e) {}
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
    if (unique.length == 0 && thisFolder) unique.push(thisFolder);
    return unique;
  }

  function scanScriptsRecursively(rootFolder, outList) {
    if (!rootFolder || !rootFolder.exists) return;
    var files = rootFolder.getFiles();
    for (var i = 0; i < files.length; i++) {
      var item = files[i];
      if (item instanceof Folder) {
        if (item.name.charAt(0) == ".") continue;
        scanScriptsRecursively(item, outList);
      } else if (item instanceof File) {
        var ext = item.name.split(".").pop().toLowerCase();
        if (ext == "jsx" || ext == "jsxbin" || ext == "js") {
          if (EXCLUDE_SELF) {
            try {
              if (item.fsName == $.fileName) continue;
            } catch (e) {}
          }
          if (item.name == PRESET_FILE_NAME) continue;
          if (item.name.indexOf("gear_icon") === 0) continue;
          outList.push(item);
        }
      }
    }
  }

  function getDisplayNameNoExt(file, baseFolders) {
    var full = file.fsName;
    var rel = "";
    for (var i = 0; i < baseFolders.length; i++) {
      var base = baseFolders[i].fsName;
      if (full.indexOf(base) == 0) {
        rel = full.substring(base.length + 1);
        break;
      }
    }
    if (!rel) rel = file.name;
    var lastDot = rel.lastIndexOf(".");
    if (lastDot > 0) {
      var ext = rel.substring(lastDot + 1).toLowerCase();
      if (ext == "jsx" || ext == "jsxbin" || ext == "js") {
        rel = rel.substring(0, lastDot);
      }
    }
    return rel;
  }

  function getShortNameNoExt(file) {
    var n = file.name;
    var dot = n.lastIndexOf(".");
    if (dot > 0) {
      var ext = n.substring(dot + 1).toLowerCase();
      if (ext == "jsx" || ext == "jsxbin" || ext == "js")
        n = n.substring(0, dot);
    }
    if (n.length > 14) n = n.substring(0, 12) + "..";
    return n;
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
      alert("Error running:\n" + fileObj.name + "\n\n" + e.toString());
      return false;
    }
  }

  function getPresetFile() {
    return new File(getThisFolder().fsName + "/" + PRESET_FILE_NAME);
  }
  function loadPresets() {
    var f = getPresetFile();
    var p = { 1: null, 2: null, 3: null };
    if (!f.exists) return p;
    try {
      f.open("r");
      var c = f.read();
      f.close();
      if (!c) return p;
      var o =
        typeof JSON !== "undefined" && JSON.parse
          ? JSON.parse(c)
          : eval("(" + c + ")");
      for (var k in p) {
        if (o[k]) {
          var file = new File(o[k]);
          if (file.exists) p[k] = file;
        }
      }
    } catch (e) {}
    return p;
  }
  function savePresets(presets) {
    var f = getPresetFile();
    try {
      var o = {};
      for (var k in presets) {
        o[k] = presets[k] ? presets[k].fsName : null;
      }
      var s =
        typeof JSON !== "undefined" && JSON.stringify
          ? JSON.stringify(o, null, 2)
          : '{"1":' +
            (o["1"] ? '"' + o["1"] + '"' : "null") +
            ',"2":' +
            (o["2"] ? '"' + o["2"] + '"' : "null") +
            ',"3":' +
            (o["3"] ? '"' + o["3"] + '"' : "null") +
            "}";
      f.open("w");
      f.write(s);
      f.close();
      return true;
    } catch (e) {
      alert("Could not save:\n" + e.toString());
      return false;
    }
  }

  function loadGearIcon() {
    var folder = getThisFolder();
    var tryFiles = [
      "gear_icon.svg",
      "gear_icon_24.png",
      "gear_icon_32.png",
      "gear_icon_20.png",
      "gear_icon_48.png",
    ];
    for (var i = 0; i < tryFiles.length; i++) {
      var file = new File(folder.fsName + "/" + tryFiles[i]);
      if (file.exists) {
        try {
          return ScriptUI.newImage(file);
        } catch (e) {
          continue;
        }
      }
    }
    return null;
  }

  var baseFolders = getCandidateScriptFolders();
  var all = [];
  for (var b = 0; b < baseFolders.length; b++)
    scanScriptsRecursively(baseFolders[b], all);
  var map = {};
  var deduped = [];
  for (var s = 0; s < all.length; s++) {
    var p = all[s].fsName;
    if (!map[p]) {
      map[p] = true;
      deduped.push(all[s]);
    }
  }
  deduped.sort(function (a, b) {
    return getDisplayNameNoExt(a, baseFolders).toLowerCase() >
      getDisplayNameNoExt(b, baseFolders).toLowerCase()
      ? 1
      : -1;
  });
  var presets = loadPresets();

  // ===== DOCKABLE PANEL LOGIC =====
  // If thisObj is a Panel (when in ScriptUI Panels folder + opened via Window menu), use it as panel
  // Otherwise create floating palette
  var isDockable = thisObj instanceof Panel;
  var win = isDockable
    ? thisObj
    : new Window("palette", "Script Manager", undefined, { resizeable: true });

  win.orientation = "column";
  win.alignChildren = ["fill", "fill"];
  win.spacing = 0;
  win.margins = 0;

  if (!isDockable) {
    win.preferredSize.width = 360;
    win.preferredSize.height = 400;
    win.minimumSize.width = 240;
    win.minimumSize.height = 300;
  }

  win.onResizing = win.onResize = function () {
    this.layout.resize();
  };

  var main = win.add("group");
  main.orientation = "column";
  main.alignChildren = ["fill", "fill"];
  main.alignment = ["fill", "fill"];
  main.spacing = 10;
  main.margins = 10;

  var header = main.add("group");
  header.orientation = "row";
  header.alignChildren = ["fill", "center"];
  header.alignment = ["fill", "top"];
  header.spacing = 8;
  header.preferredSize.height = 30;

  var titleText = header.add("statictext", undefined, "SCRIPT MANAGER");
  titleText.graphics.font = ScriptUI.newFont(
    titleText.graphics.font.name,
    ScriptUI.FontStyle.BOLD,
    12,
  );
  titleText.alignment = ["fill", "center"];

  var refreshBtn = header.add("button", undefined, "\u21BB");
  refreshBtn.preferredSize.width = 34;
  refreshBtn.preferredSize.height = 24;
  refreshBtn.alignment = ["right", "center"];

  var ddPanel = main.add("panel", undefined, "Installed Scripts");
  ddPanel.orientation = "column";
  ddPanel.alignChildren = ["fill", "fill"];
  ddPanel.alignment = ["fill", "fill"];
  ddPanel.spacing = 6;
  ddPanel.margins = [10, 14, 10, 10];
  ddPanel.minimumSize.height = 90;

  var ddInner = ddPanel.add("group");
  ddInner.orientation = "column";
  ddInner.alignChildren = ["fill", "fill"];
  ddInner.alignment = ["fill", "fill"];
  ddInner.spacing = 6;

  var dropdown = ddInner.add("dropdownlist", undefined, []);
  dropdown.alignment = ["fill", "top"];
  dropdown.preferredSize.height = 32;

  function populateDropdown() {
    dropdown.removeAll();
    for (var i = 0; i < deduped.length; i++) {
      dropdown.add("item", getDisplayNameNoExt(deduped[i], baseFolders));
    }
    if (dropdown.items.length > 0) dropdown.selection = 0;
  }
  populateDropdown();

  var pathLabel = ddInner.add("statictext", undefined, "", {
    truncate: "middle",
  });
  pathLabel.alignment = ["fill", "top"];
  pathLabel.characters = 1;
  pathLabel.graphics.font = ScriptUI.newFont(
    pathLabel.graphics.font.name,
    ScriptUI.FontStyle.REGULAR,
    8.5,
  );

  var ddSpacer = ddInner.add("group");
  ddSpacer.alignment = ["fill", "fill"];
  ddSpacer.minimumSize.height = 4;

  function updatePathLabel() {
    if (dropdown.selection) {
      var idx = dropdown.selection.index;
      if (deduped[idx]) pathLabel.text = deduped[idx].fsName;
    } else pathLabel.text = "No script selected";
  }

  var presetPanel = main.add("panel", undefined, "Quick Presets");
  presetPanel.orientation = "column";
  presetPanel.alignment = ["fill", "top"];
  presetPanel.alignChildren = ["fill", "fill"];
  presetPanel.spacing = 6;
  presetPanel.margins = [10, 12, 10, 10];
  presetPanel.preferredSize.height = 64;
  presetPanel.minimumSize.height = 64;
  presetPanel.maximumSize.height = 72;

  var presetRow = presetPanel.add("group");
  presetRow.orientation = "row";
  presetRow.alignment = ["fill", "fill"];
  presetRow.alignChildren = ["fill", "fill"];
  presetRow.spacing = 6;

  var btn1 = presetRow.add("button", undefined, "1");
  var btn2 = presetRow.add("button", undefined, "2");
  var btn3 = presetRow.add("button", undefined, "3");
  btn1.alignment = ["fill", "fill"];
  btn1.minimumSize.width = 36;
  btn1.minimumSize.height = 30;
  btn2.alignment = ["fill", "fill"];
  btn2.minimumSize.width = 36;
  btn2.minimumSize.height = 30;
  btn3.alignment = ["fill", "fill"];
  btn3.minimumSize.width = 36;
  btn3.minimumSize.height = 30;

  var gearImg = loadGearIcon();
  var settingsBtn;
  if (gearImg) {
    settingsBtn = presetRow.add("iconbutton", undefined, gearImg, {
      style: "toolbutton",
    });
    settingsBtn.preferredSize.width = 36;
    settingsBtn.preferredSize.height = 32;
    settingsBtn.alignment = ["right", "fill"];
  } else {
    settingsBtn = presetRow.add("button", undefined, "\u2699");
    settingsBtn.graphics.font = ScriptUI.newFont(
      settingsBtn.graphics.font.name,
      ScriptUI.FontStyle.BOLD,
      18,
    );
    settingsBtn.preferredSize.width = 36;
    settingsBtn.alignment = ["right", "fill"];
  }
  settingsBtn.minimumSize.height = 30;

  function updatePresetButtonsUI() {
    btn1.text = presets["1"] ? "1: " + getShortNameNoExt(presets["1"]) : "1";
    btn2.text = presets["2"] ? "2: " + getShortNameNoExt(presets["2"]) : "2";
    btn3.text = presets["3"] ? "3: " + getShortNameNoExt(presets["3"]) : "3";
  }

  var runGroup = main.add("group");
  runGroup.orientation = "column";
  runGroup.alignment = ["fill", "fill"];
  runGroup.alignChildren = ["fill", "fill"];
  runGroup.spacing = 8;

  var runBtn = runGroup.add("button", undefined, "RUN SELECTED SCRIPT");
  runBtn.alignment = ["fill", "top"];
  runBtn.preferredSize.height = 46;
  runBtn.graphics.font = ScriptUI.newFont(
    runBtn.graphics.font.name,
    ScriptUI.FontStyle.BOLD,
    11,
  );

  var runSpacer = runGroup.add("group");
  runSpacer.alignment = ["fill", "fill"];

  var statusText = runGroup.add(
    "statictext",
    undefined,
    "Ready - " + deduped.length + " scripts",
    { truncate: "middle" },
  );
  statusText.alignment = ["fill", "bottom"];
  statusText.characters = 1;

  dropdown.onChange = function () {
    updatePathLabel();
  };
  refreshBtn.onClick = function () {
    all = [];
    deduped = [];
    baseFolders = getCandidateScriptFolders();
    for (var b = 0; b < baseFolders.length; b++)
      scanScriptsRecursively(baseFolders[b], all);
    var map2 = {};
    var d2 = [];
    for (var s = 0; s < all.length; s++) {
      var p = all[s].fsName;
      if (!map2[p]) {
        map2[p] = true;
        d2.push(all[s]);
      }
    }
    deduped = d2;
    deduped.sort(function (a, b) {
      return getDisplayNameNoExt(a, baseFolders).toLowerCase() >
        getDisplayNameNoExt(b, baseFolders).toLowerCase()
        ? 1
        : -1;
    });
    populateDropdown();
    updatePathLabel();
    statusText.text = "Refreshed - " + deduped.length;
    main.layout.layout(true);
    win.layout.resize();
  };
  function getCurrentSelectedFile() {
    if (!dropdown.selection) return null;
    return deduped[dropdown.selection.index];
  }
  function handlePresetClick(num) {
    var key = num.toString();
    if (presets[key] && presets[key].exists) {
      statusText.text = "Running: " + getShortNameNoExt(presets[key]);
      runScriptFile(presets[key]);
    } else {
      var cur = getCurrentSelectedFile();
      if (!cur) {
        alert("Select a script first");
        return;
      }
      presets[key] = cur;
      savePresets(presets);
      updatePresetButtonsUI();
      statusText.text = "Preset " + key + " = " + getShortNameNoExt(cur);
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
      alert("Select a script.");
      return;
    }
    runScriptFile(f);
  };

  function openSettingsDialog() {
    var dlg = new Window("dialog", "Preset Settings", undefined, {
      resizeable: true,
    });
    dlg.orientation = "column";
    dlg.alignChildren = ["fill", "fill"];
    dlg.spacing = 10;
    dlg.margins = 16;
    dlg.preferredSize.width = 540;
    dlg.onResizing = dlg.onResize = function () {
      this.layout.resize();
    };
    function addRow(num) {
      var row = dlg.add("group");
      row.orientation = "row";
      row.alignChildren = ["fill", "center"];
      row.alignment = ["fill", "top"];
      row.spacing = 6;
      row.add(
        "statictext",
        undefined,
        "Preset " + num + ":",
      ).preferredSize.width = 55;
      var key = num.toString();
      var txt = presets[key]
        ? getDisplayNameNoExt(presets[key], baseFolders)
        : "(Empty)";
      var pathTxt = row.add("edittext", undefined, txt);
      pathTxt.alignment = ["fill", "center"];
      pathTxt.enabled = false;
      var setBtn = row.add("button", undefined, "Set Current");
      setBtn.preferredSize.width = 85;
      var clearBtn = row.add("button", undefined, "Clear");
      clearBtn.preferredSize.width = 50;
      var browseBtn = row.add("button", undefined, "Browse...");
      browseBtn.preferredSize.width = 75;
      setBtn.onClick = function () {
        var cur = getCurrentSelectedFile();
        if (!cur) {
          alert("Select a script in main first.");
          return;
        }
        presets[key] = cur;
        pathTxt.text = getDisplayNameNoExt(cur, baseFolders);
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
          pathTxt.text = getDisplayNameNoExt(picked, baseFolders);
        }
      };
    }
    addRow(1);
    addRow(2);
    addRow(3);
    var btnGroup = dlg.add("group");
    btnGroup.orientation = "row";
    btnGroup.alignment = ["fill", "bottom"];
    btnGroup.alignChildren = ["right", "center"];
    var sp = btnGroup.add("group");
    sp.alignment = ["fill", "center"];
    var cancelBtn = btnGroup.add("button", undefined, "Cancel", {
      name: "cancel",
    });
    var saveBtn = btnGroup.add("button", undefined, "Save", { name: "ok" });
    saveBtn.onClick = function () {
      savePresets(presets);
      updatePresetButtonsUI();
      dlg.close(1);
    };
    dlg.show();
  }
  settingsBtn.onClick = openSettingsDialog;

  updatePathLabel();
  updatePresetButtonsUI();
  main.layout.layout(true);
  win.layout.layout(true);
  win.layout.resize();

  // Only show window if NOT dockable - dockable panels are auto-shown by AE
  if (!isDockable) {
    win.center();
    win.show();
  }
})(this);

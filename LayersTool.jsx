(function LayersTool(thisObj) {
  function buildUI(thisObj) {
    var win =
      thisObj instanceof Panel
        ? thisObj
        : new Window("palette", "LayersTool", undefined, { resizeable: true });

    win.orientation = "column";
    win.alignChildren = ["fill", "top"];
    win.spacing = 3;
    win.margins = 4;

    // --- Helper Functions ---

    function getActiveComp(needsLayers) {
      var comp = app.project.activeItem;
      if (!comp || !(comp instanceof CompItem)) {
        alert("Please select a composition.");
        return null;
      }
      if (needsLayers && comp.selectedLayers.length === 0) {
        alert("Please select at least one layer.");
        return null;
      }
      return comp;
    }

    function getNextNullName(comp) {
      var base = "Null_";
      var maxNum = 0;
      var pattern = /^Null_(\d+)$/;
      for (var i = 1; i <= comp.numLayers; i++) {
        var m = comp.layer(i).name.match(pattern);
        if (m) {
          var n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      var next = maxNum + 1;
      var proposed = base + next;
      // Extra safety: ensure it's truly unique
      while (true) {
        var exists = false;
        for (var j = 1; j <= comp.numLayers; j++) {
          if (comp.layer(j).name === proposed) {
            exists = true;
            break;
          }
        }
        if (!exists) break;
        next++;
        proposed = base + next;
      }
      return proposed;
    }

    function blinkSuccess(btn, origText) {
      btn.text = "✔";
      try {
        win.update();
      } catch (e) {}
      $.sleep(200);
      btn.text = origText;
      try {
        win.update();
      } catch (e) {}
    }

    // === Row 1: NULL | CENTER | SYNC | REFRESH | CLEAR ===
    var row1 = win.add("group");
    row1.orientation = "row";
    row1.alignChildren = ["fill", "center"];
    row1.spacing = 2;

    var nullBtn = row1.add("button", undefined, "Null");
    nullBtn.helpTip = "Parent selected layers to a new centered Null.";

    var centerBtn = row1.add("button", undefined, "Center");
    centerBtn.helpTip =
      "Center the anchor point and position of selected layers.";

    var syncBtn = row1.add("button", undefined, "🔊");
    syncBtn.preferredSize.width = 30;
    syncBtn.helpTip = "Sync Master Audio (Universal Audio)";

    var refreshBtn = row1.add("button", undefined, "🔄");
    refreshBtn.preferredSize.width = 30;
    refreshBtn.helpTip = "Refresh Audio Sync";

    var clearBtn = row1.add("button", undefined, "✖");
    clearBtn.preferredSize.width = 30;
    clearBtn.helpTip = "Clear Audio Sync References";

    // === Row 2: FADE IN | FADE OUT | DURATION | MARKER ===
    var row2 = win.add("group");
    row2.orientation = "row";
    row2.alignChildren = ["fill", "center"];
    row2.spacing = 2;

    var fadeInBtn = row2.add("button", undefined, "In");
    fadeInBtn.preferredSize.width = 30;
    fadeInBtn.helpTip = "Fade Opacity In";

    var fadeOutBtn = row2.add("button", undefined, "Out");
    fadeOutBtn.preferredSize.width = 30;
    fadeOutBtn.helpTip = "Fade Opacity Out";

    var fadeDurationInput = row2.add("edittext", undefined, "1");
    fadeDurationInput.preferredSize.width = 30;
    fadeDurationInput.helpTip = "Fade duration (seconds)";

    var markerBtn = row2.add("button", undefined, "M");
    markerBtn.preferredSize.width = 25;
    markerBtn.helpTip = "Add Marker";

    // === Row 3: SORT PROJECT ===
    var row3 = win.add("group");
    row3.orientation = "row";
    row3.alignChildren = ["fill", "center"];
    row3.spacing = 2;

    var sortBtn = row3.add("button", undefined, "Sort Project Items");
    sortBtn.helpTip = "Remove Unused & Organize Project panel into folders";

    // ========================
    // === Button Logic ===
    // ========================

    // 1. NULL LOGIC - FIXED
    nullBtn.onClick = function () {
      var comp = getActiveComp(true);
      if (!comp) return;

      var selectedLayers = [];
      for (var i = 0; i < comp.selectedLayers.length; i++) {
        selectedLayers.push(comp.selectedLayers[i]);
      }

      app.beginUndoGroup("Parent to Null");

      var topmostLayer = selectedLayers[0];
      for (var i = 1; i < selectedLayers.length; i++) {
        if (selectedLayers[i].index < topmostLayer.index)
          topmostLayer = selectedLayers[i];
      }

      var minInPoint = selectedLayers[0].inPoint;
      var maxOutPoint = selectedLayers[0].outPoint;
      var is3D = false;
      var avgPos = [0, 0, 0];
      var count = 0;

      for (var i = 0; i < selectedLayers.length; i++) {
        var layer = selectedLayers[i];
        if (layer.inPoint < minInPoint) minInPoint = layer.inPoint;
        if (layer.outPoint > maxOutPoint) maxOutPoint = layer.outPoint;

        if (
          layer.threeDLayer ||
          layer.matchName === "ADBE Camera Layer" ||
          layer.matchName === "ADBE Light Layer"
        ) {
          is3D = true;
        }

        try {
          // Get true world position, not local
          var anchorVal = layer
            .property("ADBE Transform Group")
            .property("ADBE Anchor Point").value;
          var worldPos = layer.toWorld(anchorVal);
          avgPos[0] += worldPos[0];
          avgPos[1] += worldPos[1];
          avgPos[2] += worldPos.length > 2 ? worldPos[2] : 0;
          count++;
        } catch (e) {
          try {
            var p = layer
              .property("ADBE Transform Group")
              .property("ADBE Position").value;
            avgPos[0] += p[0];
            avgPos[1] += p[1];
            if (p.length > 2) avgPos[2] += p[2];
            count++;
          } catch (e2) {}
        }
      }

      if (count > 0) {
        avgPos[0] /= count;
        avgPos[1] /= count;
        avgPos[2] /= count;
      } else {
        avgPos = [comp.width / 2, comp.height / 2, 0];
      }

      var nullLayer = comp.layers.addNull();
      nullLayer.name = getNextNullName(comp); // <-- FIX HERE
      nullLayer.moveBefore(topmostLayer);
      nullLayer.inPoint = minInPoint;
      nullLayer.outPoint = maxOutPoint;
      nullLayer.label = 2;

      if (is3D) nullLayer.threeDLayer = true;
      nullLayer
        .property("ADBE Transform Group")
        .property("ADBE Position")
        .setValue(avgPos);

      for (var i = 0; i < selectedLayers.length; i++) {
        selectedLayers[i].parent = nullLayer;
      }

      app.endUndoGroup();
    };

    // 2. CENTER LOGIC - IMPROVED
    centerBtn.onClick = function () {
      var comp = getActiveComp(true);
      if (!comp) return;
      app.beginUndoGroup("Center Anchor & Layer");
      var layersToCenter = [];
      for (var i = 0; i < comp.selectedLayers.length; i++)
        layersToCenter.push(comp.selectedLayers[i]);

      for (var i = 0; i < layersToCenter.length; i++) {
        var layer = layersToCenter[i];
        try {
          var transform = layer.property("ADBE Transform Group");
          if (!transform) continue;
          var anchor = transform.property("ADBE Anchor Point");
          var position = transform.property("ADBE Position");

          // Handle separated position
          if (!position) {
            var posX = transform.property("ADBE Position_0");
            var posY = transform.property("ADBE Position_1");
            if (posX && posY) {
              posX.setValue(comp.width / 2);
              posY.setValue(comp.height / 2);
            }
            continue;
          }

          if (anchor && position) {
            var rect = layer.sourceRectAtTime(comp.time, false);
            var newAnchor = [
              rect.left + rect.width / 2,
              rect.top + rect.height / 2,
            ];
            if (anchor.value.length > 2) newAnchor.push(anchor.value[2]);
            anchor.setValue(newAnchor);

            var newPosition = [comp.width / 2, comp.height / 2];
            if (position.value.length > 2) newPosition.push(position.value[2]);
            position.setValue(newPosition);
          }
        } catch (e) {}
      }
      app.endUndoGroup();
    };

    // 3. UNIVERSAL AUDIO LOGIC
    function runSync() {
      var comp = getActiveComp(false);
      if (!comp) return false;
      var selectedLayers = comp.selectedLayers;
      if (selectedLayers.length === 0 || !selectedLayers[0].hasAudio) {
        alert("Please select an Audio layer in your Master Comp first.");
        return false;
      }
      var masterAudio = selectedLayers[0];
      var origTime = comp.time;
      var origSelection = [];
      for (var i = 0; i < selectedLayers.length; i++)
        origSelection.push(selectedLayers[i]);

      app.beginUndoGroup("Universal Audio Sync");
      propagateAudio(comp, masterAudio);
      comp.time = origTime;
      for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
      for (var i = 0; i < origSelection.length; i++) {
        try {
          origSelection[i].selected = true;
        } catch (e) {}
      }
      app.endUndoGroup();
      return true;
    }

    function propagateAudio(parentComp, parentAudioLayer) {
      for (var i = 1; i <= parentComp.numLayers; i++) {
        var layer = parentComp.layer(i);
        if (
          layer.source &&
          layer.source instanceof CompItem &&
          layer !== parentAudioLayer
        ) {
          var childComp = layer.source;
          var childAudio = childComp.layers.add(parentAudioLayer.source);
          childAudio.selected = false;
          childAudio.name = "REF_SYNC: " + parentAudioLayer.name;
          childAudio.guideLayer = true;
          childAudio.audioEnabled = true;
          childAudio.videoEnabled = false;
          childAudio.label = 8;
          var stretchRatio = 100 / layer.stretch;
          childAudio.startTime =
            (parentAudioLayer.startTime - layer.startTime) * stretchRatio;
          childAudio.stretch = parentAudioLayer.stretch * stretchRatio;
          try {
            childAudio.inPoint =
              (parentAudioLayer.inPoint - layer.startTime) * stretchRatio;
            childAudio.outPoint =
              (parentAudioLayer.outPoint - layer.startTime) * stretchRatio;
          } catch (e) {}
          propagateAudio(childComp, childAudio);
        }
      }
    }

    function clearAllReferences() {
      var comp = app.project.activeItem;
      var origTime = 0;
      var origSelection = [];
      if (comp && comp instanceof CompItem) {
        origTime = comp.time;
        for (var k = 0; k < comp.selectedLayers.length; k++)
          origSelection.push(comp.selectedLayers[k]);
      }
      app.beginUndoGroup("Clear Audio Sync References");
      var items = app.project.items;
      for (var i = 1; i <= items.length; i++) {
        var item = items[i];
        if (item instanceof CompItem) {
          for (var j = item.numLayers; j >= 1; j--) {
            var layer = item.layer(j);
            if (layer.name.indexOf("REF_SYNC:") === 0) {
              layer.locked = false;
              layer.remove();
            }
          }
        }
      }
      if (comp && comp instanceof CompItem) {
        comp.time = origTime;
        for (var i = 1; i <= comp.numLayers; i++)
          comp.layer(i).selected = false;
        for (var k = 0; k < origSelection.length; k++) {
          try {
            origSelection[k].selected = true;
          } catch (e) {}
        }
      }
      app.endUndoGroup();
    }

    syncBtn.onClick = function () {
      if (runSync()) blinkSuccess(syncBtn, "🔊");
    };
    refreshBtn.onClick = function () {
      clearAllReferences();
      if (runSync()) blinkSuccess(refreshBtn, "🔄");
    };
    clearBtn.onClick = function () {
      clearAllReferences();
      blinkSuccess(clearBtn, "✖");
    };

    // 4. FADE LOGIC
    function applyFade(isFadeIn) {
      var comp = getActiveComp(true);
      if (!comp) return;
      var layersToFade = [];
      for (var i = 0; i < comp.selectedLayers.length; i++)
        layersToFade.push(comp.selectedLayers[i]);
      app.beginUndoGroup(isFadeIn ? "Fade In" : "Fade Out");
      var fadeDuration = parseFloat(fadeDurationInput.text);
      if (isNaN(fadeDuration) || fadeDuration <= 0) fadeDuration = 1;
      for (var i = 0; i < layersToFade.length; i++) {
        var layer = layersToFade[i];
        try {
          var opacity = layer
            .property("ADBE Transform Group")
            .property("ADBE Opacity");
          if (!opacity) continue;
          var t1, t2, v1, v2;
          var easeIn = new KeyframeEase(0, 33.333);
          var easeOut = new KeyframeEase(0, 33.333);
          if (isFadeIn) {
            t1 = layer.inPoint;
            t2 =
              layer.inPoint +
              Math.min(fadeDuration, layer.outPoint - layer.inPoint);
            v1 = 0;
            v2 = opacity.valueAtTime(t2, true);
          } else {
            t1 =
              layer.outPoint -
              Math.min(fadeDuration, layer.outPoint - layer.inPoint);
            t2 = layer.outPoint;
            v1 = opacity.valueAtTime(t1, true);
            v2 = 0;
          }
          var k1 = opacity.setValueAtTime(t1, v1);
          var k2 = opacity.setValueAtTime(t2, v2);
          opacity.setTemporalEaseAtKey(k1, [new KeyframeEase(0, 0)], [easeOut]);
          opacity.setTemporalEaseAtKey(k2, [easeIn], [new KeyframeEase(0, 0)]);
        } catch (e) {}
      }
      app.endUndoGroup();
    }
    fadeInBtn.onClick = function () {
      applyFade(true);
    };
    fadeOutBtn.onClick = function () {
      applyFade(false);
    };

    // 5. MARKER LOGIC
    markerBtn.onClick = function () {
      var comp = getActiveComp(false);
      if (!comp) return;
      app.beginUndoGroup("Add Marker");
      var marker = new MarkerValue("M");
      if (comp.selectedLayers.length > 0) {
        for (var i = 0; i < comp.selectedLayers.length; i++)
          comp.selectedLayers[i]
            .property("Marker")
            .setValueAtTime(comp.time, marker);
      } else {
        comp.markerProperty.setValueAtTime(comp.time, marker);
      }
      app.endUndoGroup();
    };

    // 6. SORT PROJECT LOGIC
    sortBtn.onClick = function () {
      app.beginUndoGroup("Sort & Clean Project");
      app.project.removeUnusedFootage();
      var p = app.project;
      var root = p.rootFolder;
      var cachedFolders = {};
      function getRootFolder(name) {
        if (cachedFolders[name]) return cachedFolders[name];
        for (var i = 1; i <= root.numItems; i++) {
          if (
            root.item(i) instanceof FolderItem &&
            root.item(i).name === name
          ) {
            cachedFolders[name] = root.item(i);
            return cachedFolders[name];
          }
        }
        var newFolder = p.items.addFolder(name);
        newFolder.parentFolder = root;
        cachedFolders[name] = newFolder;
        return newFolder;
      }
      var itemsToOrganize = [];
      for (var i = 1; i <= root.numItems; i++)
        itemsToOrganize.push(root.item(i));
      for (var i = 0; i < itemsToOrganize.length; i++) {
        var item = itemsToOrganize[i];
        if (item instanceof FolderItem) continue;
        if (item instanceof CompItem) {
          item.parentFolder =
            item.usedIn.length === 0
              ? getRootFolder("Main Comps")
              : getRootFolder("PreComps");
        } else if (item instanceof FootageItem) {
          if (item.mainSource instanceof SolidSource) {
            item.parentFolder = getRootFolder("Solids");
            continue;
          }
          var hasV = item.hasVideo;
          var hasA = item.hasAudio;
          var dur = item.duration;
          if (hasV) {
            item.parentFolder =
              dur > 0 ? getRootFolder("Video") : getRootFolder("Images");
          } else if (hasA && !hasV) {
            item.parentFolder = getRootFolder("Audio");
          }
        }
      }
      app.endUndoGroup();
    };

    win.layout.layout(true);
    win.onResizing = win.onResize = function () {
      this.layout.resize();
    };
    return win;
  }
  var myScriptPal = buildUI(thisObj);
  if (myScriptPal instanceof Window) {
    myScriptPal.center();
    myScriptPal.show();
  }
})(this);

(function(thisObj) {
    function buildUI(thisObj) {
        // Create window or panel with resizeable enabled
        var win = (thisObj instanceof Panel) ? thisObj : new Window("palette", "Preset Pro", undefined, {resizeable: true});
        
        // --- UI STYLING ---
        var bgColor = [0.15, 0.15, 0.15, 1];
        win.graphics.backgroundColor = win.graphics.newBrush(win.graphics.BrushType.SOLID_COLOR, bgColor);
        
        win.spacing = 8;
        win.margins = 10;
        win.alignChildren = ["fill", "top"];

        // --- ROW 1: BUTTONS (RESPONSIVE) ---
        var buttonRow = win.add("group");
        buttonRow.orientation = "row";
        buttonRow.spacing = 10;
        buttonRow.alignChildren = ["fill", "fill"];

        var btnBrowse = buttonRow.add("button", undefined, "PICK PRESET");
        btnBrowse.alignment = ["fill", "fill"];
        btnBrowse.preferredSize.height = 30;

        var btnApply = buttonRow.add("button", undefined, "APPLY");
        btnApply.alignment = ["fill", "fill"];
        btnApply.preferredSize.height = 30;
        btnApply.enabled = false;

        // --- ROW 2: PRESET NAME ---
        var infoRow = win.add("group");
        infoRow.orientation = "row";
        infoRow.alignChildren = ["fill", "center"];

        var lblPath = infoRow.add("statictext", undefined, "No preset selected...", {truncate: "middle"});
        lblPath.alignment = ["fill", "center"];
        lblPath.graphics.foregroundColor = win.graphics.newPen(win.graphics.PenType.SOLID_COLOR, [0.5, 0.5, 0.5, 1], 1);
        lblPath.graphics.font = ScriptUI.newFont("Tahoma", "Italic", 11);

        // --- LOGIC ---
        var selectedFile = null;

        // Pick File Logic
        btnBrowse.onClick = function() {
            var file = File.openDialog("Select After Effects Preset", "After Effects Presets:*.ffx");
            if (file) {
                selectedFile = file;
                // decodeURI removes the %20 and other characters from the name
                lblPath.text = "Preset: " + decodeURI(file.name);
                lblPath.graphics.foregroundColor = win.graphics.newPen(win.graphics.PenType.SOLID_COLOR, [0.2, 0.7, 1.0, 1], 1);
                btnApply.enabled = true;
            }
        };

        // Apply Logic
        btnApply.onClick = function() {
            var activeComp = app.project.activeItem;
            if (!(activeComp instanceof CompItem) || activeComp.selectedLayers.length === 0) {
                alert("Select layers first!");
                return;
            }

            app.beginUndoGroup("Apply Preset to Each Layer Start");

            // 1. Store the initial selection to a temporary array
            var targetLayers = [];
            for (var i = 0; i < activeComp.selectedLayers.length; i++) {
                targetLayers.push(activeComp.selectedLayers[i]);
            }

            var originalTime = activeComp.time;

            // 2. Loop through each layer one by one
            for (var j = 0; j < targetLayers.length; j++) {
                var layer = targetLayers[j];

                // DESELECT ALL LAYERS
                // This forces AE to focus only on the specific layer we are about to process
                for (var k = 0; k < activeComp.layers.length; k++) {
                    activeComp.layers[k+1].selected = false;
                }

                // SELECT ONLY the current layer in the loop
                layer.selected = true;

                // Move playhead to the InPoint (start) of THIS specific layer
                activeComp.time = layer.inPoint;

                try {
                    // Apply preset at the current playhead position
                    layer.applyPreset(selectedFile);
                } catch (e) {
                    // Fail silently for incompatible layer types (e.g., Audio)
                }
            }

            // 3. Restore the original selection and time for the user
            for (var l = 0; l < targetLayers.length; l++) {
                targetLayers[l].selected = true;
            }
            activeComp.time = originalTime;

            app.endUndoGroup();
        };

        // UI Refresh on resize
        win.onResizing = win.onResize = function() {
            this.layout.resize();
        };

        win.layout.layout(true);
        return win;
    }

    var myPanel = buildUI(thisObj);
    if (myPanel instanceof Window) myPanel.show();
})(this);

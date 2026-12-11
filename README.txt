LATEX MATH PANEL

Run "LaTeX Math Panel.exe". No extra software is required.
Click a symbol to paste its LaTeX command into the previous app.
The panel hides after selection. Ctrl+Alt+M opens it again near your mouse.
Esc or the close button hides it. Right-click the tray icon and choose Exit to quit.
The app must be running for Ctrl+Alt+M to work. It does not install itself at startup.

ACTIONS RING
1. Launch the panel once, then focus your editor.
2. In Logi Options+, open Actions Ring > Layout > Customize Ring.
3. Add a Keyboard Shortcut action to a bubble and record Ctrl+Alt+M.
4. Name it "LaTeX Math". Configure the profile used by your editor.
5. From your editor, open the ring, select LaTeX Math, then choose a symbol.
If Open Application is available, you can instead point it to the panel EXE.
Launching a second copy brings the existing panel forward.

CUSTOMIZE
Right-click the tray icon > Edit symbols. The list has three tab-separated columns:
Name, Preview, LaTeX. Save as UTF-8, then use Reload symbols in the tray menu.
Use literal backslashes in commands. The preview is a label, not rendered LaTeX.

BEHAVIOR
Commands replace the current clipboard contents. Uncheck automatic paste for copy-only mode.
Templates contain empty braces; move your cursor back to fill them after insertion.
Use a LaTeX-capable editor or math mode to render commands. The panel sends plain text;
it does not add $ delimiters or convert commands into formatted equations.
Automatic paste uses Ctrl+V and requires an ordinary desktop text field. An editor
running as administrator can block paste from this app. Use manual paste in that case.
If Ctrl+Alt+M is already used by another app, launch the EXE or use the tray icon.

BUILD FROM SOURCE
Run build.ps1 with Windows PowerShell 5.1. The supplied EXE was built from MathPanel.cs.

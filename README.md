# LaTeX Math Panel

A small desktop panel for your common LaTeX commands. Open it from Logitech Actions Ring, search or click a symbol, and paste into your previous app.

Includes **π**, theta, exponents, fractions, roots, integrals, sums, the six trigonometric functions, and their inverses. Commands insert as plain LaTeX; use your editor's math mode to render them. Empty braces are placeholders you fill after insertion.

## Install

Download an installer from this repository's **Releases** page while signed into an account with access to the private repository.

- **Windows:** run the Windows `.exe` installer. It installs for your user and creates Start menu and desktop shortcuts. Uninstall through Windows Settings → Apps.
- **macOS (Intel and Apple Silicon):** open the universal `.dmg` and drag LaTeX Math Panel into Applications.

Installers currently have **no trusted publisher certificate**, and the Mac app is not notarized. It has an ad-hoc signature for Apple Silicon compatibility. Windows and macOS can warn or block opening it. A signed, notarized distribution requires the owner's developer certificates. Automatic paste on macOS requires permission under **System Settings → Privacy & Security → Accessibility**. The menu bar icon has an **Enable automatic paste** item to request access; restart afterward. Copy-only mode works without Accessibility access.

## Actions Ring

1. Launch LaTeX Math Panel.
2. In **Logi Options+ → Actions Ring → Layout → Customize Ring**, add a **Keyboard Shortcut** action.
3. Assign **Ctrl + Alt + M** on Windows or **Command + Option + M** on macOS.
4. Name the bubble **LaTeX Math**, and add it to your editor's Actions Ring profile.
5. With your editor focused, select that bubble, then choose a symbol.

Escape or the window's close button hides the panel. Its tray/menu bar icon opens it again or quits the app. The app must be running for the shortcut to work. **Start at login** is optional and off by default. The old Windows-only panel uses the same shortcut: quit that old app from its tray menu before using this version.

To change the key combination, click **Change shortcut… → Record**, press the combination, then click **Save shortcut**. **Use default** restores the default combination when saved. A shortcut already used by another app is rejected while your existing shortcut stays active. Your choice is saved between launches. Update the Keyboard Shortcut action in Logi Options+ to match the new combination.

## Customize

### Settings and themes

Open the **Settings** folder button at the top right. It contains **Themes**, typing and selection preferences, your keyboard shortcut, and software updates. Press Escape or choose **← Symbols** to return to the picker.

Choose **Modern** for the original appearance that follows the system light/dark setting, or **TI-84 inspired** for a green LCD-style display, a five-column keypad, colored function legends, and a locally bundled pixel-style font. Theme changes are saved automatically and work offline. The calculator-inspired theme is an original design, not a calculator emulator or an official Texas Instruments product. Its VT323 font is distributed under the SIL Open Font License; the license is included in `app/fonts/OFL.txt`.

### Apply functions to highlighted text

Enable **Apply to highlighted text**, highlight an expression in your editor, then open the panel using its shortcut or Actions Ring. The panel copies the selection and shows a preview. Choosing a function replaces the original highlight when automatic paste is enabled:

- `x` + **Square** → `x^2`
- `1/2` + **Fraction** → `\frac{1}{2}`
- `x+1` + **Square root** → `\sqrt{x+1}`
- `x` + **Sine** → `\sin\left(x\right)`

Compound bases are grouped before squaring. Fractions split at one slash outside brackets; a selection without a slash fills the numerator and leaves the denominator empty. More than one slash outside brackets is rejected as ambiguous. Math delimiters such as `$...$` are preserved. Integrals and sums prepend their command to the selected expression without inventing a differential or variable. Plain symbol buttons such as pi insert their usual command.

This mode is off by default and uses the editor's Copy shortcut to read the highlight; the clipboard changes to the selected text when opening the panel, then to the final command when you choose a function. Only enable it when you have highlighted an expression: some code editors copy the whole current line when there is no selection. Check the preview before choosing a function. On macOS, capturing a highlight also requires Accessibility access. If no selection is captured, applying a function is blocked rather than using old clipboard text. With automatic paste off, the transformed result is copied for manual pasting.

### Edit the symbol list

Use **Edit symbols** from the tray/menu bar icon, save the file, then choose **Reload symbols**. Each line has three tab-separated columns: `Name`, `Preview`, `LaTeX`. Use literal backslashes, for example `Pi<TAB>π<TAB>\pi` (replace `<TAB>` with a tab). The preview is a label, not rendered LaTeX.

Your custom file and preferences are stored in the standard application-data folder and preserved across upgrades:

- Windows: `%APPDATA%/latex-math-panel/`
- macOS: `~/Library/Application Support/latex-math-panel/`

Automatic paste replaces your clipboard with the chosen command, returns focus to the previous app, checks that focus still belongs there, and sends the system paste shortcut. Disable the checkbox to copy instead. Pasting into an app running as administrator on Windows may require manual paste. Use a text field in your editor; the panel does not determine whether the active application accepts LaTeX.

On Windows, each copy/paste action starts a short-lived helper while the panel is focused, so the helper can perform the foreground handoff. The panel stays visible until the paste finishes. Activation is checked against the actual foreground window, and held shortcut modifiers must be released before the keystroke is sent. If focus changes or activation is denied, no paste keystroke is sent; the command remains on the clipboard.

## Optional update checks

**Check online for updates** is off by default. When enabled and configured, it checks the latest stable GitHub release on startup, when enabled, when you choose **Check now**, and every 12 hours while running. It reports new versions and opens the release page for manual download; it does not install updates automatically.

Because this repository is private, click **GitHub access…** and supply a fine-grained GitHub token with this repository selected and **Contents: Read-only** permission. The token's account must already have access to the repository. The app encrypts the token with the operating system credential protection and sends it only to `api.github.com`. No token is bundled in the source or installers. Use **Remove saved token** to delete the saved credential. Disabling the checkbox stops future requests and cancels any check in progress.

The symbol picker works offline with no account or token. With update checks disabled, the app makes no network requests.

## Development

Requires Node.js 22+ and npm. Build on the platform you are targeting.

```sh
npm ci
npm test
npm run build:native
npm start
```

Windows native helper builds with the .NET Framework compiler included with Windows PowerShell 5.1. macOS builds require Xcode command line tools (`swiftc`, `lipo`, and `codesign`); the helper and app are built universal for Intel and Apple Silicon. The Mac helper uses Accessibility APIs for automatic paste.

For a Windows desktop integration check, first run `npm run build:native`, then run `scripts/test-focus.ps1` using Windows PowerShell 5.1. Click **Run check** in the temporary FocusSmoke window. It starts its own small test editor, checks the foreground handoff and real paste, restores the clipboard, and closes both test windows. It never targets the user's editor or ChatGPT.

```sh
npm run dist:win
# On macOS:
npm run dist:mac
```

The GitHub Actions workflow builds both installers on their native platforms. Push a version tag such as `v1.0.0` to attach them to a GitHub release. A manual workflow run builds downloadable artifacts without creating a release. macOS builds are compiled on a Mac runner; they require a real Mac for end-to-end permission, focus, and paste testing.

`MathPanel.cs`, `build.ps1`, and `README.txt` preserve the original Windows-only prototype. The installers use the cross-platform app in `app/` with platform helpers in `native/`.

For existing local shortcuts pointing at the original root-level Windows EXE, `native/WindowsLegacyLauncher.cs` provides a compatibility launcher that opens `dist/win-unpacked/LaTeX Math Panel.exe`. It registers no keyboard shortcuts. Close any running prototype before switching to the current panel, so the current app can claim its configured shortcut.

using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

// Compatibility launcher for the original prototype's location. It never
// registers a shortcut; the current panel is the only shortcut owner.
class WindowsLegacyLauncher {
  [STAThread] static int Main() {
    string target = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "dist", "win-unpacked", "LaTeX Math Panel.exe");
    if (!File.Exists(target)) {
      MessageBox.Show("The current panel was not found. Open the installed LaTeX Math Panel from the Start menu, or rebuild the app with npm run pack.", "LaTeX Math Panel");
      return 1;
    }
    try {
      Process.Start(new ProcessStartInfo(target) { WorkingDirectory=Path.GetDirectoryName(target), UseShellExecute=true });
      return 0;
    } catch (Exception error) { MessageBox.Show(error.Message, "LaTeX Math Panel"); return 1; }
  }
}

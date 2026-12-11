using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

class WindowsPasteHelper {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
  static int owner;
  static readonly JavaScriptSerializer json = new JavaScriptSerializer();
  static object Capture() {
    IntPtr h = GetForegroundWindow();
    if (h == IntPtr.Zero) return null;
    uint pid; GetWindowThreadProcessId(h, out pid);
    if (pid == owner || pid == Process.GetCurrentProcess().Id) return null;
    try { if (Process.GetProcessById((int)pid).ProcessName.StartsWith("logi", StringComparison.OrdinalIgnoreCase)) return null; }
    catch { return null; }
    return new { hwnd = h.ToInt64().ToString(), pid = pid };
  }
  static IntPtr FocusTarget(Dictionary<string, object> target) {
    IntPtr h = new IntPtr(Int64.Parse((string)target["hwnd"]));
    uint expected = Convert.ToUInt32(target["pid"]), actual;
    GetWindowThreadProcessId(h, out actual);
    if (!IsWindow(h) || expected != actual || actual == owner) throw new Exception("The previous editor is no longer available.");
    if (!SetForegroundWindow(h)) throw new Exception("Windows could not focus the previous editor.");
    Thread.Sleep(180);
    if (GetForegroundWindow() != h) throw new Exception("Focus changed before pasting.");
    return h;
  }
  static object Selection(Dictionary<string, object> target) {
    var h = FocusTarget(target);
    uint sequence = GetClipboardSequenceNumber();
    SendKeys.SendWait("^c");
    for (int i=0; i<20; i++) {
      Thread.Sleep(40);
      if (GetForegroundWindow() != h) throw new Exception("Focus changed while capturing highlighted text.");
      if (GetClipboardSequenceNumber() != sequence) {
        try { if (Clipboard.ContainsText()) { string text = Clipboard.GetText(); if (text.Length > 20000) throw new Exception("Highlight a shorter expression (under 20,000 characters)."); return text; } } catch (System.Runtime.InteropServices.ExternalException) { continue; }
        return "";
      }
    }
    return "";
  }
  static void Paste(Dictionary<string, object> target) {
    FocusTarget(target);
    SendKeys.SendWait("^v");
  }
  [STAThread] static void Main(string[] args) {
    owner = Int32.Parse(args[0]);
    string line;
    while ((line = Console.ReadLine()) != null) {
      object id = null;
      try {
        var request = json.Deserialize<Dictionary<string, object>>(line);
        id = request["id"];
        var action = (string)request["action"];
        object result;
        if (action == "capture") result = Capture();
        else if (action == "selection") result = Selection((Dictionary<string, object>)request["target"]);
        else if (action == "paste") { Paste((Dictionary<string, object>)request["target"]); result = true; }
        else throw new Exception("Unknown helper action.");
        Console.WriteLine(json.Serialize(new { id = id, result = result }));
      } catch (Exception ex) { Console.WriteLine(json.Serialize(new { id = id, error = ex.Message })); }
    }
  }
}

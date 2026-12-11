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
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int command);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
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
    if (IsIconic(h)) ShowWindowAsync(h, 9);
    // Activation across processes is asynchronous. The actual foreground window
    // is authoritative, including when SetForegroundWindow reports zero but the
    // editor is already active.
    if (GetForegroundWindow() != h) SetForegroundWindow(h);
    for (int i=0; i<40 && GetForegroundWindow()!=h; i++) Thread.Sleep(20);
    if (GetForegroundWindow() != h) throw new Exception("Windows did not activate your editor. Click its text box, then reopen the panel.");
    // A held modifier from the opening shortcut must not turn Ctrl+V into a
    // different shortcut in the target editor.
    for (int i=0; i<35; i++) {
      if ((GetAsyncKeyState(0x10)&0x8000)==0 && (GetAsyncKeyState(0x11)&0x8000)==0 && (GetAsyncKeyState(0x12)&0x8000)==0 && (GetAsyncKeyState(0x5B)&0x8000)==0 && (GetAsyncKeyState(0x5C)&0x8000)==0) break;
      if (i==34) throw new Exception("Release the shortcut keys, then choose the symbol again.");
      Thread.Sleep(20);
    }
    Thread.Sleep(60);
    GetWindowThreadProcessId(h, out actual);
    if (GetForegroundWindow()!=h || actual!=expected) throw new Exception("Focus changed before pasting.");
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

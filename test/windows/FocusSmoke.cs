using System;
using System.IO;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Threading.Tasks;

// Runs only against a temporary editor owned by this test. Never targets a user's editor.
class FocusSmoke {
  class TestEditor : Form { protected override bool ShowWithoutActivation { get { return true; } } }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  static readonly JavaScriptSerializer json = new JavaScriptSerializer();
  [STAThread] static int Main(string[] args) {
    Application.EnableVisualStyles();
    string folder=args[1];
    if(args[0]=="editor") {
      var editor=new TestEditor { Text="LaTeX temporary test editor", Width=450, Height=180 };
      var text=new TextBox { Dock=DockStyle.Fill, Multiline=true, Text="x" };
      editor.Controls.Add(text);
      text.TextChanged += delegate { File.WriteAllText(Path.Combine(folder,"text.txt"),text.Text); };
      editor.Shown += delegate { text.SelectAll(); File.WriteAllText(Path.Combine(folder,"target.json"),json.Serialize(new { hwnd=editor.Handle.ToInt64().ToString(), pid=Process.GetCurrentProcess().Id })); };
      Application.Run(editor); return 0;
    }
    string helper=args[2];
    int exit=1;
    var panel=new Form { Text="LaTeX focus handoff check", Width=450, Height=150 };
    panel.Controls.Add(new Label { Text="Click Run check to test paste in a temporary editor. This window closes automatically afterward.", Dock=DockStyle.Fill, Padding=new Padding(15) });
    var runButton=new Button { Text="Run check", Dock=DockStyle.Bottom, Height=35 }; panel.Controls.Add(runButton);
    Process editorProcess=null, worker=null;
    IDataObject savedClipboard=null;
    var saved=new DataObject();
    bool changedClipboard=false;
    runButton.Click += async delegate {
      runButton.Enabled=false;
      try {
        editorProcess=Process.Start(new ProcessStartInfo(Application.ExecutablePath,"editor \""+folder+"\"") { UseShellExecute=false });
        for(int i=0;i<60 && !File.Exists(Path.Combine(folder,"target.json"));i++) await Task.Delay(50);
        if(!File.Exists(Path.Combine(folder,"target.json"))) throw new Exception("Test editor did not start.");
        var target=json.DeserializeObject(File.ReadAllText(Path.Combine(folder,"target.json")));
        savedClipboard=Clipboard.GetDataObject();
        if(savedClipboard!=null) foreach(string format in savedClipboard.GetFormats(false)) {
          object data=savedClipboard.GetData(format,false);
          var stream=data as MemoryStream;
          if(stream!=null) data=new MemoryStream(stream.ToArray());
          if(data!=null) saved.SetData(format,false,data);
        }
        panel.Activate();
        for(int i=0;i<30 && GetForegroundWindow()!=panel.Handle;i++) await Task.Delay(20);
        if(GetForegroundWindow()!=panel.Handle) throw new Exception("Could not activate the test panel on this desktop.");
        Clipboard.SetText("\\theta"); changedClipboard=true;
        // Start the helper while its parent is the foreground process, just as
        // the fixed Electron app does after the user clicks a symbol.
        worker=Process.Start(new ProcessStartInfo(helper,Process.GetCurrentProcess().Id.ToString()) { UseShellExecute=false, CreateNoWindow=true, RedirectStandardInput=true, RedirectStandardOutput=true });
        worker.StandardInput.WriteLine(json.Serialize(new { id=1,action="paste",target=target }));
        var responseTask=worker.StandardOutput.ReadLineAsync();
        if(await Task.WhenAny(responseTask,Task.Delay(5000))!=responseTask) throw new Exception("Paste helper timed out.");
        var response=json.Deserialize<System.Collections.Generic.Dictionary<string,object>>(responseTask.Result);
        if(response.ContainsKey("error")) throw new Exception((string)response["error"]);
        for(int i=0;i<30 && (!File.Exists(Path.Combine(folder,"text.txt")) || File.ReadAllText(Path.Combine(folder,"text.txt"))!="\\theta");i++) await Task.Delay(30);
        if(!File.Exists(Path.Combine(folder,"text.txt")) || File.ReadAllText(Path.Combine(folder,"text.txt"))!="\\theta") throw new Exception("The editor did not receive the paste.");
        File.WriteAllText(Path.Combine(folder,"result.txt"),"PASS: foreground handoff and actual paste replaced selected x with \\theta in the temporary editor."); exit=0;
      } catch(Exception error) { File.WriteAllText(Path.Combine(folder,"result.txt"),"FAIL: "+error.Message); }
      finally {
        if(worker!=null) { try { worker.StandardInput.Close(); if(!worker.HasExited) worker.Kill(); } catch {} }
        if(editorProcess!=null) { try { editorProcess.CloseMainWindow(); } catch {} }
        if(changedClipboard) { try { if(savedClipboard!=null) Clipboard.SetDataObject(saved,true); else Clipboard.Clear(); } catch {} }
        panel.Close();
      }
    };
    Application.Run(panel); return exit;
  }
}

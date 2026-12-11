using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Drawing;
using System.Diagnostics;
using System.Threading;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Collections.Generic;

class Symbol { public string Name, Preview, Latex; }
class MathPanel : Form {
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint id);
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mods, uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
    readonly TextBox search = new TextBox();
    readonly FlowLayoutPanel grid = new FlowLayoutPanel();
    readonly Label status = new Label();
    readonly CheckBox paste = new CheckBox();
    readonly NotifyIcon tray = new NotifyIcon();
    readonly System.Windows.Forms.Timer monitor = new System.Windows.Forms.Timer();
    readonly EventWaitHandle signal;
    List<Symbol> symbols;
    IntPtr target;
    bool exiting, registered;
    static string DataPath { get { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "symbols.tsv"); } }

    static List<Symbol> ReadSymbols() {
        var result = new List<Symbol>();
        foreach (string line in File.ReadAllLines(DataPath, Encoding.UTF8).Skip(1)) {
            if (String.IsNullOrWhiteSpace(line)) continue;
            var fields = line.Split('\t');
            if (fields.Length != 3 || fields.Any(String.IsNullOrWhiteSpace)) throw new Exception("Each symbol needs Name, Preview, and LaTeX separated by tabs.");
            result.Add(new Symbol { Name=fields[0], Preview=fields[1].Trim(), Latex=fields[2] });
        }
        if (result.Count == 0) throw new Exception("The symbols list is empty.");
        return result;
    }

    [STAThread] static int Main(string[] args) {
        try {
            var items = ReadSymbols();
            if (args.Contains("--check")) return items.Count > 0 ? 0 : 2;
            bool created;
            using (var mutex = new Mutex(true, "Local\\SamLatexMathPanel", out created))
            using (var activate = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\SamLatexMathPanelShow")) {
                if (!created) { activate.Set(); return 0; }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MathPanel(items, activate));
            }
            return 0;
        } catch (Exception ex) { MessageBox.Show(ex.Message, "LaTeX panel"); return 1; }
    }

    MathPanel(List<Symbol> items, EventWaitHandle activate) {
        symbols=items; signal=activate;
        target=GetForegroundWindow();
        Text="LaTeX Math Panel"; ClientSize=new Size(570, 490);
        MinimumSize=new Size(440, 400); StartPosition=FormStartPosition.Manual;
        Font=new Font("Segoe UI", 10); BackColor=Color.FromArgb(247,248,252);
        KeyPreview=true; TopMost=true;
        var layout=new TableLayoutPanel { Dock=DockStyle.Fill, RowCount=4, ColumnCount=1, Padding=new Padding(16) };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute,40));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent,100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute,32));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute,40));
        search.Dock=DockStyle.Fill; search.Margin=new Padding(0,0,0,10);
        search.AccessibleName="Search symbols by name or LaTeX command";
        search.TextChanged += delegate { Render(); };
        grid.Dock=DockStyle.Fill; grid.AutoScroll=true; grid.WrapContents=true;
        grid.AccessibleName="Math symbols";
        paste.Text="Paste into previous app automatically"; paste.Checked=true; paste.AutoSize=true;
        status.Dock=DockStyle.Fill; status.ForeColor=Color.FromArgb(70,80,100);
        layout.Controls.Add(search,0,0); layout.Controls.Add(grid,0,1); layout.Controls.Add(paste,0,2); layout.Controls.Add(status,0,3); Controls.Add(layout);
        var menu=new ContextMenuStrip();
        menu.Items.Add("Open panel",null,delegate { OpenPanel(); });
        menu.Items.Add("Edit symbols",null,delegate { Process.Start("notepad.exe", "\""+DataPath+"\""); });
        menu.Items.Add("Reload symbols",null,delegate { try { symbols=ReadSymbols(); Render(); } catch(Exception ex) { MessageBox.Show(ex.Message); } });
        menu.Items.Add("Exit",null,delegate { exiting=true; Close(); });
        tray.Icon=SystemIcons.Application; tray.Text="LaTeX Panel - Ctrl+Alt+M"; tray.ContextMenuStrip=menu; tray.Visible=true;
        tray.DoubleClick += delegate { OpenPanel(); };
        monitor.Interval=150; monitor.Tick += delegate { if (!Visible) CaptureTarget(); if (signal.WaitOne(0)) OpenPanel(); }; monitor.Start();
        Shown += delegate { PlacePanel(); search.Focus(); };
        KeyDown += delegate(object sender, KeyEventArgs e) { if(e.KeyCode==Keys.Escape) { Hide(); e.Handled=true; } };
        FormClosing += delegate(object sender, FormClosingEventArgs e) { if(!exiting) { e.Cancel=true; Hide(); } };
        Render();
    }

    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e); registered=RegisterHotKey(Handle,1,0x4003,(uint)Keys.M);
        if(!registered) status.Text="Ctrl+Alt+M is in use. Launch the app or use its tray icon.";
    }
    protected override void WndProc(ref Message m) { if(m.Msg==0x0312 && m.WParam.ToInt32()==1) OpenPanel(); base.WndProc(ref m); }
    protected override void Dispose(bool disposing) { if(disposing) { UnregisterHotKey(Handle,1); monitor.Dispose(); tray.Dispose(); } base.Dispose(disposing); }

    void CaptureTarget() {
        IntPtr h=GetForegroundWindow(); if(h==IntPtr.Zero || h==Handle) return;
        uint pid; GetWindowThreadProcessId(h,out pid);
        try { string name=Process.GetProcessById((int)pid).ProcessName; if(pid==(uint)Process.GetCurrentProcess().Id || name.StartsWith("logi",StringComparison.OrdinalIgnoreCase)) return; } catch { return; }
        target=h;
    }
    void PlacePanel() {
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        Location=new Point(Math.Max(area.Left,Math.Min(Cursor.Position.X-Width/2,area.Right-Width)),Math.Max(area.Top,Math.Min(Cursor.Position.Y-50,area.Bottom-Height)));
    }
    void OpenPanel() { if(!Visible) CaptureTarget(); PlacePanel(); Show(); Activate(); search.SelectAll(); search.Focus(); }
    void Render() {
        grid.SuspendLayout(); while(grid.Controls.Count>0) grid.Controls[0].Dispose();
        foreach(var s in symbols.Where(s => (s.Name+" "+s.Latex+" "+s.Preview).IndexOf(search.Text,StringComparison.OrdinalIgnoreCase)>=0)) {
            var b=new Button { Width=158, Height=86, Text=s.Preview+"  "+s.Name+Environment.NewLine+s.Latex, BackColor=Color.White, FlatStyle=FlatStyle.Flat, Margin=new Padding(0,0,10,10), AccessibleName=s.Name+", "+s.Latex };
            b.FlatAppearance.BorderColor=Color.FromArgb(215,220,232);
            Symbol item=s; b.Click += delegate { Choose(item); }; grid.Controls.Add(b);
        }
        grid.ResumeLayout(); status.Text="Search by name or command. Esc hides. Ctrl+Alt+M opens.";
    }
    void Choose(Symbol s) {
        try { Clipboard.SetText(s.Latex); } catch { status.Text="Clipboard busy. Try clicking the symbol again."; return; }
        if(!paste.Checked) { status.Text="Copied "+s.Latex+" - paste with Ctrl+V."; return; }
        if(target==IntPtr.Zero || !IsWindow(target)) { status.Text="Copied. Focus your editor, reopen with Ctrl+Alt+M, and try again."; return; }
        Hide();
        if(!SetForegroundWindow(target)) { Show(); status.Text="Copied. Could not focus your editor; paste with Ctrl+V."; return; }
        var delay=new System.Windows.Forms.Timer { Interval=180 };
        delay.Tick += delegate {
            delay.Stop(); delay.Dispose();
            if(GetForegroundWindow()==target) {
                try { SendKeys.SendWait("^v"); } catch { Show(); status.Text="Copied. Paste manually with Ctrl+V."; }
            } else { Show(); status.Text="Focus changed. Command copied; paste with Ctrl+V."; }
        }; delay.Start();
    }
}

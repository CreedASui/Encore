using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

internal static partial class Edition {
    // Restrict native dependencies to the installed launcher directory and Windows.
    [UnmanagedFunctionPointer(CallingConvention.StdCall, CharSet=CharSet.Unicode)]
    private delegate int OpenDelegate([MarshalAs(UnmanagedType.LPWStr)] string path);
    [DllImport("Encore.Input.dll", ExactSpelling=true)]
    [DefaultDllImportSearchPaths(DllImportSearchPath.AssemblyDirectory | DllImportSearchPath.System32)]
    private static extern int EncoreRun(OpenDelegate open);
    [DllImport("Encore.Input.dll", ExactSpelling=true, CharSet=CharSet.Unicode)]
    [DefaultDllImportSearchPaths(DllImportSearchPath.AssemblyDirectory | DllImportSearchPath.System32)]
    private static extern void EncoreStage(string message);
    [DllImport("Encore.Input.dll", ExactSpelling=true)]
    [DefaultDllImportSearchPaths(DllImportSearchPath.AssemblyDirectory | DllImportSearchPath.System32)]
    private static extern int EncoreCheck();

    const string current="fde940d0a6b437edc5d84ee6133143f7fc947392ac27ccc7b1df86ac8e1bade4";
    const BindingFlags flags=BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
    private static readonly string home=AppDomain.CurrentDomain.BaseDirectory;
    private static bool checking;
    private static readonly UTF8Encoding utf8=new UTF8Encoding(false,true);
    static string Hash(string path) {
        using(var stream=File.OpenRead(path))
        using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    // A supported game must have all required rendering markers. Never install a partial theme.
    static void Edit(StringBuilder board,string from,string to,bool required) {
        if(required) {
            var snapshot=board.ToString();
            int at=snapshot.IndexOf(from,StringComparison.Ordinal);
            if(at<0 || snapshot.IndexOf(from,at+from.Length,StringComparison.Ordinal)>=0)
                throw new NotSupportedException(checking?"Unsupported marker: "+from:"This updated board needs a newer version of Encore Play.");
        }
        board.Replace(from,to);
    }
    static void Theme(string text, TextWriter writer) {
        // The data and Three.js sections are large. Isolate the short game logic tail.
        int at=text.LastIndexOf("const hues=['#56e5da'",StringComparison.Ordinal);
        if(at<0)throw new NotSupportedException("Palette unavailable.");
        var b=new StringBuilder(text.Substring(at).Replace("\r\n","\n"));
        Edit(b,"const hues=['#56e5da','#ffbd5a','#fe8cb1','#a99aff']",
            "const hues=['#24e584','#ff4c60','#ffd74c','#3698ff']",true);
        Edit(b,"hues.splice(0,hues.length,'#56e5da','#ffbd5a',...(cfg.five?['#75c5ff']:[]),'#fe8cb1','#a99aff');",
            "hues.splice(0,hues.length,'#24e584','#ff4c60','#ffd74c','#3698ff',...(cfg.five?['#ff8b32']:[]));"+
            "document.title='ENCORE ['+(cfg.five?5:4)+']';",true);
        Edit(b,"chooseLayout(cfg.five);save();","if(!cfg.riffLayout){cfg.five=true;cfg.riffLayout=1;}chooseLayout(cfg.five);save();",true);
        Edit(b,"color:cand.hold?hues[l]:cand.ace?'#ffe6a4':'#b4eae6'","color:hues[l]",false);
        Edit(b,"n.feral?'#ffd987':col","col",false);
        // Preserve bright highlights, gold framing, song-specific stage lighting and grade symbols.
        // The 3D cello has four strings. In five-fret mode a yellow attack
        // excites both middle strings, while blue and orange move right.
        var prefix=text.Substring(0,at).Replace("const laneColors=[0x62ffe9,0xffca6b,0xff88b9,0xabaaff].map(color);",
            "const fretTints=[0x24e584,0xff4c60,0xffd74c,0x3698ff,0xff8b32].map(color),laneColors=fretTints.slice(0,4);")
            .Replace("const primary=h.lanes[s.five&&i>=2?i+1:i];",
            "const primary=h.lanes[s.five&&i>=2?i+1:i];laneColors[i]=fretTints[center&&(!primary||center.age<primary.age)?2:s.five&&i>=2?i+1:i];")
            .Replace("const h=s.impact?.lanes[i];",
            "const directHit=s.impact?.lanes[s.five&&i>=2?i+1:i],sharedHit=s.five&&(i===1||i===2)?s.impact?.lanes[2]:null;const h=sharedHit&&(!directHit||sharedHit.age<directHit.age)?sharedHit:directHit;");
        Integrate(b);
        writer.Write(prefix);
        Extend(writer);
        writer.Write(b.ToString());
    }

    static string Build(string path, bool openBrowser) {
        // Load only the pinned, published assembly. Its own Prepare routine is responsible
        // for validation, cache recovery, downloading signed updates and offline startup.
        using(var readLock=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)) {
            if(Hash(path)!=current)throw new NotSupportedException("Original Encore release required.");
            var game=Assembly.LoadFrom(path);
            var launcher=game.GetType("Encore.Launcher",true);
            if(!checking)EncoreStage("Checking for game updates");
            launcher.GetMethod("Prepare",flags).Invoke(null,null);
            var issue=launcher.GetField("failure",flags).GetValue(null) as Exception;
            if(issue!=null)throw new InvalidOperationException("The original updater could not prepare the game.",issue);
            var field=launcher.GetField("html",flags);
            string original=(string)field.GetValue(null);
            if(String.IsNullOrEmpty(original) || !File.Exists(original))throw new FileNotFoundException("Encore did not return a game file.");
            if(!checking)EncoreStage("Lighting the fretboard");
            var folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"EncorePlay","Stage");
            Directory.CreateDirectory(folder);
            if((File.GetAttributes(folder)&FileAttributes.ReparsePoint)!=0)throw new IOException("Invalid stage directory.");
            var target=Path.Combine(folder,"Encore.html");
            var tmp=Path.Combine(folder,Guid.NewGuid().ToString("N")+".tmp");
            try {
                var content=File.ReadAllText(original,utf8);
                using(var stream=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                using(var writer=new StreamWriter(stream,utf8))Theme(content,writer);
                if(File.Exists(target))File.Replace(tmp,target,null);
                else File.Move(tmp,target);
            }finally{if(File.Exists(tmp))File.Delete(tmp);}
            if(openBrowser){
                EncoreStage("Opening the concert hall");
                // Select the themed page for the existing Chrome/Edge launcher only.
                // Both the original HTML and its installed manifest remain untouched.
                field.SetValue(null,target);
                try {launcher.GetMethod("OpenGame",flags).Invoke(null,null);}
                finally {field.SetValue(null,original);}
            }
            return target;
        }
    }
    static int StartGame(string path){
        try {Build(path,true);return 1;}
        catch(Exception e){
            MessageBox.Show("The guitar board could not start. Opening the original Encore instead.\n\n"+e.GetBaseException().Message,
                "Encore Play",MessageBoxButtons.OK,MessageBoxIcon.Information);
            return 0;
        }
    }
    [STAThread] static int Main(string[] args) {
        checking=args.Length==1 && args[0]=="--check-package";
        try {
            if(checking){
                if(EncoreCheck()!=5)throw new Exception("Native controller self-test failed.");
                var path=Build(Path.Combine(home,"Encore.exe"),false);
                string page=File.ReadAllText(path,utf8);
                if(!page.Contains("document.title='ENCORE ['") || !page.Contains("'#24e584','#ff4c60','#ffd74c','#3698ff',...(cfg.five?['#ff8b32']"))
                    throw new Exception("Palette test failed.");
                File.WriteAllText(Path.Combine(home,"checked.txt"),path,utf8);
                return 0;
            }
            var open=new OpenDelegate(StartGame);
            int result=EncoreRun(open);
            GC.KeepAlive(open);
            return result;
        }catch(Exception e){
            if(checking)File.WriteAllText(Path.Combine(home,"check-error.txt"),e.ToString());
            else MessageBox.Show("Extract the full Encore Play ZIP before opening the game.\n\n"+e.GetBaseException().Message,"Encore Play");
            return 1;
        }
    }
}

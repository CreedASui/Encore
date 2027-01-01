// Build tool only. The game contains the finished stage as a single resource.
using System;
using System.IO;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;

internal static partial class Edition {
    static readonly UTF8Encoding utf8 = new UTF8Encoding(false,true);
    const string expectedBase = "b1ba8e5a0deafd73dcc6f9e650c2640d7b7d330724c5a0830fe4fcdcb38cd53f";

    static string Digest(Stream input) {
        using (var hash = SHA256.Create())
            return BitConverter.ToString(hash.ComputeHash(input)).Replace("-","").ToLowerInvariant();
    }
    static void Edit(StringBuilder board, string from, string to, bool required) {
        if (required) {
            string source = board.ToString();
            int pos = source.IndexOf(from,StringComparison.Ordinal);
            if (pos < 0 || source.IndexOf(from,pos+from.Length,StringComparison.Ordinal) >= 0)
                throw new InvalidDataException("Missing or ambiguous integration point " + from);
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
        Edit(b,"Open the downloaded HTML in Chrome or Edge and allow audio playback.",
            "Allow audio playback in Chrome or Edge, then try starting this piece again.",false);
        Integrate(b);
        writer.Write(prefix);
        Extend(writer);
        writer.Write(b.ToString());
    }

    static void Prepare(string source, string html) {
        using (var input = File.OpenRead(source)) {
            if (Digest(input) != expectedBase)
                throw new InvalidDataException("Unexpected base game. Use Encore.html.gz from v2026.12.31.3.");
            input.Position = 0;
            using (var gzip = new GZipStream(input,CompressionMode.Decompress))
            using (var reader = new StreamReader(gzip,utf8,true,65536))
            using (var writer = new StreamWriter(html,false,utf8,65536)) {
                writer.NewLine = "\n";
                Theme(reader.ReadToEnd(),writer);
            }
        }
    }
    static void Pack(string folder) {
        string html = Path.Combine(folder,"Stage.html");
        string resource = Path.Combine(folder,"Stage.html.gz");
        string header = Path.Combine(folder,"StageDigest.h");
        string digest;
        long size;
        using (var input = File.OpenRead(html)) {
            size = input.Length;
            digest = Digest(input);
            input.Position = 0;
            using (var output = File.Create(resource))
            using (var gzip = new GZipStream(output,CompressionLevel.Optimal))
                input.CopyTo(gzip);
        }
        using (var input = File.OpenRead(resource))
        using (var gzip = new GZipStream(input,CompressionMode.Decompress)) {
            if (Digest(gzip) != digest)
                throw new InvalidDataException("Embedded game failed its gzip round-trip check.");
        }
        File.WriteAllText(header,
            "#pragma once\n#define ENCORE_HTML_SHA256 \"" + digest + "\"\n" +
            "#define ENCORE_HTML_BYTES " + size.ToString(System.Globalization.CultureInfo.InvariantCulture) + "\n",utf8);
        Console.WriteLine("PASS: Encore HTML round-trip, {0} bytes, SHA-256 {1}",size,digest);
    }
    static int Main(string[] args) {
        try {
            if (args.Length != 2) throw new ArgumentException("Expected base game path and temporary build directory.");
            Prepare(args[0],Path.Combine(args[1],"Stage.html"));
            Pack(args[1]);
            return 0;
        } catch (Exception e) {
            Console.Error.WriteLine(e);
            return 1;
        }
    }
}

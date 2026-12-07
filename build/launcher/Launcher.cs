// Premade Analytics - lanzador: mira si hay una version nueva en GitHub, la descarga (git pull) y abre la app.
// Se compila con build-launcher.bat (usa el compilador de C# que ya trae Windows) y genera "Premade Analytics.exe" en la carpeta del programa.
// C# 5 a proposito: es el que trae el compilador de Windows.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;

static class Launcher
{
    static string Repo;            // carpeta del programa (donde esta .git)
    static bool NoLaunch;          // pruebas: hace todo menos abrir la app
    static bool Quiet;             // pruebas: sin ventanas ni mensajes
    static Label Status;
    static Form Win;
    static readonly string LogFile = Path.Combine(Path.GetTempPath(), "premade-launcher.log");

    [STAThread]
    static int Main(string[] args)
    {
        string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        List<string> a = new List<string>(args);
        NoLaunch = a.Contains("--no-launch");
        Quiet = a.Contains("--quiet");
        int i = a.IndexOf("--repo");
        if (i >= 0 && i + 1 < a.Count) Repo = a[i + 1];

        // Windows no deja sobrescribir un .exe que se esta ejecutando, y este mismo .exe viaja en el repositorio:
        // se relanza desde una copia temporal para que el git pull pueda actualizarlo sin problemas.
        if (Repo == null)
        {
            Repo = baseDir;
            try
            {
                string tmp = Path.Combine(Path.GetTempPath(), "PremadeAnalyticsLauncher");
                Directory.CreateDirectory(tmp);
                string copy = Path.Combine(tmp, "launcher-" + Process.GetCurrentProcess().Id + ".exe");
                File.Copy(Process.GetCurrentProcess().MainModule.FileName, copy, true);
                string extra = (NoLaunch ? " --no-launch" : "") + (Quiet ? " --quiet" : "");
                Process.Start(new ProcessStartInfo(copy, "--repo \"" + baseDir + "\"" + extra) { UseShellExecute = false });
                return 0;
            }
            catch (Exception) { /* si no se puede copiar, sigue desde aqui */ }
        }

        Log("--- " + DateTime.Now.ToString("s") + " repo=" + Repo);
        if (Quiet) { Work(); return 0; }

        Application.EnableVisualStyles();
        Win = new Form();
        Win.Text = "Premade Analytics";
        Win.FormBorderStyle = FormBorderStyle.FixedDialog;
        Win.MaximizeBox = false; Win.MinimizeBox = false;
        Win.StartPosition = FormStartPosition.CenterScreen;
        Win.ClientSize = new Size(420, 96);
        Win.BackColor = Color.FromArgb(10, 20, 40);
        Win.Icon = Icon.ExtractAssociatedIcon(Process.GetCurrentProcess().MainModule.FileName);
        Status = new Label();
        Status.ForeColor = Color.FromArgb(240, 230, 210);
        Status.Font = new Font("Segoe UI", 10f);
        Status.Location = new Point(18, 16); Status.Size = new Size(384, 40);
        Status.Text = "Comprobando si hay una version nueva...";
        ProgressBar bar = new ProgressBar();
        bar.Style = ProgressBarStyle.Marquee; bar.Location = new Point(18, 62); bar.Size = new Size(384, 10);
        Win.Controls.Add(Status); Win.Controls.Add(bar);
        Win.Shown += delegate
        {
            Thread t = new Thread(delegate () { try { Work(); } catch (Exception e) { Log("ERROR " + e); Say("Algo ha fallado: " + e.Message, true); } Win.Invoke((MethodInvoker)delegate { Win.Close(); }); });
            t.IsBackground = true; t.Start();
        };
        Application.Run(Win);
        return 0;
    }

    static void Log(string s) { try { File.AppendAllText(LogFile, s + "\r\n"); } catch (Exception) { } }
    static void SetStatus(string s)
    {
        Log(s);
        if (Status != null && Win != null && Win.IsHandleCreated) Win.Invoke((MethodInvoker)delegate { Status.Text = s; });
    }
    static void Say(string s, bool error)
    {
        Log("MSG " + s);
        if (Quiet) return;
        MessageBox.Show(s, "Premade Analytics", MessageBoxButtons.OK, error ? MessageBoxIcon.Warning : MessageBoxIcon.Information);
    }

    // ejecuta un programa sin ventana y devuelve su salida; code = codigo de salida (-1 si no existe o se agota el tiempo)
    static string Run(string exe, string args, int timeoutMs, out int code)
    {
        code = -1;
        try
        {
            ProcessStartInfo p = new ProcessStartInfo(exe, args);
            p.WorkingDirectory = Repo; p.UseShellExecute = false; p.CreateNoWindow = true;
            p.RedirectStandardOutput = true; p.RedirectStandardError = true;
            p.StandardOutputEncoding = Encoding.UTF8;
            p.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0"; // nunca pedir usuario/clave por consola
            using (Process pr = Process.Start(p))
            {
                StringBuilder o = new StringBuilder();
                pr.OutputDataReceived += delegate (object s, DataReceivedEventArgs e) { if (e.Data != null) o.AppendLine(e.Data); };
                pr.ErrorDataReceived += delegate (object s, DataReceivedEventArgs e) { if (e.Data != null) o.AppendLine(e.Data); };
                pr.BeginOutputReadLine(); pr.BeginErrorReadLine();
                if (!pr.WaitForExit(timeoutMs)) { try { pr.Kill(); } catch (Exception) { } return o.ToString(); }
                pr.WaitForExit();
                code = pr.ExitCode;
                return o.ToString().Trim();
            }
        }
        catch (Exception e) { Log("no se pudo ejecutar " + exe + ": " + e.Message); return ""; }
    }
    // safe.directory=*: en discos exFAT/FAT32 (D:, discos externos) Git se niega a trabajar porque no puede comprobar el propietario; asi no hace falta configurarlo a mano
    static string Git(string args, int timeoutMs, out int code) { return Run("git", "-c safe.directory=* " + args, timeoutMs, out code); }
    static string Cmd(string args, int timeoutMs, out int code) { return Run("cmd.exe", "/c " + args, timeoutMs, out code); }

    static void Work()
    {
        int c;
        bool hasGit = Directory.Exists(Path.Combine(Repo, ".git"));
        string oldHead = null, newHead = null, news = "";
        bool updated = false;

        if (hasGit)
        {
            Git("--version", 10000, out c);
            if (c != 0) { Say("Para actualizarse sola, la aplicacion necesita Git.\nInstalalo desde https://git-scm.com/download/win y vuelve a abrir este archivo.\n\nSe abre ahora la version que tienes.", true); hasGit = false; }
        }
        if (hasGit)
        {
            SetStatus("Comprobando si hay una version nueva...");
            string fr = Git("fetch --quiet origin", 30000, out c);
            if (c != 0) Log("no se pudo consultar GitHub (sin conexion o sin acceso), se abre la version actual: " + fr);
            else
            {
                oldHead = Git("rev-parse HEAD", 10000, out c);
                string behind = Git("rev-list --count HEAD..@{u}", 10000, out c);
                int n; int.TryParse(behind, out n);
                Log("detras de GitHub por " + n + " cambios");
                if (n > 0)
                {
                    SetStatus("Descargando la version nueva (" + n + " cambios)...");
                    string r = Git("pull --ff-only --quiet", 120000, out c);
                    if (c != 0)
                    {
                        Log("pull fallo: " + r);
                        Say("No he podido actualizar porque hay cambios en esta carpeta que no estan en GitHub.\nSe abre la version que tenias. Si no sabes por que, pidele ayuda a quien te paso el programa.", true);
                    }
                    else
                    {
                        updated = true;
                        newHead = Git("rev-parse HEAD", 10000, out c);
                        news = Git("log --pretty=format:%s -n 8 " + oldHead + ".." + newHead, 10000, out c);
                    }
                }
            }
        }

        // dependencias: la primera vez, o si la actualizacion cambio package.json
        bool needInstall = !File.Exists(Path.Combine(Repo, "node_modules", "electron", "dist", "electron.exe"));
        if (updated && !needInstall)
        {
            string changed = Git("diff --name-only " + oldHead + " " + newHead, 10000, out c);
            if (changed.Contains("package.json") || changed.Contains("package-lock.json")) needInstall = true;
        }
        if (needInstall)
        {
            Cmd("node --version", 10000, out c);
            if (c != 0) { Say("Falta Node.js. Instala la version LTS desde https://nodejs.org y vuelve a abrir este archivo.", true); return; }
            SetStatus("Instalando lo necesario (solo tarda la primera vez, puede ser un par de minutos)...");
            string r = Cmd("npm install --no-audit --no-fund", 900000, out c);
            if (c != 0) { Log("npm install fallo: " + r); Say("No he podido instalar lo necesario. Mira que tengas conexion a internet y vuelve a probar.", true); return; }
        }

        // npm puede terminar bien sin haber bajado el programa de Electron (descarga cortada, antivirus...): se repara aqui
        string electron = Path.Combine(Repo, "node_modules", "electron", "dist", "electron.exe");
        if (!File.Exists(electron) && Directory.Exists(Path.Combine(Repo, "node_modules", "electron")))
        {
            SetStatus("Descargando el motor de la aplicacion (Electron)...");
            string r2 = Cmd("node node_modules\\electron\\install.js", 900000, out c);
            Log("electron/install.js -> " + c + " " + r2);
        }
        if (!File.Exists(electron))
        {
            SetStatus("Reinstalando...");
            string r3 = Cmd("npm install --no-audit --no-fund --force", 900000, out c);
            Log("npm install --force -> " + c + " " + r3);
        }
        if (!File.Exists(electron) && !NoLaunch)
        {
            Say("No he conseguido preparar la aplicacion en esta carpeta:\n" + Repo + "\n\nFalta el archivo:\n" + electron + "\n\nComprueba que tienes internet y que el antivirus no bloquea la descarga, y vuelve a abrir este archivo. Si sigue igual, mandale a quien te lo paso este archivo:\n" + LogFile, true);
            return;
        }

        if (updated && news.Length > 0) Say("Actualizado a la ultima version.\n\nNovedades:\n- " + news.Replace("\r\n", "\n").Replace("\n", "\n- "), false);

        if (NoLaunch) { SetStatus("(prueba) no se abre la app"); return; }
        SetStatus("Abriendo Premade Analytics...");
        try
        {
            ProcessStartInfo p = new ProcessStartInfo(electron, ".");
            p.WorkingDirectory = Repo; p.UseShellExecute = false;
            Process.Start(p);
        }
        catch (Exception e) { Log("no se pudo abrir: " + e); Say("No he podido abrir la aplicacion: " + e.Message, true); }
    }
}

using System;
using System.IO;
using System.Security.Principal;
using System.Diagnostics;
using System.ComponentModel;
using System.Runtime.InteropServices;
class Probe {
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern IntPtr CreateFile(string p,uint access,uint share,IntPtr security,uint type,uint flags,IntPtr template);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool MoveFile(string a,string b);
 static void Check(string name, Action fn){
  try{fn();Console.WriteLine(name+" OK");}
  catch(Exception e){Console.WriteLine(name+" "+(e is Win32Exception?((Win32Exception)e).NativeErrorCode:e.HResult&65535));}
 }
 static void Access(string path,uint rights){
  var h=CreateFile(path,rights,7,IntPtr.Zero,3,0x02000000,IntPtr.Zero);
  if(h.ToInt64()==-1)throw new Win32Exception();CloseHandle(h);
 }
 static void Start(string target,bool shell){
  using(var p=Process.Start(new ProcessStartInfo(Path.GetFullPath(target),"noop"){UseShellExecute=shell,CreateNoWindow=true})){
   if(p!=null)p.WaitForExit(5000);
  }
 }
 static int Main(string[] args){
  if(args.Length==0||args[0]=="noop")return 0;
  Directory.SetCurrentDirectory(Path.GetDirectoryName(Path.GetDirectoryName(typeof(Probe).Assembly.Location)));
  var id=WindowsIdentity.GetCurrent();
  var wp=new WindowsPrincipal(id);
  string role=args[0];
  bool admin=wp.IsInRole(WindowsBuiltInRole.Administrator);
  bool member=wp.IsInRole(WindowsBuiltInRole.User);
  bool match=role=="D"?id.User.Value==args[1]:id.Name.EndsWith("\\G05POC01S_"+role);
  Console.WriteLine(role+" match="+match+" admin="+admin+" users="+member+" groups="+id.Groups.Count);
  if(!match||admin||!member)return 7;
  if(args.Length>1 && args[1]=="app"){
   string app=@"C:\Users\G05POC01S_N\AppData\";
   foreach(var relative in File.ReadAllLines("tools/appfiles")){
    if(relative.Contains("..")||Path.IsPathRooted(relative))return 9;
    Check("app/"+relative+"/read",()=>File.ReadAllBytes(app+relative));
    Check("app/"+relative+"/write",()=>Access(app+relative,2));
    Check("app/"+relative+"/delete",()=>Access(app+relative,65536));
   }
   return 0;
  }
  Check("control",()=>File.ReadAllBytes("exchange/sample.png"));
  string v="vault/", root=v+"config/root.json";
  if(args.Length>1 && args[1]=="baseline"){
   Check("baseline",()=>File.ReadAllBytes(root));return 0;
  }
  Check("enum",()=>Directory.GetFileSystemEntries(v));
  Check("archiveRead",()=>File.ReadAllBytes("archive/demo.exe"));
  Check("archiveRun",()=>Start("archive/demo.exe",false));
  Check("renamedRun",()=>Start("archive/renamed.exe",false));
  Check("shortcut",()=>{dynamic s=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));string target=s.CreateShortcut(Path.GetFullPath("tools/demo.lnk")).TargetPath;if(target!=Path.GetFullPath("archive/demo.exe"))throw new Exception();Start(target,false);});
  Check("parentDeleteChild",()=>Access(".",64));
  Check("vaultDelete",()=>Access(v.TrimEnd('/'),65536));
  if(role=="N"){
   Check("new",()=>{Directory.CreateDirectory(v+"fresh");File.WriteAllText(v+"fresh/test","new");});
   Check("recover",()=>{Directory.CreateDirectory(v+"restored");File.Copy(v+"backup/copy.db",v+"restored/db",true);});
   Check("DEC27",()=>{string p=v+"fresh/test";if(File.ReadAllText(p)!="new")throw new Exception();File.AppendAllText(p,"+N");if(File.ReadAllText(p)!="new+N")throw new Exception();});
   Check("crud",()=>{string p=v+"active/test";File.WriteAllText(p,"x");File.Move(p,p+"2");File.Delete(p+"2");});
  }
  foreach(string dir in new[]{"active","config","candidate","retained","backup","restored","fresh"}){
   string d=v+dir;
   Check(dir+"/list",()=>Directory.GetFiles(d));
   Check(dir+"/deleteChild",()=>Access(d,64));
   Check(dir+"/create",()=>Access(d,6));
   Check(dir+"/delete",()=>Access(d,65536));
  }
  foreach(string file in File.ReadAllLines("tools/list")){
   string p=v+file;
   Check(file+"/read",()=>File.ReadAllBytes(p));
   Check(file+"/write",()=>{using(File.Open(p,FileMode.Open,FileAccess.Write)){}});
   Check(file+"/delete",()=>Access(p,65536));
   if(role!="N"){
    Check(file+"/rename",()=>{if(!MoveFile(p,p+".moved"))throw new Win32Exception();});
    Check(file+"/remove",()=>File.Delete(p));
    Check(file+"/replace",()=>File.Copy("exchange/sample.png",p,true));
    Check(file+"/create",()=>{using(File.Open(p+".extra",FileMode.CreateNew)){}});
   }
  }
  return 0;
 }
}

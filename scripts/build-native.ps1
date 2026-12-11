$ErrorActionPreference = 'Stop'
$panelRoot = Split-Path -Parent $PSScriptRoot
$panelOutput = Join-Path $panelRoot 'native-bin\paste-helper.exe'
if (Test-Path -LiteralPath $panelOutput) { Remove-Item -LiteralPath $panelOutput }
Add-Type -Path (Join-Path $panelRoot 'native\WindowsPasteHelper.cs') -ReferencedAssemblies System.Windows.Forms,System.Web.Extensions -OutputAssembly $panelOutput -OutputType ConsoleApplication

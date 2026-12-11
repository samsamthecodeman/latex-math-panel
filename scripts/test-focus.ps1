$ErrorActionPreference = 'Stop'
$panelRoot = Split-Path -Parent $PSScriptRoot
$focusOutput = Join-Path $panelRoot '..\tmp\latex-focus-check'
New-Item -ItemType Directory -Force -Path $focusOutput | Out-Null
$focusExecutable = Join-Path $focusOutput 'FocusSmoke.exe'
if (Test-Path -LiteralPath $focusExecutable) { Remove-Item -LiteralPath $focusExecutable }
foreach ($focusName in @('target.json','text.txt','result.txt')) {
    $focusFile = Join-Path $focusOutput $focusName
    if (Test-Path -LiteralPath $focusFile) { Remove-Item -LiteralPath $focusFile }
}
Add-Type -Path (Join-Path $panelRoot 'test\windows\FocusSmoke.cs') -ReferencedAssemblies System.Windows.Forms,System.Drawing,System.Web.Extensions -OutputAssembly $focusExecutable -OutputType WindowsApplication
$focusArguments = 'check "' + $focusOutput + '" "' + (Join-Path $panelRoot 'native-bin\paste-helper.exe') + '"'
$focusProcess = Start-Process -FilePath $focusExecutable -ArgumentList $focusArguments -WindowStyle Normal -PassThru -Wait
Get-Content -LiteralPath (Join-Path $focusOutput 'result.txt')
exit $focusProcess.ExitCode

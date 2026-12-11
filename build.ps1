$ErrorActionPreference = 'Stop'
Add-Type -Path (Join-Path $PSScriptRoot 'MathPanel.cs') -ReferencedAssemblies System.Windows.Forms,System.Drawing,System.Core -OutputAssembly (Join-Path $PSScriptRoot 'LaTeX Math Panel.exe') -OutputType WindowsApplication

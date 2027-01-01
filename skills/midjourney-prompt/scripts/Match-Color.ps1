#requires -Version 5.1
<#
.SYNOPSIS
  Offline, reference-based colour matching for static sRGB PNG and JPEG images.
.EXAMPLE
  .\Match-Color.ps1 -Reference .\ref.jpg -Source .\a.png,.\b.jpg -OutDir .\out -Preview -Lut
.EXAMPLE
  .\Match-Color.ps1 -Reference .\ref.png -Source .\a.png -Pairs '0.2,0.3,0.3,0.4=0.5,0.2,0.6,0.3'
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $Reference,
    [Parameter(Mandatory)][string[]] $Source,
    [string] $OutDir,
    [ValidateRange(0,1)][double] $Strength = 0.9,
    [ValidateRange(0,1)][double] $Tone = 0.4,
    [ValidateRange(0,1)][double] $SkinProtection = 0.35,
    [string] $Pairs = '',
    [switch] $Preview,
    [switch] $Lut
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Resolve-ColorInput([string] $Path) {
    $item = Get-Item -LiteralPath $Path -Force
    if ($item -isnot [System.IO.FileInfo]) { throw "Expected an image file: $Path" }
    return $item.FullName
}

# Resolve relative paths in the caller's PowerShell location, not the process folder.
$referenceFile = Resolve-ColorInput $Reference
$images = foreach ($path in $Source) { Resolve-ColorInput $path }
if (-not $images) { throw 'At least one input image is required.' }
if ($OutDir) {
    $folder = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
    $null = [System.IO.Directory]::CreateDirectory($folder)
}
if (-not ('MjColor.Matcher' -as [type])) {
    $code = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'ColorMatch.cs') -Encoding UTF8 -Raw
    Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing -Language CSharp
}
$matcher = [MjColor.Matcher]::new($referenceFile, $Strength, $Tone, $SkinProtection, $Pairs)
try {
    foreach ($path in $images) {
        $target = if ($OutDir) { $folder } else { [System.IO.Path]::GetDirectoryName($path) }
        try {
            $matcher.Process($path, $target, $Preview.IsPresent, $Lut.IsPresent)
        } catch {
            throw ("Colour match failed for '{0}': {1}" -f $path, $_.Exception.GetBaseException().Message)
        }
    }
} finally {
    $matcher.Dispose()
}

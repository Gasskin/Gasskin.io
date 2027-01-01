# Run with Windows PowerShell 5.1. All inputs and outputs live in a fresh temp directory.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$matcher = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\Match-Color.ps1')).ProviderPath

function New-TestChart([string]$Path, [int]$Width, [int]$Height, [switch]$Warm) {
    $bitmap = [Drawing.Bitmap]::new($Width, $Height)
    try {
        # Four brightness levels with opposite cool and warm casts.
        for ($x = 0; $x -lt $Width; $x++) {
            $v = 32 + 48 * [int][math]::Floor(4 * $x / $Width)
            $color = if ($Warm) { [Drawing.Color]::FromArgb(($v+56), ($v+12), $v) }
                     else { [Drawing.Color]::FromArgb($v, ($v+12), ($v+56)) }
            for ($y = 0; $y -lt $Height; $y++) { $bitmap.SetPixel($x, $y, $color) }
        }
        if ($Path.EndsWith('.jpg')) {
            $bitmap.Save($Path, [Drawing.Imaging.ImageFormat]::Jpeg)
        } else {
            if (!$Warm) {
                $bitmap.SetPixel(0, 0, [Drawing.Color]::FromArgb(0, 0, 0, 0))
                $bitmap.SetPixel(1, 0, [Drawing.Color]::FromArgb(85, 30, 60, 180))
            }
            $bitmap.Save($Path, [Drawing.Imaging.ImageFormat]::Png)
        }
    } finally { $bitmap.Dispose() }
}

function Test-ResultImage([string]$Path, [switch]$Identity) {
    $result = [Drawing.Bitmap]::new($Path)
    $original = $target = $null
    try {
        $src = $inputs[$result.Width]
        if (!$src -or ($Identity -and $src -ne $png)) { throw "Unexpected width in $Path" }
        $original = [Drawing.Bitmap]::new($src)
        if ($original.Size -ne $result.Size) { throw "Dimensions changed in $Path" }
        for ($x = 0; $x -lt $result.Width; $x++) {
            for ($y = 0; $y -lt $result.Height; $y++) {
                $a = $original.GetPixel($x, $y)
                $b = $result.GetPixel($x, $y)
                if ($a.A -ne $b.A) { throw "Alpha changed at $x,$y in $Path" }
                if ($Identity -and $a.ToArgb() -ne $b.ToArgb()) { throw "Strength 0 changed $x,$y in $Path" }
            }
        }
        if (!$Identity) {
            $target = [Drawing.Bitmap]::new($reference)
            $before = $after = 0
            foreach ($i in 1, 3, 5, 7) {
                $a = $original.GetPixel($i * $original.Width / 8, $original.Height / 2)
                $b = $result.GetPixel($i * $result.Width / 8, $result.Height / 2)
                $t = $target.GetPixel($i * $target.Width / 8, $target.Height / 2)
                foreach ($channel in 'R', 'G', 'B') {
                    $before += [math]::Abs([int]$a.$channel - $t.$channel)
                    $after += [math]::Abs([int]$b.$channel - $t.$channel)
                }
            }
            if ($after -ge $before) { throw "RGB error did not improve ($before -> $after) in $Path" }
        }
        return $src
    } finally {
        $result.Dispose()
        if ($original) { $original.Dispose() }
        if ($target) { $target.Dispose() }
    }
}

function Test-NewArtifact([string]$Path) {
    if (![IO.Path]::IsPathRooted($Path) -or ![IO.File]::Exists($Path) -or
        ![IO.Path]::GetFullPath($Path).StartsWith("$outDir\", [StringComparison]::OrdinalIgnoreCase)) {
        throw "Expected an absolute file path inside $outDir, got '$Path'"
    }
    if ($hashes.ContainsKey($Path)) { throw "Reused output path $Path" }
    $hashes[$Path] = (Get-FileHash -LiteralPath $Path).Hash
}

function Test-MatchCube([string]$Path, [switch]$Identity) {
    $number = '[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'
    $lines = [IO.File]::ReadAllLines($Path)
    $rows = @($lines -match "^\s*$number\s+$number\s+$number\s*$")
    if (!($lines -match '^\s*LUT_3D_SIZE\s+33\s*$') -or $rows.Count -ne (33 * 33 * 33)) {
        throw "Invalid 33x33x33 LUT in $Path"
    }
    if ($Identity) {
        foreach ($i in 0, 1, 2) {
            $rgb = [double[]]($rows[[math]::Pow(33, $i)].Trim() -split '\s+')
            if ($rgb[$i] -ne (1/32) -or ($rgb[0]+$rgb[1]+$rgb[2]) -ne (1/32)) {
                throw "Expected a red-fastest identity LUT in $Path"
            }
        }
    }
}

function Test-PatchPair {
    # With identical inputs only the pair should pull the second bar toward the third.
    $pair = & $matcher -Reference $png -Source $png -OutDir $outDir -Pairs '0.25,0,0.5,1=0.5,0,0.75,1'
    Test-NewArtifact $pair.Output
    $image = [Drawing.Bitmap]::new($pair.Output)
    try { $c = $image.GetPixel(24, 24) } finally { $image.Dispose() }
    $errorRgb = [math]::Abs(128-$c.R) + [math]::Abs(140-$c.G) + [math]::Abs(184-$c.B)
    if ($errorRgb -ge 3*48) { throw 'Pair did not move the second bar toward the third' }
    $expected = '1: #505C88 -> #{0:X6} (ref #808CB8)' -f ($c.ToArgb() -band 0xffffff)
    if ($pair.Patches.Count -ne 1 -or $pair.Patches[0] -ne $expected) { throw "Expected patch report $expected" }
    foreach ($bad in '0,0,0,1=0,0,1,1', '0,0,1,1=0,0,1.1,1') {
        try { $null = & $matcher -Reference $png -Source $png -OutDir $outDir -Pairs $bad }
        catch {
            if ($_.Exception.GetBaseException() -isnot [ArgumentException]) { throw }
            continue
        }
        throw "Invalid box accepted in $bad"
    }
}

function Test-ThinLine {
    $path = Join-Path $temp 'thin.png'
    $line = [Drawing.Bitmap]::new(1024, 1024)
    try {
        for ($y = 0; $y -lt 1024; $y++) {
            $line.SetPixel(0, $y, [Drawing.Color]::FromArgb((1 + $y % 15), 32, 64, 192))
        }
        $line.Save($path, [Drawing.Imaging.ImageFormat]::Png)
    } finally { $line.Dispose() }
    $pair = & $matcher -Reference $path -Source $path -OutDir $outDir -Pairs '0,0,1,1=0,0,1,1'
    Test-NewArtifact $pair.Output
    $image = [Drawing.Bitmap]::new($pair.Output)
    try {
        if ($pair.Patches.Count -ne 1 -or $image.GetPixel(0,0).A -ne 1 -or $image.GetPixel(0,14).A -ne 15) {
            throw 'Failed to sample or preserve the thin translucent line'
        }
    } finally { $image.Dispose() }
}

function Test-GrayRamp {
    $gray = Join-Path $temp 'gray.png'
    $ramp = Join-Path $temp 'ramp.png'
    $chart = [Drawing.Bitmap]::new(256, 100)
    try {
        $g = [Drawing.Graphics]::FromImage($chart)
        try { $g.Clear([Drawing.Color]::Gray) } finally { $g.Dispose() }
        $chart.Save($gray, [Drawing.Imaging.ImageFormat]::Png)
        $g = [Drawing.Graphics]::FromImage($chart)
        try {
            $g.Clear([Drawing.Color]::Black)
            $g.FillRectangle([Drawing.Brushes]::White, 0, 54, 256, 45)
        } finally { $g.Dispose() }
        foreach ($x in 0..255) { $chart.SetPixel($x, 99, [Drawing.Color]::FromArgb($x, $x, $x)) }
        $chart.Save($ramp, [Drawing.Imaging.ImageFormat]::Png)
    } finally { $chart.Dispose() }
    $match = & $matcher -Reference $gray -Source $ramp -OutDir $outDir -Tone 1 -Strength 1
    Test-NewArtifact $match.Output
    $image = [Drawing.Bitmap]::new($match.Output)
    try {
        $peak = 0
        foreach ($x in 0..255) {
            $value = [int]$image.GetPixel($x, 99).G
            if ($value -lt ($peak - 1)) { throw "Gray ramp reversed at level $x ($peak -> $value)" }
            $peak = [math]::Max($peak, $value)
        }
    } finally { $image.Dispose() }
}

$temp = [IO.Path]::GetFullPath((Join-Path ([IO.Path]::GetTempPath()) ('ColorMatch-' + [guid]::NewGuid().ToString('N'))))
$work = New-Item -ItemType Directory -Path $temp
try {
    $reference = Join-Path $temp '参考 暖色.png'
    $png = Join-Path $temp '源图 透明.png'
    $jpg = Join-Path $temp '源图 横版.jpg'
    $outDir = Join-Path $temp '匹配 结果'
    $inputs = @{64 = $png; 96 = $jpg}
    New-TestChart $reference 128 64 -Warm
    New-TestChart $png 64 48
    New-TestChart $jpg 96 32
    $hashes = @{}
    foreach ($path in $reference, $png, $jpg) { $hashes[$path] = (Get-FileHash -LiteralPath $path).Hash }

    $zero = @(& $matcher -Reference $reference -Source @($png) -OutDir $outDir -Strength 0 -Lut)
    if ($zero.Count -ne 1) { throw 'Expected one result for one PNG' }
    Test-NewArtifact $zero[0].Output
    $null = Test-ResultImage $zero[0].Output -Identity
    Test-NewArtifact $zero[0].Lut
    Test-MatchCube $zero[0].Lut -Identity

    foreach ($run in 1, 2) {
        $batch = @(& $matcher -Reference $reference -Source @($png, $jpg) -OutDir $outDir -Preview -Lut)
        if ($batch.Count -ne 2) { throw "Expected two batch results on run $run" }
        $seen = @{}
        foreach ($item in $batch) {
            foreach ($file in $item.Output, $item.Preview, $item.Lut) { Test-NewArtifact $file }
            $src = Test-ResultImage $item.Output
            if ($seen.ContainsKey($src)) { throw "Duplicate batch result for $src" }
            $seen[$src] = $true
            $preview = [Drawing.Bitmap]::new($item.Preview)
            $preview.Dispose()
            Test-MatchCube $item.Lut
        }
    }
    Test-PatchPair
    Test-ThinLine
    Test-GrayRamp
    foreach ($path in $hashes.Keys) {
        if ((Get-FileHash -LiteralPath $path).Hash -ne $hashes[$path]) { throw "Overwrote $path" }
    }
    'PASS: PNG identity and alpha, JPEG, batch color matching, previews, 33^3 LUTs, repeat runs, pairs, thin lines and gray ramp.'
} finally {
    $resolved = (Resolve-Path -LiteralPath $work.FullName).ProviderPath
    if ($resolved -ne $temp -or $work.Name -notmatch '^ColorMatch-[a-f0-9]{32}$') { throw "Unexpected cleanup path $resolved" }
    Remove-Item -LiteralPath $resolved -Recurse -Force
}

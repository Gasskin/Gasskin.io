# Read the public ModifiersCalc data for one PoE2DB page. No local cache.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[A-Za-z][A-Za-z0-9_-]*$')][string]$Page,
    [string]$Search = '',
    [string]$Pool = 'normal',
    [ValidateSet('cn','tw','us')][string]$Locale = 'cn'
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function ConvertFrom-ModMarkup([string]$Html) {
    $plain = $Html -replace '<br\s*/?>', ' / ' -replace '<[^>]*>', ''
    ([Net.WebUtility]::HtmlDecode($plain) -replace '\s+', ' ').Trim()
}

$url = "https://poe2db.tw/$Locale/$Page"
$pageText = (Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 20 -MaximumRedirection 0).Content
$data = [regex]::Match($pageText, 'new\s+ModsView\s*\(\s*(\{[^\r\n]*\})\s*\)').Groups[1].Value
if (!$data) { throw "No ModsView JSON at $url. Verify the page and open ModifiersCalc in a browser." }
# Distinct JSON keys type and Type must survive parsing.
if ($PSVersionTable.PSVersion.Major -ge 6) {
    $db = ConvertFrom-Json -InputObject $data -AsHashtable
} else {
    Add-Type -AssemblyName System.Web.Extensions
    $reader = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $reader.MaxJsonLength = $data.Length
    $db = $reader.DeserializeObject($data)
}

$pools = @($db.Keys | Where-Object {
    $db[$_] -is [array] -and $db[$_].Length -and $null -ne $db[$_][0]['str']
})
if (!$pools.Count) { throw "No recognised pools at $url. Check the current site schema." }
if ($Pool -ne '*' -and $Pool -notin $pools) {
    throw "No pool '$Pool' at $url. Available: $($pools -join ', ')"
}
$rows = foreach ($source in $pools) {
    if ($Pool -ne '*' -and $Pool -ne $source) { continue }
    foreach ($mod in $db[$source]) {
        $name = ConvertFrom-ModMarkup $mod['Name']
        $effect = ConvertFrom-ModMarkup $mod['str']
        $families = $mod['ModFamilyList'] -join ','
        $tags = $mod['fossil_no'] -join ','
        $spawnTags = $mod['spawn_no'] -join ','
        if ($Search -and "$name $effect $families $tags $spawnTags".IndexOf($Search, [StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
        $typeId = [string]$mod['ModGenerationTypeID']
        [pscustomobject]@{
            Pool = $source
            Side = $db['gen'][$typeId]
            Level = $(if ($mod['Level'] -match '^\d+$') { [int]$mod['Level'] })
            Name = $name
            Effect = $effect
            Families = $families
            Tags = $tags
            SpawnTags = $spawnTags
            Weight = $(if ($mod['DropChance'] -match '^\d+$') { [int]$mod['DropChance'] })
        }
    }
}
[pscustomobject]@{
    Url = "$url#ModifiersCalc"
    CheckedUTC = [DateTime]::UtcNow.ToString('o')
    Pools = $pools
    Rows = @($rows)
}

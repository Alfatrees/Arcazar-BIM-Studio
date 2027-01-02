# P1 of B1.22 on a machine of its own, where the repository is not: the made folder is put at a
# path with spaces and Hindi letters, and no developer's tool stands on the search path.
#   prove.ps1 <folder with the program> <folder with the trial's files> <evidence folder>
param([string]$Program, [string]$Kit, [string]$Evidence)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force $Evidence | Out-Null
$Evidence = (Resolve-Path $Evidence).Path
$name = -join [char[]](0x092A, 0x0930, 0x0940, 0x0915, 0x094D, 0x0937, 0x093E)  # परीक्षा
$there = "C:\Arcazar proof $name"
New-Item -ItemType Directory -Force $there | Out-Null
Move-Item -LiteralPath $Program "$there\Arcazar"
Copy-Item -Recurse -LiteralPath $Kit "$there\kit"
$env:PATH = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
foreach ($tool in "python", "node", "cargo", "psql", "uv") {
  if (Get-Command $tool -ErrorAction SilentlyContinue) { throw "$tool is still on the search path" }
}
$data = "$there\my projects $name"
& "$there\Arcazar\python\python.exe" -I -X utf8 "$there\kit\p1.py" "$there\Arcazar" $data "$Evidence\p1.json"
$code = $LASTEXITCODE
if (Test-Path -LiteralPath "$data\server.log") { Copy-Item -LiteralPath "$data\server.log" "$Evidence\database.log" }
exit $code

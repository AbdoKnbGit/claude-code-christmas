# Christmas for Claude Code: installs the mod and turns on fullscreen (for the snow).
# Windows PowerShell:
#   irm https://raw.githubusercontent.com/AbdoKnbGit/claude-code-christmas/main/install.ps1 | iex

if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
  Write-Host "Claude Code isn't installed yet: https://claude.com/claude-code"
  return
}

Write-Host "Installing Christmas for Claude Code..."
claude plugin marketplace add AbdoKnbGit/claude-code-christmas *> $null
claude plugin marketplace update christmas-snow-theme *> $null
claude plugin install christmas-snow-theme@christmas-snow-theme *> $null
# Already installed? Bring it to the latest version.
claude plugin update christmas-snow-theme@christmas-snow-theme *> $null

# Fullscreen, so snow can fall across the whole window. A choice you already made stays.
$dir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$file = Join-Path $dir 'settings.json'
$utf8 = New-Object System.Text.UTF8Encoding $false
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$text = if (Test-Path $file) { [IO.File]::ReadAllText($file) } else { '' }
if ($text -match '^\s*(\{\s*\})?\s*$') {
  [IO.File]::WriteAllText($file, "{`n  `"tui`": `"fullscreen`"`n}`n", $utf8)
} elseif ($text -notmatch '"tui"') {
  Copy-Item $file "$file.before-christmas" -Force
  $brace = [regex]'\{'
  [IO.File]::WriteAllText($file, $brace.Replace($text, "{`n  `"tui`": `"fullscreen`",", 1), $utf8)
}

if ((claude plugin list 2>$null | Out-String) -match 'christmas-snow-theme') {
  Write-Host "Done! Open Claude Code and try: /christmas demo christmas"
} else {
  Write-Host "Something went wrong. Try: claude plugin install christmas-snow-theme@christmas-snow-theme"
}

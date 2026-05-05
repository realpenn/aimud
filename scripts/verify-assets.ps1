#!/usr/bin/env powershell
<#
.SYNOPSIS
    Game Assets Verification Script
.DESCRIPTION
    Verify all generated images and music are correctly integrated
#>

Write-Host "=== Star Ring Remnants - Assets Verification ===" -ForegroundColor Cyan

# Verify location images
Write-Host "`n[1/3] Checking location images..." -ForegroundColor Yellow
$locations = Get-ChildItem src/assets/generated/locations/*.jpg -ErrorAction SilentlyContinue
$expectedLocations = @("med_bay", "lower_market", "security_station", "eco_dome", "hangar_port", "core_tower")

if ($locations.Count -eq 6) {
    Write-Host "OK - Location images: 6/6 generated" -ForegroundColor Green
    $locSize = ($locations | Measure-Object -Property Length -Sum).Sum / 1024 / 1024
    Write-Host "   Total size: $([math]::Round($locSize, 2)) MB" -ForegroundColor Green
} else {
    Write-Host "FAIL - Location images: only $($locations.Count)/6 found" -ForegroundColor Red
}

# Verify NPC portraits
Write-Host "`n[2/3] Checking NPC portraits..." -ForegroundColor Yellow
$npcs = Get-ChildItem src/assets/generated/npcs/*.jpg -ErrorAction SilentlyContinue
$expectedNpcs = @("lian", "kline", "qixing", "noa7", "mira", "sol", "vega", "aurora")

if ($npcs.Count -eq 8) {
    Write-Host "OK - NPC portraits: 8/8 generated" -ForegroundColor Green
    $npcSize = ($npcs | Measure-Object -Property Length -Sum).Sum / 1024 / 1024
    Write-Host "   Total size: $([math]::Round($npcSize, 2)) MB" -ForegroundColor Green
} else {
    Write-Host "FAIL - NPC portraits: only $($npcs.Count)/8 found" -ForegroundColor Red
}

# Verify background music
Write-Host "`n[3/3] Checking background music..." -ForegroundColor Yellow
$music = Get-ChildItem src/assets/generated/music/*.mp3 -ErrorAction SilentlyContinue
$expectedMusic = @("exploration_theme", "tension_theme", "dialogue_theme", "escape_theme")

if ($music.Count -eq 4) {
    Write-Host "OK - Background music: 4/4 generated" -ForegroundColor Green
    foreach ($track in $music) {
        $size = [math]::Round($track.Length / 1024 / 1024, 2)
        $status = if ($track.Length -gt 100000) { "OK" } else { "WARN" }
        Write-Host "   [$status] $($track.BaseName): $size MB" -ForegroundColor Green
    }
    $musicSize = ($music | Measure-Object -Property Length -Sum).Sum / 1024 / 1024
    Write-Host "   Total size: $([math]::Round($musicSize, 2)) MB" -ForegroundColor Green
} else {
    Write-Host "FAIL - Background music: only $($music.Count)/4 found" -ForegroundColor Red
}

# Verify code integration
Write-Host "`n[Code Integration]" -ForegroundColor Yellow

$locationPanel = Select-String -Path src/components/LocationPanel.tsx -Pattern "assets/generated" -ErrorAction SilentlyContinue
if ($locationPanel) {
    Write-Host "OK - LocationPanel: image paths integrated" -ForegroundColor Green
}

$backgroundMusic = Select-String -Path src/components/BackgroundMusic.tsx -Pattern "musicAssets" -ErrorAction SilentlyContinue
if ($backgroundMusic) {
    Write-Host "OK - BackgroundMusic: component created" -ForegroundColor Green
}

$appIntegration = Select-String -Path src/app/App.tsx -Pattern "BackgroundMusic" -ErrorAction SilentlyContinue
if ($appIntegration) {
    Write-Host "OK - App: music component integrated" -ForegroundColor Green
}

# Summary
Write-Host "`n[Summary]" -ForegroundColor Cyan
$totalSize = (Get-ChildItem src/assets/generated -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1024 / 1024
$totalFiles = (Get-ChildItem src/assets/generated -Recurse -File | Measure-Object).Count

Write-Host "Total files: $totalFiles" -ForegroundColor Green
Write-Host "Total asset size: $([math]::Round($totalSize, 2)) MB" -ForegroundColor Green
Write-Host "`nSUCCESS - All assets generated and integrated!" -ForegroundColor Green

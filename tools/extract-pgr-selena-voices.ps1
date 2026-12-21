<#
.SYNOPSIS
  战双帕弥什 (PGR) 赛琳娜本机语音【只读】筛选与解码辅助脚本（仅限个人桌面宠物自用）

.DESCRIPTION
  1. 严格只读扫描本机已安装的《战双帕弥什》PC 客户端目录，绝不修改、移动或删除游戏内任何文件。
  2. 通过只读检查 CRIWARE .acb 头部 CueSheet 元数据，筛出包含赛琳娜（Sailinna / Selena）关键词的 .acb/.awb 音频包并复制到安全输出目录。
  3. 若本机已安装 vgmstream-cli（放置在 tools\vgmstream\ 或系统 PATH 中），将自动批量解码输出为独立 .wav 文件，
     可直接拖入「赛琳娜·回响」→「官方语音图鉴」→「一键批量导入原声音频包」。
#>

param(
  [string]$GameDir = "",
  [string]$OutputDir = ""
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  赛琳娜·回响 | 战双帕弥什本机语音只读提取助手 (Windows)  " -ForegroundColor Cyan
Write-Host "  [严格只读 · 绝不修改游戏文件 · 仅限个人桌宠自用]          " -ForegroundColor DarkGray
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

if ([string]::IsNullOrWhiteSpace($GameDir)) {
  Add-Type -AssemblyName System.Windows.Forms
  $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
  $dialog.Description = "请选择本机《战双帕弥什》PC 客户端安装目录（包含 PGR_Data 或 StreamingAssets 的目录）"
  $dialog.ShowNewFolderButton = $false
  $result = $dialog.ShowDialog()
  if ($result -ne [System.Windows.Forms.DialogResult]::OK) {
    Write-Host "已取消选择目录。" -ForegroundColor Yellow
    exit 0
  }
  $GameDir = $dialog.SelectedPath
}

if (-not (Test-Path -LiteralPath $GameDir)) {
  Write-Host "错误：找不到目录 $GameDir" -ForegroundColor Red
  exit 1
}

if ([string]::IsNullOrWhiteSpace($OutputDir)) {
  $OutputDir = Join-Path (Join-Path $PSScriptRoot "..") "extracted-selena-voices"
}
$RawDir = Join-Path $OutputDir "raw-acb-awb"
$WavDir = Join-Path $OutputDir "wav"
New-Item -ItemType Directory -Force -Path $RawDir | Out-Null
New-Item -ItemType Directory -Force -Path $WavDir | Out-Null

Write-Host "[1/3] 正在只读扫描 .acb 音频索引文件（可能需要几秒）..." -ForegroundColor Green
$acbFiles = Get-ChildItem -LiteralPath $GameDir -Recurse -Filter "*.acb" -File -ErrorAction SilentlyContinue
Write-Host "      共发现 $($acbFiles.Count) 个 .acb 文件，正在匹配赛琳娜语音特征..." -ForegroundColor Gray

# 常见战双 CRIWARE CueSheet 赛琳娜命名关键词（中英文/拼音/角色代码）
$keywords = @(
  "sailinna",
  "selena",
  "tempest",
  "capriccio",
  "pianissimo",
  "cv_r3sailinna",
  "cv_r4sailinna",
  "cv_r5sailinna",
  "r3sailinna",
  "r4sailinna",
  "r5sailinna"
)

$matchedAcbs = @()
$headerBuf = New-Object byte[] 65536

foreach ($file in $acbFiles) {
  $hit = $false
  $nameLower = $file.Name.ToLowerInvariant()
  foreach ($kw in $keywords) {
    if ($nameLower.Contains($kw)) { $hit = $true; break }
  }

  if (-not $hit) {
    try {
      $fs = [System.IO.File]::Open($file.FullName, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
      try {
        $bytesRead = $fs.Read($headerBuf, 0, $headerBuf.Length)
        if ($bytesRead -gt 0) {
          $ascii = [System.Text.Encoding]::ASCII.GetString($headerBuf, 0, $bytesRead).ToLowerInvariant()
          foreach ($kw in $keywords) {
            if ($ascii.Contains($kw)) { $hit = $true; break }
          }
        }
      } finally {
        $fs.Dispose()
      }
    } catch {
      # 忽略被占用或不可读文件
    }
  }

  if ($hit) {
    $matchedAcbs += $file
  }
}

Write-Host "[2/3] 共匹配到 $($matchedAcbs.Count) 个赛琳娜相关 .acb 音频包！" -ForegroundColor Cyan

if ($matchedAcbs.Count -eq 0) {
  Write-Host ""
  Write-Host "未在所选目录中直接扫描到明文含赛琳娜标记的 .acb 文件。" -ForegroundColor Yellow
  Write-Host "可能原因：" -ForegroundColor Yellow
  Write-Host "  1. 请确认所选目录包含 PGR_Data\StreamingAssets\resource\matrix 或 Audio 文件夹；" -ForegroundColor Gray
  Write-Host "  2. 若客户端语音使用纯哈希命名且清单表在 .uab 内，可用开源 AssetStudio 只读导出后再用 vgmstream 转换。" -ForegroundColor Gray
  exit 0
}

foreach ($acb in $matchedAcbs) {
  $destAcb = Join-Path $RawDir $acb.Name
  Copy-Item -LiteralPath $acb.FullName -Destination $destAcb -Force

  # 同步只读复制同目录同名 .awb 流文件（若存在）
  $awbSource = [System.IO.Path]::ChangeExtension($acb.FullName, ".awb")
  if (Test-Path -LiteralPath $awbSource) {
    $destAwb = Join-Path $RawDir ([System.IO.Path]::GetFileName($awbSource))
    Copy-Item -LiteralPath $awbSource -Destination $destAwb -Force
  }
  Write-Host "  + 已只读复制：$($acb.Name)" -ForegroundColor DarkCyan
}

# 查找本机 vgmstream-cli
$vgmCandidates = @(
  (Join-Path $PSScriptRoot "vgmstream\vgmstream-cli.exe"),
  (Join-Path $PSScriptRoot "vgmstream-cli.exe")
)
$vgmExe = $null
foreach ($c in $vgmCandidates) {
  if (Test-Path -LiteralPath $c) { $vgmExe = $c; break }
}
if (-not $vgmExe) {
  $cmd = Get-Command "vgmstream-cli.exe" -ErrorAction SilentlyContinue
  if ($cmd) { $vgmExe = $cmd.Source }
}

if ($vgmExe) {
  Write-Host ""
  Write-Host "[3/3] 检测到 vgmstream-cli，正在批量解码为 .wav..." -ForegroundColor Green
  $copiedAcbs = Get-ChildItem -LiteralPath $RawDir -Filter "*.acb" -File
  foreach ($acb in $copiedAcbs) {
    $subOut = Join-Path $WavDir $acb.BaseName
    New-Item -ItemType Directory -Force -Path $subOut | Out-Null
    $outPattern = Join-Path $subOut "?s_?n.wav"
    & $vgmExe -S 0 -o $outPattern $acb.FullName 2>&1 | Out-Null
    Write-Host "  √ 解码完成：$($acb.Name) -> $subOut" -ForegroundColor Green
  }
  Write-Host ""
  Write-Host "全部完成！请在「赛琳娜·回响」→「官方语音图鉴」中点击「一键批量导入原声音频包」，选择：" -ForegroundColor Cyan
  Write-Host "  $WavDir" -ForegroundColor White
  Start-Process explorer.exe $WavDir
} else {
  Write-Host ""
  Write-Host "[3/3] 已将赛琳娜 .acb/.awb 安全复制到：" -ForegroundColor Yellow
  Write-Host "  $RawDir" -ForegroundColor White
  Write-Host ""
  Write-Host "下一步（二选一即可转为 .wav/.mp3）：" -ForegroundColor Cyan
  Write-Host "  方法 A（最省事）：下载开源 vgmstream-win64.zip：" -ForegroundColor White
  Write-Host "    https://github.com/vgmstream/vgmstream/releases" -ForegroundColor DarkCyan
  Write-Host "    解压后放到 tools\vgmstream\ 文件夹，再次双击本脚本即可自动全量转 .wav！" -ForegroundColor Gray
  Write-Host "  方法 B：安装 foobar2000 + foo_input_vgmstream 插件，把上面目录里的 .acb 拖进去试听并右键导出。" -ForegroundColor White
  Start-Process explorer.exe $RawDir
}

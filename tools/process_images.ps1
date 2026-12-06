# Resizes the exported photos for the site and makes covers for reels.
# usage: pwsh -File process_images.ps1 <manifest.json> <site_root> <processed_out.json>
# Writes photos/archive/<code>-<n>.jpg (long side <= 1920) and <code>-<n>-s.jpg (<= 640).
# Re-encoding drops all metadata (GPS, device ids).
param([string]$Manifest, [string]$Site, [string]$OutJson)

Add-Type -AssemblyName System.Drawing
$dir = Join-Path $Site 'photos\archive'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$thumbScript = Join-Path $PSScriptRoot 'video_thumb.ps1'

function Save-Resized([System.Drawing.Image]$img, [int]$maxSide, [string]$path, [long]$quality) {
    $scale = [Math]::Min(1.0, $maxSide / [Math]::Max($img.Width, $img.Height))
    $w = [int][Math]::Round($img.Width * $scale); $h = [int][Math]::Round($img.Height * $scale)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'; $g.PixelOffsetMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
    $attr = New-Object System.Drawing.Imaging.ImageAttributes; $attr.SetWrapMode('TileFlipXY')
    $g.DrawImage($img, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), 0, 0, $img.Width, $img.Height, 'Pixel', $attr)
    $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $quality
    $bmp.Save($path, $codec, $ep)
    $g.Dispose(); $bmp.Dispose(); $attr.Dispose()
    return @($w, $h)
}

$M = Get-Content $Manifest -Raw -Encoding UTF8 | ConvertFrom-Json
$out = @()
foreach ($p in $M) {
    $frames = @(); $n = 0
    $isReel = $p.kind -eq 'reel'
    foreach ($f in $p.frames) {
        if ($f.video -and -not $isReel) { continue }   # videos inside photo posts are skipped
        $n++
        $base = "$($p.code)-$n"
        $src = $f.src
        if ($f.video) {
            $tmp = Join-Path $env:TEMP "$base-cover.jpg"
            powershell.exe -NoProfile -ExecutionPolicy Bypass -File $thumbScript $src $tmp 1080 | Out-Null
            $src = $tmp
        }
        $img = [System.Drawing.Image]::FromFile($src)
        $L = Save-Resized $img 1920 (Join-Path $dir "$base.jpg") 82
        $S = Save-Resized $img 640 (Join-Path $dir "$base-s.jpg") 78
        $img.Dispose()
        $frames += [pscustomobject]@{ file = "photos/archive/$base.jpg"; small = "photos/archive/$base-s.jpg"; w = $L[0]; h = $L[1]; sw = $S[0]; sh = $S[1]; camera = $f.camera; video = [bool]$f.video }
        if ($isReel) { break }
    }
    $out += [pscustomobject]@{ code = $p.code; kind = $p.kind; timestamp = $p.timestamp; caption = $p.caption; frames = $frames }
    Write-Host "$($p.code): $($frames.Count)"
}
$out | ConvertTo-Json -Depth 6 | Set-Content -Path $OutJson -Encoding UTF8

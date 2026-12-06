# Saves a still of a video using Windows' own video thumbnailer.
# Run with Windows PowerShell 5.1:  powershell -File video_thumb.ps1 <video.mp4> <out.jpg> [size]
param([string]$Video, [string]$Out, [int]$Size = 1080)

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.FileProperties.ThumbnailMode, Windows.Storage, ContentType = WindowsRuntime]

$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, [Type]$t) {
    $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op))
    $task.Wait(-1) | Out-Null
    $task.Result
}

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $Video).Path)) ([Windows.Storage.StorageFile])
$opts = [Windows.Storage.FileProperties.ThumbnailOptions]::ResizeThumbnail
$thumb = Await ($file.GetThumbnailAsync([Windows.Storage.FileProperties.ThumbnailMode]::SingleItem, [uint32]$Size, $opts)) ([Windows.Storage.FileProperties.StorageItemThumbnail])
$stream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($thumb)
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromStream($stream)
$img.Save($Out, [System.Drawing.Imaging.ImageFormat]::Jpeg)
"$($img.Width)x$($img.Height)"
$img.Dispose(); $stream.Dispose()

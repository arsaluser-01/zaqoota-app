param(
  [Parameter(Mandatory=$true)][string]$Gltfpack,
  [Parameter(Mandatory=$true)][string]$ArtifactDirectory
)
$ErrorActionPreference = 'Stop'
$assetRoot = [IO.Path]::GetFullPath($ArtifactDirectory)
$manifestPath = Join-Path $assetRoot 'original-manifest.json'
$models = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
Add-Type -AssemblyName System.Drawing
foreach ($model in $models) {
  # The burger already has a separately validated candidate and is not regenerated here.
  if ($model.id -eq '27fbf6ef-c594-43d0-85bb-603fa61714c6') { continue }
  if ($model.id -notmatch '^[a-f0-9-]{36}$' -or $model.animations -ne 0 -or $model.extensions.Count -ne 0) {
    throw 'Only the inspected static, extension-free pilot inputs are supported.'
  }
  $sourceFile = Join-Path $assetRoot "$($model.id)-original.glb"
  $outputFile = Join-Path $assetRoot "$($model.id)-candidate.glb"
  if (Test-Path -LiteralPath $outputFile) { throw "Candidate already exists: $outputFile" }
  $actualHash = (Get-FileHash -LiteralPath $sourceFile -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($actualHash -ne $model.sha256) { throw 'Original hash mismatch.' }
  $workDir = Join-Path $assetRoot "$($model.id)-work"
  New-Item -ItemType Directory -Path $workDir -Force | Out-Null
  $gltfFile = Join-Path $workDir 'candidate.gltf'
  $bufferFile = Join-Path $workDir 'candidate.bin'
  & node $Gltfpack -i $sourceFile -o $gltfFile -noq -si 0.2 -se 0.001 -kn -km -ke
  if ($LASTEXITCODE -ne 0) { throw 'Geometry optimization failed.' }
  $json = Get-Content -LiteralPath $gltfFile -Raw | ConvertFrom-Json
  $binary = [IO.File]::ReadAllBytes($bufferFile)
  $rebuilt = [IO.MemoryStream]::new()
  try {
    $imageViewIds = @($json.images | ForEach-Object { $_.bufferView })
    for ($idx=0; $idx -lt $json.bufferViews.Count; $idx++) {
      $view=$json.bufferViews[$idx]
      $slice=[byte[]]::new($view.byteLength)
      [Array]::Copy($binary,[int]$view.byteOffset,$slice,0,[int]$view.byteLength)
      if ($imageViewIds -contains $idx) {
        $sourceStream=[IO.MemoryStream]::new($slice,$false)
        $image=[Drawing.Image]::FromStream($sourceStream)
        try {
          $ratio=[Math]::Min([double]1.0,[double](1024.0/[Math]::Max($image.Width,$image.Height)))
          if ($ratio -lt 1) {
            $bitmap=[Drawing.Bitmap]::new([int]($image.Width*$ratio),[int]($image.Height*$ratio))
            $graphics=[Drawing.Graphics]::FromImage($bitmap)
            $outStream=[IO.MemoryStream]::new()
            try {
              $graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
              $graphics.DrawImage($image,0,0,$bitmap.Width,$bitmap.Height)
              $imageInfo=$json.images | Where-Object { $_.bufferView -eq $idx } | Select-Object -First 1
              $format=if ($imageInfo.mimeType -eq 'image/jpeg') { [Drawing.Imaging.ImageFormat]::Jpeg } else { [Drawing.Imaging.ImageFormat]::Png }
              $bitmap.Save($outStream,$format)
              $slice=$outStream.ToArray()
            } finally { $graphics.Dispose(); $bitmap.Dispose(); $outStream.Dispose() }
          }
        } finally { $image.Dispose(); $sourceStream.Dispose() }
      }
      while ($rebuilt.Position % 4 -ne 0) { $rebuilt.WriteByte(0) }
      $view.byteOffset=[int]$rebuilt.Position; $view.byteLength=$slice.Length
      $rebuilt.Write($slice,0,$slice.Length)
    }
    [IO.File]::WriteAllBytes($bufferFile,$rebuilt.ToArray())
    $json.buffers[0].byteLength=[int]$rebuilt.Length
    $json | ConvertTo-Json -Depth 100 -Compress | Set-Content -LiteralPath $gltfFile -Encoding utf8NoBOM
  } finally { $rebuilt.Dispose() }
  & node $Gltfpack -i $gltfFile -o $outputFile -noq -kn -km -ke
  if ($LASTEXITCODE -ne 0) { throw 'Repacking failed.' }
  $size=(Get-Item -LiteralPath $outputFile).Length
  if ($size -ge $model.bytes) { throw "Candidate was not smaller; do not publish: $outputFile" }
  Write-Output "$($model.name): $($model.bytes) -> $size bytes. Validation and device approval are still required."
}

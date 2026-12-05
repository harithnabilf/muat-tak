# Exports the deck to PDF and one PNG per slide with PowerPoint (installed on this laptop).
#   powershell -File export.ps1 [-Png <folder>]
param([string]$Png = "")
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$pptx = Join-Path $here 'Muat-Tak-pitch.pptx'
$pdf = Join-Path $here 'Muat-Tak-pitch.pdf'
$app = New-Object -ComObject PowerPoint.Application
try {
  $deck = $app.Presentations.Open($pptx, $true, $false, $false)  # read-only, untitled, no window
  $deck.SaveAs($pdf, 32)  # ppSaveAsPDF
  if ($Png) {
    New-Item -ItemType Directory -Force $Png | Out-Null
    foreach ($s in $deck.Slides) { $s.Export((Join-Path $Png ("slide-{0:D2}.png" -f $s.SlideIndex)), 'PNG', 1600, 900) }
  }
  $deck.Close()
  "pdf: $pdf ($((Get-Item $pdf).Length) bytes)"
} finally {
  $app.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) | Out-Null
}

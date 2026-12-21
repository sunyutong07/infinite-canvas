Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$dir = Join-Path $root 'assets'
[IO.Directory]::CreateDirectory($dir) | Out-Null
function Color($hex, $alpha = 255) {
    return [Drawing.Color]::FromArgb($alpha, [Convert]::ToInt32($hex.Substring(0,2),16), [Convert]::ToInt32($hex.Substring(2,2),16), [Convert]::ToInt32($hex.Substring(4,2),16))
}
function RoundPath($x, $y, $w, $h, $r) {
    $p = [Drawing.Drawing2D.GraphicsPath]::new()
    $p.AddArc($x,$y,2*$r,2*$r,180,90)
    $p.AddArc($x+$w-2*$r,$y,2*$r,2*$r,270,90)
    $p.AddArc($x+$w-2*$r,$y+$h-2*$r,2*$r,2*$r,0,90)
    $p.AddArc($x,$y+$h-2*$r,2*$r,2*$r,90,90)
    $p.CloseFigure()
    return $p
}
$bmp = [Drawing.Bitmap]::new(1024,1024,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([Drawing.Color]::Transparent)
for ($i=12; $i -ge 1; $i--) {
    $p = RoundPath (40-$i) (46-$i) (944+2*$i) (932+2*$i) (200+$i)
    $brush = [Drawing.SolidBrush]::new((Color '08131b' 10))
    $g.FillPath($brush,$p); $brush.Dispose(); $p.Dispose()
}
$p = RoundPath 40 32 944 944 200
$rect = [Drawing.Rectangle]::new(40,32,944,944)
$bg = [Drawing.Drawing2D.LinearGradientBrush]::new($rect,(Color '829ba5'),(Color '26383f'),55)
$g.FillPath($bg,$p); $bg.Dispose()
$g.SetClip($p)
$noise = [Random]::new(22)
for ($i=0;$i -lt 26000;$i++) {
    $b = [Drawing.SolidBrush]::new((Color 'ffffff' ($noise.Next(3,15))))
    $g.FillRectangle($b,$noise.Next(40,984),$noise.Next(32,976),2,2); $b.Dispose()
}
$g.ResetClip()
$rim = [Drawing.Pen]::new((Color 'e3f6ff' 140),4)
$g.DrawPath($rim,$p); $rim.Dispose(); $p.Dispose()
# Two translucent planes form a single geometric Y.
function Pt($x,$y) { return [Drawing.PointF]::new($x,$y) }
$points = [Drawing.PointF[]]@((Pt 236 278),(Pt 350 278),(Pt 512 464),(Pt 674 278),(Pt 788 278),(Pt 566 534),(Pt 566 728),(Pt 458 728),(Pt 458 534))
$mark = [Drawing.Drawing2D.GraphicsPath]::new()
$mark.AddPolygon($points)
$shine = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(230,275,560,460),(Color 'ffffff' 242),(Color 'b6d9e6' 175),65)
$g.FillPath($shine,$mark); $shine.Dispose()
$edge = [Drawing.Pen]::new((Color 'ffffff' 135),3)
$edge.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($edge,$mark); $edge.Dispose(); $mark.Dispose()
$g.Dispose()
$bmp.Save((Join-Path $dir 'icon.png'),[Drawing.Imaging.ImageFormat]::Png)
$sizes = @(16,32,48,64,128,256)
$images = @()
foreach ($size in $sizes) {
    $small = [Drawing.Bitmap]::new($size,$size)
    $sg = [Drawing.Graphics]::FromImage($small)
    $sg.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $sg.DrawImage($bmp,0,0,$size,$size); $sg.Dispose()
    $stream = [IO.MemoryStream]::new()
    $small.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
    $images += ,$stream.ToArray()
    $stream.Dispose(); $small.Dispose()
}
$bmp.Dispose()
$out = [IO.BinaryWriter]::new([IO.File]::Create((Join-Path $dir 'icon.ico')))
try {
    $out.Write([uint16]0); $out.Write([uint16]1); $out.Write([uint16]$sizes.Count)
    $offset = 6 + 16*$sizes.Count
    for ($i=0;$i -lt $sizes.Count;$i++) {
        $dim = $sizes[$i] % 256
        $out.Write([byte]$dim); $out.Write([byte]$dim); $out.Write([byte]0); $out.Write([byte]0)
        $out.Write([uint16]1); $out.Write([uint16]32)
        $out.Write([uint32]$images[$i].Length); $out.Write([uint32]$offset)
        $offset += $images[$i].Length
    }
    foreach ($image in $images) { $out.Write([byte[]]$image) }
} finally { $out.Dispose() }

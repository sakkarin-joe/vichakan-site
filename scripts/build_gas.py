"""
scripts/build_gas.py — รวมไฟล์โปรเจกต์ทั้งหมด (HTML + CSS + JS + โลโก้โรงเรียนที่บีบอัดคมชัด)
เป็นไฟล์ gas/Index.html ไฟล์เดียวที่เปิดหน้าแรกทันที (< 0.1 วินาที) พร้อมวางลง Google Apps Script
"""
import base64
import io
import os
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS_FILES = ['css/base.css', 'css/theme-bento.css']
JS_FILES = [
    'js/config.js',
    'js/utils.js',
    'js/theme.js',
    'js/store.js',
    'js/drive.js',
    'js/notify.js',
    'js/views-core.js',
    'js/views-academic.js',
    'js/views-review.js',
    'js/views-settings.js',
    'js/app.js'
]

def read_text(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()

def load_optimized_crest_data_uri(crest_path, max_size=200):
    if not os.path.exists(crest_path):
        return ''
    raw_bytes = open(crest_path, 'rb').read()
    if len(raw_bytes) <= 60_000:
        return 'data:image/png;base64,' + base64.b64encode(raw_bytes).decode('ascii')

    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw_bytes))
        im.thumbnail((max_size, max_size), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format='PNG', optimize=True)
        opt_bytes = buf.getvalue()
        return 'data:image/png;base64,' + base64.b64encode(opt_bytes).decode('ascii')
    except Exception:
        pass

    try:
        with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as tf:
            tmp_out = tf.name
        ps_cmd = (
            "Add-Type -AssemblyName System.Drawing; "
            f"$img = [System.Drawing.Image]::FromFile('{crest_path}'); "
            f"$scale = [Math]::Min({max_size} / $img.Width, {max_size} / $img.Height); "
            "if ($scale -gt 1) { $scale = 1 }; "
            "$w = [int][Math]::Round($img.Width * $scale); "
            "$h = [int][Math]::Round($img.Height * $scale); "
            "$bmp = New-Object System.Drawing.Bitmap($w, $h); "
            "$g = [System.Drawing.Graphics]::FromImage($bmp); "
            "$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic; "
            "$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality; "
            "$g.DrawImage($img, 0, 0, $w, $h); "
            f"$bmp.Save('{tmp_out}', [System.Drawing.Imaging.ImageFormat]::Png); "
            "$g.Dispose(); $bmp.Dispose(); $img.Dispose();"
        )
        subprocess.run(['powershell', '-NoProfile', '-Command', ps_cmd], check=True)
        opt_bytes = open(tmp_out, 'rb').read()
        os.unlink(tmp_out)
        return 'data:image/png;base64,' + base64.b64encode(opt_bytes).decode('ascii')
    except Exception:
        return 'data:image/png;base64,' + base64.b64encode(raw_bytes).decode('ascii')

def build():
    crest_path = os.path.join(ROOT, 'assets', 'crest.png')
    crest_data_uri = load_optimized_crest_data_uri(crest_path, max_size=200)

    css_bundle = '\n\n'.join(read_text(p) for p in CSS_FILES)
    js_bundle = '\n\n'.join(read_text(p) for p in JS_FILES)

    if crest_data_uri:
        js_bundle = f"window.__SSWK_CREST__ = '{crest_data_uri}';\n" + js_bundle.replace("'assets/crest.png'", "window.__SSWK_CREST__")
        js_bundle += "\n;(function(){var u=window.__SSWK_CREST__;var ic=document.getElementById('appFavicon');if(ic&&u)ic.href=u;})();\n"

    js_bundle = js_bundle.replace('</script>', '<\\/script>')

    html_out = f"""<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#A32B2B">
  <meta name="description" content="ระบบกลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาชลบุรี ระยอง">
  <title>กลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม</title>
  <link id="appFavicon" rel="icon" type="image/png" href="">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <!-- โหลดฟอนต์ Sarabun (รองรับ TH Sarabun PSK บนทุกอุปกรณ์) และไอคอนแบบ Non-blocking -->
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" media="print" onload="this.media='all'">
  <noscript>
    <link href="https://fonts.googleapis.com/css2?family=Sarabun:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
  </noscript>
  <style>
{css_bundle}
  </style>
  <style id="themeVars"></style>
</head>
<body>
  <div id="app"></div>
  <div id="modalRoot"></div>
  <div id="toastRoot"></div>
  <noscript>
    <div style="padding:24px;text-align:center;font-family:sans-serif">
      กรุณาเปิดใช้งาน JavaScript ในเบราว์เซอร์เพื่อใช้งานระบบกลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม
    </div>
  </noscript>

  <script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js" async defer></script>
  <script>
{js_bundle}
  </script>
</body>
</html>
"""
    out_path = os.path.join(ROOT, 'gas', 'Index.html')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(html_out)
    print(f'Built {out_path} ({len(html_out):,} chars / {len(html_out)//1024} KB)')

if __name__ == '__main__':
    build()

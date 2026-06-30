'use strict'
const fs                 = require('fs')
const path               = require('path')
const os                 = require('os')
const { exec, execSync } = require('child_process')

const PRINTS_DIR = path.join(os.homedir(), 'PhotoBoothPrints')
if (!fs.existsSync(PRINTS_DIR)) fs.mkdirSync(PRINTS_DIR, { recursive: true })

// ─── Printer discovery ────────────────────────────────────────────────────────

function listPrinters() {
  try {
    if (process.platform !== 'win32') return []
    const raw = execSync(
      'powershell -NoProfile -Command "Get-Printer | Select-Object -ExpandProperty Name"',
      { timeout: 6000 }
    ).toString().trim()
    return raw ? raw.split('\n').map(p => p.trim()).filter(Boolean) : []
  } catch (e) {
    console.error('[PrintService] listPrinters:', e.message)
    return []
  }
}

function getDefaultPrinter() {
  try {
    if (process.platform !== 'win32') return null
    // Use Get-Printer cmdlet (not WMI) — Where-Object works correctly with $true
    const raw = execSync(
      'powershell -NoProfile -Command "Get-Printer | Where-Object { $_.Default -eq $true } | Select-Object -First 1 -ExpandProperty Name"',
      { timeout: 6000 }
    ).toString().trim()
    return raw || null
  } catch (e) {
    console.error('[PrintService] getDefaultPrinter:', e.message)
    return null
  }
}

// ─── Main entry point ─────────────────────────────────────────────────────────

async function print(imageDataUrl, printerName) {

  // Save PNG to disk
  const filename = `print_${Date.now()}.png`
  const filePath = path.join(PRINTS_DIR, filename)
  try {
    const b64  = imageDataUrl.replace(/^data:image\/\w+;base64,/, '')
    fs.writeFileSync(filePath, Buffer.from(b64, 'base64'))
    console.log(`[PrintService] Saved: ${filePath}`)
  } catch (e) {
    return { success: false, error: `Could not save image: ${e.message}` }
  }

  // Dev / non-Windows
  if (process.platform !== 'win32') {
    console.log('[PrintService] Non-Windows: skipping real print')
    await delay(1500)
    return { success: true, message: 'Dev mode — saved only', filePath }
  }

  const target = printerName || getDefaultPrinter()
  if (!target) {
    return { success: false, error: 'No printer found. Connect a printer and try again.' }
  }
  console.log(`[PrintService] Printing to: "${target}"`)

  // Try Method A — System.Drawing PS1 file (silent, high quality)
  try {
    await methodA_SystemDrawing(filePath, target)
    console.log('[PrintService] ✓ Method A success')
    return { success: true, message: `Printed to "${target}"`, filePath, printer: target }
  } catch (e) {
    console.warn('[PrintService] Method A failed:', e.message)
  }

  // Try Method B — Windows PrintTo verb (uses Photos/Paint app)
  try {
    await methodB_PrintTo(filePath, target)
    console.log('[PrintService] ✓ Method B success')
    return { success: true, message: `Printed to "${target}"`, filePath, printer: target }
  } catch (e) {
    console.warn('[PrintService] Method B failed:', e.message)
  }

  // Try Method C — mspaint /pt
  try {
    await methodC_MsPaint(filePath, target)
    console.log('[PrintService] ✓ Method C success')
    return { success: true, message: `Printed via mspaint to "${target}"`, filePath, printer: target }
  } catch (e) {
    console.error('[PrintService] All methods failed:', e.message)
    return { success: false, error: `Print failed: ${e.message}. Image saved at: ${filePath}` }
  }
}

// ─── Method A: System.Drawing via PS1 file ────────────────────────────────────
// KEY FIXES vs. previous version:
//   1. NO backslash doubling — inside PS1 single-quoted strings, \ is literal
//   2. Use $script: scope so $imgToPrint is visible inside the add_PrintPage scriptblock
//   3. No [PrintPageEventHandler] cast — just pass scriptblock directly

function methodA_SystemDrawing(filePath, printerName) {
  // In a .ps1 file, single-quoted PS strings treat \ as literal — no escaping needed.
  // Only single quotes inside the string need doubling.
  const psPath    = filePath.replace(/'/g, "''")
  const psPrinter = printerName.replace(/'/g, "''")

  const script = [
    'Add-Type -AssemblyName System.Drawing',
    '',
    '# Load image into script-scope so the PrintPage scriptblock can access it',
    "$script:img = [System.Drawing.Image]::FromFile('" + psPath + "')",
    'if ($script:img -eq $null) { Write-Error "Image is null"; exit 1 }',
    '',
    '$pd = New-Object System.Drawing.Printing.PrintDocument',
    "$pd.PrinterSettings.PrinterName = '" + psPrinter + "'",
    '$pd.DefaultPageSettings.Landscape = $false',
    '$pd.DefaultPageSettings.Margins   = New-Object System.Drawing.Printing.Margins(0,0,0,0)',
    '',
    '# PrintPage handler — uses $script: scope to reach the image',
    '$pd.add_PrintPage({',
    '    param($sender, $e)',
    '    $page = $e.PageBounds',
    '    $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic',
    '    $e.Graphics.PixelOffsetMode   = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality',
    '    # Image is pre-composed at 300 DPI for 4×6" portrait — fill the page exactly',
    '    $e.Graphics.DrawImage($script:img, $page.Left, $page.Top, $page.Width, $page.Height)',
    '})',
    '',
    '$pd.Print()',
    '$script:img.Dispose()',
    '$pd.Dispose()',
    "Write-Host 'PRINT_OK'",
  ].join('\r\n')

  return runPsScript(script, 'pb_draw')
}

// ─── Method B: PrintTo shell verb ────────────────────────────────────────────
// Uses Windows shell to open the PNG in the default viewer and send to printer.
// Works well with Epson's Windows driver — handles paper size automatically.

function methodB_PrintTo(filePath, printerName) {
  const psPath    = filePath.replace(/'/g, "''")
  const psPrinter = printerName.replace(/"/g, '\\"')

  const script = [
    '$file    = \'' + psPath + '\'',
    '$printer = "' + psPrinter + '"',
    '',
    '# Shell PrintTo verb — opens file with default viewer and prints to named printer',
    '$shell     = New-Object -ComObject Shell.Application',
    '$dir       = [System.IO.Path]::GetDirectoryName($file)',
    '$name      = [System.IO.Path]::GetFileName($file)',
    '$namespace = $shell.Namespace($dir)',
    '$item      = $namespace.ParseName($name)',
    '',
    'if ($item -eq $null) { Write-Error "Cannot find file"; exit 1 }',
    '',
    "# InvokeVerbEx passes the printer name as the argument to 'printto'",
    '$item.InvokeVerbEx("printto", $printer)',
    '',
    '# Give the app time to send the job before we exit',
    'Start-Sleep -Seconds 4',
    "Write-Host 'PRINT_OK'",
  ].join('\r\n')

  return runPsScript(script, 'pb_shverb', 20000)
}

// ─── Method C: mspaint /pt ────────────────────────────────────────────────────
// Classic approach — always available on Windows, may briefly flash a window.

function methodC_MsPaint(filePath, printerName) {
  const cmd = `mspaint /pt "${filePath}" "${printerName}"`
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 25000, windowsHide: true }, (err, _out, stderr) => {
      if (err) reject(new Error(stderr || err.message))
      else resolve()
    })
  })
}

// ─── PS1 runner helper ────────────────────────────────────────────────────────

function runPsScript(scriptContent, prefix, timeout = 35000) {
  const scriptFile = path.join(os.tmpdir(), `${prefix}_${Date.now()}.ps1`)
  // Write UTF-8 BOM so PowerShell reads it correctly
  fs.writeFileSync(scriptFile, '\uFEFF' + scriptContent, 'utf8')

  return new Promise((resolve, reject) => {
    exec(
      `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${scriptFile}"`,
      { timeout, windowsHide: true },
      (err, stdout, stderr) => {
        try { fs.unlinkSync(scriptFile) } catch {}

        const out = (stdout || '').trim()
        const errText = (stderr || '').trim()

        console.log('[PS]', out || '(no stdout)')
        if (errText) console.warn('[PS stderr]', errText.slice(0, 400))

        if (err) { reject(new Error(errText || err.message)); return }
        if (!out.includes('PRINT_OK')) { reject(new Error('PRINT_OK not seen. stdout: ' + out.slice(0, 300))); return }
        resolve(out)
      }
    )
  })
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)) }

module.exports = { print, listPrinters, getDefaultPrinter, PRINTS_DIR }

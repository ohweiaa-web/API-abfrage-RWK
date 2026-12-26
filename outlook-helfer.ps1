<#
.SYNOPSIS
    Lokaler Helfer für den RWK-Pressebericht (bericht.html).

.DESCRIPTION
    Kleiner HTTP-Server, der ausschließlich auf 127.0.0.1 lauscht.
    Die Seite bericht.html sendet das erzeugte Word-Dokument an /senden.
    Der Helfer speichert es und öffnet im klassischen Outlook eine neue
    E-Mail mit dem Dokument als Anhang. Es wird nichts automatisch versendet.

    Aufruf:
      outlook-helfer.ps1            startet den Server im Vordergrund
      outlook-helfer.ps1 -Starten   startet den Server versteckt (für Outlook-Helfer.cmd)
      outlook-helfer.ps1 -Beenden   beendet den Helfer
      outlook-helfer.ps1 -Autostart richtet den Autostart ein bzw. entfernt ihn wieder
#>
param(
    [int]$Port = 17865,
    [switch]$Starten,
    [switch]$Beenden,
    [switch]$Autostart
)

$ErrorActionPreference = 'Stop'
$ScriptName = 'outlook-helfer.ps1'
$SkriptPfad = $PSCommandPath

function Test-HelferLaeuft {
    param([int]$PruefPort = $Port)
    $client = $null
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $ar = $client.BeginConnect('127.0.0.1', $PruefPort, $null, $null)
        if (-not $ar.AsyncWaitHandle.WaitOne(500)) { return $false }
        $client.EndConnect($ar)
        return $true
    } catch {
        return $false
    } finally {
        if ($client) { $client.Close() }
    }
}

function Get-HelferProzesse {
    @(Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine -like "*$ScriptName*" -and $_.ProcessId -ne $PID })
}

if ($Starten) {
    if (Test-HelferLaeuft) {
        Write-Host "Der Outlook-Helfer läuft bereits (Port $Port)."
        exit 0
    }
    $argumente = "-NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File `"$SkriptPfad`" -Port $Port"
    Start-Process -FilePath 'powershell.exe' -ArgumentList $argumente -WindowStyle Hidden | Out-Null
    $uhr = [System.Diagnostics.Stopwatch]::StartNew()
    while ($uhr.Elapsed.TotalSeconds -lt 10) {
        Start-Sleep -Milliseconds 300
        if (Test-HelferLaeuft) {
            Write-Host "Der Outlook-Helfer wurde gestartet (Port $Port)."
            Write-Host "Das Word-Dokument kann jetzt über 'In Outlook öffnen' in bericht.html an Outlook übergeben werden."
            exit 0
        }
    }
    Write-Host "Der Outlook-Helfer konnte nicht gestartet werden." -ForegroundColor Red
    exit 1
}

if ($Beenden) {
    $prozesse = Get-HelferProzesse
    if ($prozesse.Count -eq 0) {
        Write-Host "Der Outlook-Helfer läuft nicht."
        exit 0
    }
    foreach ($prozess in $prozesse) {
        Stop-Process -Id $prozess.ProcessId -Force -ErrorAction SilentlyContinue
    }
    Write-Host "Der Outlook-Helfer wurde beendet."
    exit 0
}

if ($Autostart) {
    $autostartOrdner = [Environment]::GetFolderPath('Startup')
    $verknuepfung = Join-Path $autostartOrdner 'RWK-Outlook-Helfer.lnk'
    if (Test-Path -LiteralPath $verknuepfung) {
        Remove-Item -LiteralPath $verknuepfung -Force
        Write-Host "Autostart entfernt: Der Outlook-Helfer startet nicht mehr automatisch."
    } else {
        $shell = New-Object -ComObject WScript.Shell
        $lnk = $shell.CreateShortcut($verknuepfung)
        $lnk.TargetPath = 'powershell.exe'
        $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File `"$SkriptPfad`" -Port $Port"
        $lnk.WorkingDirectory = Split-Path -Parent $SkriptPfad
        $lnk.WindowStyle = 7
        $lnk.Description = 'RWK-Pressebericht: lokaler Outlook-Helfer'
        $lnk.Save()
        Write-Host "Autostart eingerichtet: Der Outlook-Helfer startet künftig beim Anmelden."
    }
    exit 0
}

# ---------------------------------------------------------------------------
# Ab hier: Serverbetrieb
# ---------------------------------------------------------------------------

if (Test-HelferLaeuft) { exit 0 }

$SpeicherWurzel = Join-Path $env:LOCALAPPDATA 'RWK-Bericht'

function Remove-AlteBerichte {
    try {
        if (-not (Test-Path -LiteralPath $SpeicherWurzel)) { return }
        $grenze = (Get-Date).AddDays(-14)
        Get-ChildItem -LiteralPath $SpeicherWurzel -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.LastWriteTime -lt $grenze } |
            Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
    } catch { }
}

function Write-HelferAntwort {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [int]$StatusCode,
        [string]$StatusText,
        [string]$Json
    )
    $koerper = [System.Text.Encoding]::UTF8.GetBytes($Json)
    $kopf = @(
        "HTTP/1.1 $StatusCode $StatusText",
        'Content-Type: application/json; charset=utf-8',
        "Content-Length: $($koerper.Length)",
        'Access-Control-Allow-Origin: *',
        'Access-Control-Allow-Methods: GET, POST, OPTIONS',
        'Access-Control-Allow-Headers: Content-Type',
        'Access-Control-Allow-Private-Network: true',
        'Access-Control-Max-Age: 600',
        'Cache-Control: no-store',
        'Connection: close',
        '',
        ''
    ) -join "`r`n"
    $kopfBytes = [System.Text.Encoding]::ASCII.GetBytes($kopf)
    $Stream.Write($kopfBytes, 0, $kopfBytes.Length)
    if ($koerper.Length -gt 0) { $Stream.Write($koerper, 0, $koerper.Length) }
    $Stream.Flush()
}

function ConvertTo-JsonText {
    param($Objekt)
    return ($Objekt | ConvertTo-Json -Compress -Depth 4)
}

function Read-HelferAnfrage {
    param([System.Net.Sockets.NetworkStream]$Stream)
    $puffer = New-Object byte[] 1
    $kopf = New-Object System.IO.MemoryStream
    $kopfEnde = -1
    while ($kopf.Length -lt 65536) {
        $gelesen = $Stream.Read($puffer, 0, 1)
        if ($gelesen -le 0) { break }
        $kopf.WriteByte($puffer[0])
        $laenge = $kopf.Length
        if ($laenge -ge 4) {
            $daten = $kopf.GetBuffer()
            if ($daten[$laenge - 4] -eq 13 -and $daten[$laenge - 3] -eq 10 -and $daten[$laenge - 2] -eq 13 -and $daten[$laenge - 1] -eq 10) {
                $kopfEnde = [int]$laenge
                break
            }
        }
    }
    if ($kopfEnde -lt 0) { return $null }

    $kopfText = [System.Text.Encoding]::ASCII.GetString($kopf.GetBuffer(), 0, $kopfEnde)
    $zeilen = $kopfText -split "`r`n"
    $startZeile = $zeilen[0] -split ' '
    $methode = $startZeile[0].ToUpperInvariant()
    $pfad = '/'
    if ($startZeile.Length -gt 1) { $pfad = ($startZeile[1] -split '\?')[0] }

    $inhaltLaenge = 0
    foreach ($zeile in $zeilen) {
        if ($zeile -match '^(?i)content-length\s*:\s*(\d+)') { $inhaltLaenge = [int]$Matches[1] }
    }
    $koerper = New-Object byte[] 0
    if ($inhaltLaenge -gt 0) {
        if ($inhaltLaenge -gt 10485760) { throw 'Die Anfrage ist zu groß.' }
        $koerper = New-Object byte[] $inhaltLaenge
        $offset = 0
        while ($offset -lt $inhaltLaenge) {
            $gelesen = $Stream.Read($koerper, $offset, $inhaltLaenge - $offset)
            if ($gelesen -le 0) { break }
            $offset += $gelesen
        }
        if ($offset -lt $inhaltLaenge) { throw 'Die Anfrage ist unvollständig.' }
    }
    return @{ Methode = $methode; Pfad = $pfad; Koerper = $koerper }
}

function Get-OutlookAnwendung {
    $outlook = $null
    try { $outlook = [System.Runtime.InteropServices.Marshal]::GetActiveObject('Outlook.Application') } catch { $outlook = $null }
    if ($outlook) { return $outlook }

    if (-not (Get-Process -Name OUTLOOK -ErrorAction SilentlyContinue)) {
        $exe = $null
        foreach ($schluessel in @(
            'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\OUTLOOK.EXE',
            'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\OUTLOOK.EXE'
        )) {
            if (Test-Path $schluessel) {
                $exe = (Get-ItemProperty -Path $schluessel -ErrorAction SilentlyContinue).'(default)'
                if ($exe) { break }
            }
        }
        if (-not $exe) { $exe = 'outlook.exe' }
        Start-Process -FilePath $exe | Out-Null

        # Warten, bis Outlook ein Fenster zeigt. Wird Outlook direkt per COM
        # gestartet, kann sonst der Dialog "Profil auswählen" stehen bleiben.
        $uhr = [System.Diagnostics.Stopwatch]::StartNew()
        while ($uhr.Elapsed.TotalSeconds -lt 30) {
            Start-Sleep -Milliseconds 700
            $prozesse = Get-Process -Name OUTLOOK -ErrorAction SilentlyContinue
            if ($prozesse | Where-Object { $_.MainWindowTitle -and $_.MainWindowTitle -notmatch 'Erinnerung' }) { break }
        }
    }

    $uhr = [System.Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        try {
            $outlook = New-Object -ComObject Outlook.Application
            return $outlook
        } catch {
            if ($uhr.Elapsed.TotalSeconds -gt 30) {
                throw "Outlook ist nicht bereit: $($_.Exception.Message)"
            }
            Start-Sleep -Milliseconds 800
        }
    }
}

function Send-BerichtAnOutlook {
    param($Anfrage)
    $text = [System.Text.Encoding]::UTF8.GetString($Anfrage.Koerper)
    $daten = $text | ConvertFrom-Json
    if (-not $daten -or -not $daten.daten) { throw 'Es wurden keine Dokumentdaten übermittelt.' }

    $dateiname = [System.IO.Path]::GetFileName([string]$daten.dateiname)
    if (-not $dateiname) { $dateiname = 'Rundenwettkampf.docx' }
    if (-not $dateiname.ToLowerInvariant().EndsWith('.docx')) { $dateiname = "$dateiname.docx" }
    foreach ($zeichen in [System.IO.Path]::GetInvalidFileNameChars()) {
        $dateiname = $dateiname.Replace([string]$zeichen, '_')
    }

    $ordner = Join-Path $SpeicherWurzel (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
    New-Item -ItemType Directory -Path $ordner -Force | Out-Null
    $ziel = Join-Path $ordner $dateiname
    [System.IO.File]::WriteAllBytes($ziel, [Convert]::FromBase64String([string]$daten.daten))

    $outlook = Get-OutlookAnwendung
    $mail = $outlook.CreateItem(0)   # olMailItem
    $empfaenger = ([string]$daten.empfaenger).Trim()
    if ($empfaenger) { $mail.To = $empfaenger }
    $betreff = ([string]$daten.betreff).Trim()
    if ($betreff) { $mail.Subject = $betreff }
    $nachricht = [string]$daten.nachricht
    if ($nachricht) { $mail.Body = ($nachricht -replace "`r`n", "`n" -replace "`n", "`r`n") }
    [void]$mail.Attachments.Add($ziel)
    $mail.Display()

    return @{ ok = $true; pfad = $ziel }
}

Remove-AlteBerichte

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()

while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
        $client.ReceiveTimeout = 15000
        $client.SendTimeout = 15000
        $stream = $client.GetStream()
        $anfrage = Read-HelferAnfrage -Stream $stream
        if (-not $anfrage) { continue }

        if ($anfrage.Methode -eq 'OPTIONS') {
            Write-HelferAntwort -Stream $stream -StatusCode 204 -StatusText 'No Content' -Json ''
            continue
        }
        if ($anfrage.Methode -eq 'GET' -and $anfrage.Pfad -eq '/status') {
            Write-HelferAntwort -Stream $stream -StatusCode 200 -StatusText 'OK' -Json (ConvertTo-JsonText @{ ok = $true; app = 'rwk-outlook-helfer'; version = 1; port = $Port })
            continue
        }
        if ($anfrage.Methode -eq 'POST' -and $anfrage.Pfad -eq '/senden') {
            try {
                $ergebnis = Send-BerichtAnOutlook -Anfrage $anfrage
                Write-HelferAntwort -Stream $stream -StatusCode 200 -StatusText 'OK' -Json (ConvertTo-JsonText $ergebnis)
            } catch {
                Write-HelferAntwort -Stream $stream -StatusCode 500 -StatusText 'Server Error' -Json (ConvertTo-JsonText @{ ok = $false; fehler = $_.Exception.Message })
            }
            continue
        }
        Write-HelferAntwort -Stream $stream -StatusCode 404 -StatusText 'Not Found' -Json (ConvertTo-JsonText @{ ok = $false; fehler = 'Unbekannter Pfad' })
    } catch {
        # Verbindungsfehler o. Ä. – der Server läuft weiter.
    } finally {
        try { $client.Close() } catch { }
    }
}

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Management
Add-Type -AssemblyName System.Windows.Forms

$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$null = [Windows.Devices.Radios.Radio, Windows.Devices.Radios, ContentType = WindowsRuntime]
$null = [Windows.Devices.Radios.RadioKind, Windows.Devices.Radios, ContentType = WindowsRuntime]
$null = [Windows.Devices.Radios.RadioState, Windows.Devices.Radios, ContentType = WindowsRuntime]

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

namespace AenzoriaAudio {
    [StructLayout(LayoutKind.Sequential)]
    public struct AUDIO_VOLUME_NOTIFICATION_DATA {
        public Guid guidEventContext;
        [MarshalAs(UnmanagedType.Bool)]
        public bool bMuted;
        public float fMasterVolume;
        public uint nChannels;
        public float afChannelVolumes;
    }

    [Guid("657804FA-D6AD-4496-8A60-352752AF4F89"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioEndpointVolumeCallback {
        [PreserveSig]
        int OnNotify(IntPtr pNotifyData);
    }

    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IAudioEndpointVolume {
        int RegisterControlChangeNotify(IAudioEndpointVolumeCallback pNotify);
        int UnregisterControlChangeNotify(IAudioEndpointVolumeCallback pNotify);
        int GetChannelCount(out uint pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
        int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
        int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
        int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
        int GetMute(out bool pbMute);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMMDevice {
        int Activate(ref Guid iid, uint dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMMDeviceEnumerator {
        int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
        int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    public class MMDeviceEnumeratorComObject { }

    public class VolumeCallback : IAudioEndpointVolumeCallback {
        public event Action<int, bool> VolumeChanged;
        public int OnNotify(IntPtr pNotifyData) {
            if (pNotifyData != IntPtr.Zero) {
                var data = Marshal.PtrToStructure<AUDIO_VOLUME_NOTIFICATION_DATA>(pNotifyData);
                int pct = Math.Max(0, Math.Min(100, (int)Math.Round(data.fMasterVolume * 100.0)));
                VolumeChanged?.Invoke(pct, data.bMuted);
            }
            return 0;
        }
    }

    public static class AudioController {
        private static IAudioEndpointVolume _vol;
        private static VolumeCallback _cb;

        private static IAudioEndpointVolume EnsureEndpoint() {
            if (_vol != null) return _vol;
            var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
            IMMDevice dev;
            enumerator.GetDefaultAudioEndpoint(0, 1, out dev); // eRender = 0, eMultimedia = 1
            Guid iid = typeof(IAudioEndpointVolume).GUID;
            object obj;
            dev.Activate(ref iid, 23, IntPtr.Zero, out obj);
            _vol = (IAudioEndpointVolume)obj;
            return _vol;
        }

        public static void RegisterCallback(Action<int, bool> onChange) {
            var v = EnsureEndpoint();
            if (_cb == null) {
                _cb = new VolumeCallback();
                _cb.VolumeChanged += onChange;
                v.RegisterControlChangeNotify(_cb);
            }
        }

        public static int GetVolume() {
            var v = EnsureEndpoint();
            float scalar;
            v.GetMasterVolumeLevelScalar(out scalar);
            return Math.Max(0, Math.Min(100, (int)Math.Round(scalar * 100.0)));
        }

        public static bool GetMute() {
            var v = EnsureEndpoint();
            bool m;
            v.GetMute(out m);
            return m;
        }

        public static void SetVolume(int percent) {
            var v = EnsureEndpoint();
            float scalar = Math.Max(0f, Math.Min(1f, percent / 100.0f));
            Guid g = Guid.Empty;
            v.SetMasterVolumeLevelScalar(scalar, ref g);
        }

        public static void SetMute(bool muted) {
            var v = EnsureEndpoint();
            Guid g = Guid.Empty;
            v.SetMute(muted, ref g);
        }
    }
}
"@

$script:EmitLock = New-Object System.Object
$script:WakeEvent = New-Object System.Threading.AutoResetEvent($false)
$script:PendingFlags = New-Object 'System.Collections.Concurrent.ConcurrentDictionary[string, bool]'
$script:LastArtworkKey = ''
$script:LastArtworkUrl = ''

function Emit-Json($obj) {
    $json = ($obj | ConvertTo-Json -Depth 5 -Compress)
    [System.Threading.Monitor]::Enter($script:EmitLock)
    try {
        [Console]::Out.WriteLine($json)
        [Console]::Out.Flush()
    } finally {
        [System.Threading.Monitor]::Exit($script:EmitLock)
    }
}

function Signal-Work([string]$kind) {
    $script:PendingFlags[$kind] = $true
    $null = $script:WakeEvent.Set()
}

$script:AsTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1
})[0]

function Await-WinRT($op, $resultType) {
    $m = $script:AsTaskGeneric.MakeGenericMethod($resultType)
    $t = $m.Invoke($null, @($op))
    $t.Wait()
    return $t.Result
}

function Await-WinRTAction($op) {
    $m = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and (-not $_.IsGenericMethod) -and $_.GetParameters().Count -eq 1
    })[0]
    $t = $m.Invoke($null, @($op))
    $t.Wait()
}

# --- SMTC ---
$script:SmtcManager = $null
$script:ActiveSmtcSession = $null
$script:AttachedSessionIds = @()
$script:SmtcActiveFlag = $false
$script:LastPowerPollAt = [DateTime]::UtcNow

function Get-BestSmtcSession {
    if ($null -eq $script:SmtcManager) { return $null }
    try {
        $curr = $script:SmtcManager.GetCurrentSession()
        if ($null -ne $curr) {
            $pb = $curr.GetPlaybackInfo()
            if ([string]$pb.PlaybackStatus -eq 'Playing') { return $curr }
        }
        $all = $script:SmtcManager.GetSessions()
        if ($null -ne $all) {
            # Prefer actively playing session (Spotify first if multiple)
            $playingSpotify = $null
            $playingOther = $null
            $pausedSpotify = $null
            foreach ($s in $all) {
                $appId = [string]$s.SourceAppUserModelId
                $pb = $s.GetPlaybackInfo()
                $isPlaying = ([string]$pb.PlaybackStatus -eq 'Playing')
                $isSpotify = ($appId -match 'spotify')
                if ($isPlaying -and $isSpotify) { $playingSpotify = $s; break }
                if ($isPlaying -and $null -eq $playingOther) { $playingOther = $s }
                if (-not $isPlaying -and $isSpotify -and $null -eq $pausedSpotify) { $pausedSpotify = $s }
            }
            if ($null -ne $playingSpotify) { return $playingSpotify }
            if ($null -ne $playingOther) { return $playingOther }
            if ($null -ne $curr) { return $curr }
            if ($null -ne $pausedSpotify) { return $pausedSpotify }
        }
        return $curr
    } catch {
        return $null
    }
}

function Emit-SmtcState {
    try {
        if ($null -eq $script:SmtcManager) { return }
        $session = Get-BestSmtcSession
        if ($null -eq $session) {
            $script:LastArtworkKey = ''
            $script:LastArtworkUrl = ''
            $script:SmtcActiveFlag = $false
            Emit-Json @{ type = 'smtc'; available = $false }
            return
        }
        $props = Await-WinRT ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
        $playback = $session.GetPlaybackInfo()
        $timeline = $session.GetTimelineProperties()
        $status = [string]$playback.PlaybackStatus

        $title = [string]$props.Title
        $artist = [string]$props.Artist
        $album = [string]$props.AlbumTitle
        $artKey = "$title|$artist|$album"

        if ($artKey -ne $script:LastArtworkKey) {
            $script:LastArtworkKey = $artKey
            $script:LastArtworkUrl = ''
        }

        # Retry thumbnail read if track changed OR Spotify attached Thumbnail asynchronously after metadata
        if ([string]::IsNullOrEmpty($script:LastArtworkUrl) -and $null -ne $props.Thumbnail) {
            try {
                $stream = Await-WinRT ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
                if ($null -ne $stream) {
                    $size = [uint32]$stream.Size
                    if ($size -gt 0 -and $size -lt 1800000) {
                        $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
                        $loaded = Await-WinRT ($reader.LoadAsync($size)) ([uint32])
                        $bytes = New-Object byte[] $loaded
                        $reader.ReadBytes($bytes)
                        $b64 = [Convert]::ToBase64String($bytes)
                        $ct = [string]$stream.ContentType
                        if ([string]::IsNullOrWhiteSpace($ct) -or $ct -notmatch '^image/') {
                            $ct = 'image/png'
                        }
                        $script:LastArtworkUrl = "data:${ct};base64,$b64"
                    }
                    $stream.Dispose()
                }
            } catch {}
        }

        $startSec = [double]$timeline.StartTime.TotalSeconds
        $endSec = [double]$timeline.EndTime.TotalSeconds
        $posSec = [double]$timeline.Position.TotalSeconds
        $durSec = if ($endSec -gt $startSec) { $endSec - $startSec } else { $endSec }
        if ($startSec -gt 0 -and $posSec -ge $startSec) {
            $posSec = $posSec - $startSec
        }
        if ($status -eq 'Playing' -and $null -ne $timeline.LastUpdatedTime -and $timeline.LastUpdatedTime.Year -gt 2000) {
            try {
                $elapsed = ([DateTimeOffset]::UtcNow - $timeline.LastUpdatedTime).TotalSeconds
                if ($elapsed -gt 0 -and $elapsed -lt 36000) {
                    $posSec += $elapsed
                }
            } catch {}
        }
        if ($durSec -gt 0 -and $posSec -gt $durSec) { $posSec = $durSec }

        $isAvailable = (-not [string]::IsNullOrWhiteSpace($title)) -and ($status -ne 'Closed')
        $script:SmtcActiveFlag = ($status -eq 'Playing') -or $isAvailable

        Emit-Json @{
            type = 'smtc'
            available = $isAvailable
            playing = ($status -eq 'Playing')
            title = $title
            artist = $artist
            album = $album
            positionSec = [math]::Max(0, [math]::Round($posSec, 1))
            durationSec = [math]::Max(0, [math]::Round($durSec, 1))
            sourceApp = [string]$session.SourceAppUserModelId
            artworkUrl = $script:LastArtworkUrl
        }
    } catch {}
}

function Attach-SmtcSessionEvents {
    try {
        if ($null -eq $script:SmtcManager) { return }
        # Clean up previous session event subscriptions to prevent duplicates and memory growth
        Get-EventSubscriber | Where-Object { $_.SourceIdentifier -like 'AenzoriaSmtcSess_*' } | ForEach-Object {
            Unregister-Event -SubscriptionId $_.SubscriptionId -Force -ErrorAction SilentlyContinue
        }

        $sessions = $script:SmtcManager.GetSessions()
        if ($null -eq $sessions -or $sessions.Count -eq 0) {
            $curr = $script:SmtcManager.GetCurrentSession()
            if ($null -ne $curr) { $sessions = @($curr) }
        }
        $script:ActiveSmtcSession = Get-BestSmtcSession
        $idx = 0
        foreach ($sess in $sessions) {
            if ($null -eq $sess) { continue }
            $prefix = "AenzoriaSmtcSess_${idx}_"
            Register-ObjectEvent -InputObject $sess -EventName MediaPropertiesChanged -SourceIdentifier "${prefix}Media" -Action { Signal-Work 'smtc' } | Out-Null
            Register-ObjectEvent -InputObject $sess -EventName PlaybackInfoChanged -SourceIdentifier "${prefix}Playback" -Action { Signal-Work 'smtc' } | Out-Null
            Register-ObjectEvent -InputObject $sess -EventName TimelinePropertiesChanged -SourceIdentifier "${prefix}Timeline" -Action { Signal-Work 'smtc' } | Out-Null
            $idx++
        }
    } catch {}
}

# --- Brightness ---
function Get-BrightnessState {
    try {
        $b = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1
        if ($null -ne $b) {
            return @{ supported = $true; value = [int]$b.CurrentBrightness }
        }
    } catch {}
    return @{ supported = $false; value = 100 }
}

function Set-BrightnessValue([int]$val) {
    $clamped = [math]::Max(0, [math]::Min(100, $val))
    try {
        $m = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop | Select-Object -First 1
        if ($null -ne $m) {
            Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = [byte]$clamped } | Out-Null
            return $true
        }
    } catch {}
    return $false
}

# --- Wi-Fi ---
function Get-WifiState([bool]$includeScan = $false) {
    $enabled = $false
    $connected = $false
    $ssid = ''
    $signal = 0
    $ip = ''
    $adapterName = 'Wi-Fi'
    $networks = @()

    try {
        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
        foreach ($r in $radios) {
            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::WiFi) {
                $enabled = ($r.State -eq [Windows.Devices.Radios.RadioState]::On)
            }
        }
    } catch {}

    try {
        $raw = (& netsh.exe wlan show interfaces) -join "`n"
        if ($raw -match 'Name\s*:\s*(.+)' -or $raw -match 'Nombre\s*:\s*(.+)') {
            $adapterName = $Matches[1].Trim()
        }
        if ($raw -match 'State\s*:\s*connected' -or $raw -match 'Estado\s*:\s*conectado') {
            $connected = $true
            $enabled = $true
        }
        if ($raw -match '(?m)^\s*SSID\s*:\s*(.+)$') {
            $ssid = $Matches[1].Trim()
        }
        if ($raw -match '(?m)^\s*(?:Signal|Se[ñn]al)\s*:\s*(\d+)%') {
            $signal = [int]$Matches[1]
        }
    } catch {}

    try {
        $nics = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object {
            $_.OperationalStatus -eq 'Up' -and ($_.NetworkInterfaceType -eq 'Wireless80211' -or $_.NetworkInterfaceType -eq 'Ethernet')
        }
        foreach ($nic in $nics) {
            $props = $nic.GetIPProperties()
            foreach ($ua in $props.UnicastAddresses) {
                if ($ua.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork) {
                    $ip = $ua.Address.IPAddressToString
                    break
                }
            }
            if ($ip) { break }
        }
    } catch {}

    if ($includeScan -and $enabled) {
        try {
            $scanRaw = (& netsh.exe wlan show networks mode=bssid)
            $curSsid = ''
            $curSig = 0
            $seen = @{}
            foreach ($line in $scanRaw) {
                if ($line -match '^SSID\s+\d+\s*:\s*(.*)$') {
                    if ($curSsid -and (-not $seen.ContainsKey($curSsid))) {
                        $seen[$curSsid] = $true
                        $networks += @{ ssid = $curSsid; signal = $curSig; connected = ($curSsid -eq $ssid) }
                    }
                    $curSsid = $Matches[1].Trim()
                    $curSig = 0
                } elseif ($line -match '(?:Signal|Se[ñn]al)\s*:\s*(\d+)%') {
                    if ($curSig -eq 0) { $curSig = [int]$Matches[1] }
                }
            }
            if ($curSsid -and (-not $seen.ContainsKey($curSsid))) {
                $networks += @{ ssid = $curSsid; signal = $curSig; connected = ($curSsid -eq $ssid) }
            }
        } catch {}
    }

    return @{
        enabled = $enabled
        connected = $connected
        ssid = $ssid
        signal = $signal
        ip = $ip
        adapterName = $adapterName
        networks = $networks
    }
}

# --- Bluetooth ---
function Get-BluetoothState {
    $enabled = $false
    $supported = $false
    $devices = @()

    try {
        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
        foreach ($r in $radios) {
            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::Bluetooth) {
                $supported = $true
                $enabled = ($r.State -eq [Windows.Devices.Radios.RadioState]::On)
            }
        }
    } catch {}

    try {
        $pnp = Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue | Where-Object {
            $_.FriendlyName -and
            $_.FriendlyName -notmatch 'Radio|Adapter|Enumerator|Transport|Protocol|Service|Microsoft Bluetooth' -and
            $_.InstanceId -match '^BTHENUM\\'
        }
        $seen = @{}
        foreach ($dev in $pnp) {
            $name = $dev.FriendlyName.Trim()
            if ($seen.ContainsKey($name)) { continue }
            $seen[$name] = $true

            $connected = ($dev.Status -eq 'OK')
            $battery = $null
            try {
                $batProp = Get-PnpDeviceProperty -InstanceId $dev.InstanceId -KeyName '{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2' -ErrorAction SilentlyContinue
                if ($null -ne $batProp -and $null -ne $batProp.Data) {
                    $battery = [int]$batProp.Data
                }
            } catch {}

            $devices += @{
                id = [string]$dev.InstanceId
                name = $name
                connected = $connected
                battery = $battery
            }
        }
    } catch {}

    return @{
        supported = $supported
        enabled = $enabled
        devices = $devices
    }
}

# --- LAN / Ethernet ---
function Get-LanState {
    $connected = $false
    $adapterName = 'Ethernet'
    $ip = ''
    $speedMbps = 0

    try {
        $ethNics = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object {
            $_.OperationalStatus -eq 'Up' -and
            $_.NetworkInterfaceType -ne 'Loopback' -and
            $_.NetworkInterfaceType -ne 'Tunnel' -and
            $_.NetworkInterfaceType -ne 'Wireless80211' -and
            ($_.NetworkInterfaceType -match 'Ethernet' -or $_.Name -match 'Ethernet|LAN|Realtek|Intel|Killer') -and
            $_.Name -notmatch 'vEthernet|WSL|Hyper-V|VirtualBox|VMware|Loopback|Bluetooth'
        }
        if (-not $ethNics) {
            $ethNics = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object {
                $_.OperationalStatus -eq 'Up' -and $_.NetworkInterfaceType -eq 'Ethernet'
            }
        }
        foreach ($nic in $ethNics) {
            $props = $nic.GetIPProperties()
            foreach ($ua in $props.UnicastAddresses) {
                if ($ua.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $ua.Address.IPAddressToString -notlike '169.254.*') {
                    $connected = $true
                    $adapterName = [string]$nic.Name
                    $ip = $ua.Address.IPAddressToString
                    $speedMbps = [int][math]::Round($nic.Speed / 1000000)
                    break
                }
            }
            if ($connected) { break }
        }
    } catch {}

    return @{
        connected = $connected
        adapterName = $adapterName
        ip = $ip
        speedMbps = $speedMbps
    }
}

# --- Power & Battery ---
function Get-PowerState {
    $hasBattery = $false
    $percent = 100
    $charging = $true
    $remainingSec = -1

    try {
        $ps = [System.Windows.Forms.SystemInformation]::PowerStatus
        $hasBattery = ($ps.BatteryChargeStatus -ne [System.Windows.Forms.BatteryChargeStatus]::NoSystemBattery)
        $rawPct = [int][math]::Round($ps.BatteryLifePercent * 100)
        if ($rawPct -ge 0 -and $rawPct -le 100) { $percent = $rawPct }
        $charging = ($ps.PowerLineStatus -eq [System.Windows.Forms.PowerLineStatus]::Online)
        $remainingSec = [int]$ps.BatteryLifeRemaining
    } catch {}

    return @{
        hasBattery = $hasBattery
        percent = $percent
        charging = $charging
        remainingSec = $remainingSec
    }
}

function Emit-AudioState {
    try {
        $vol = [AenzoriaAudio.AudioController]::GetVolume()
        $muted = [AenzoriaAudio.AudioController]::GetMute()
        Emit-Json @{ type = 'audio'; volume = $vol; muted = $muted }
    } catch {}
}

$script:LastPowerKey = ''

function Emit-SystemSnapshot([bool]$includeWifiScan = $false) {
    $br = Get-BrightnessState
    $wifi = Get-WifiState $includeWifiScan
    $lan = Get-LanState
    $bt = Get-BluetoothState
    $pwr = Get-PowerState
    $script:LastPowerKey = "$($pwr.hasBattery)|$($pwr.percent)|$($pwr.charging)"
    Emit-Json @{
        type = 'system'
        brightness = $br
        wifi = $wifi
        lan = $lan
        bluetooth = $bt
        power = $pwr
    }
}

# Register OS Event Listeners (Event-Driven, ~0% idle CPU)
try {
    $script:SmtcManager = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    Register-ObjectEvent -InputObject $script:SmtcManager -EventName SessionsChanged -Action { Signal-Work 'smtc-reattach' } | Out-Null
    Register-ObjectEvent -InputObject $script:SmtcManager -EventName CurrentSessionChanged -Action { Signal-Work 'smtc-reattach' } | Out-Null
    Attach-SmtcSessionEvents
} catch {}

try {
    [AenzoriaAudio.AudioController]::RegisterCallback({
        param($pct, $muted)
        Emit-Json @{ type = 'audio'; volume = $pct; muted = $muted }
    })
} catch {}

try {
    $brWatcher = New-Object System.Management.ManagementEventWatcher('root\WMI', 'SELECT * FROM WmiMonitorBrightnessEvent')
    Register-ObjectEvent -InputObject $brWatcher -EventName EventArrived -Action { Signal-Work 'system' } | Out-Null
    $brWatcher.Start()
} catch {}

try {
    Register-ObjectEvent -InputObject ([System.Net.NetworkInformation.NetworkChange]) -EventName NetworkAvailabilityChanged -Action { Signal-Work 'system' } | Out-Null
    Register-ObjectEvent -InputObject ([System.Net.NetworkInformation.NetworkChange]) -EventName NetworkAddressChanged -Action { Signal-Work 'system' } | Out-Null
} catch {}

try {
    $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
    foreach ($r in $radios) {
        Register-ObjectEvent -InputObject $r -EventName StateChanged -Action { Signal-Work 'system' } | Out-Null
    }
} catch {}

try {
    Register-ObjectEvent -InputObject ([Microsoft.Win32.SystemEvents]) -EventName PowerModeChanged -Action { Signal-Work 'system' } | Out-Null
} catch {}

# Initial snapshot
Emit-AudioState
Emit-SmtcState
Emit-SystemSnapshot $false

# Stdin command reader background runspace -> pushes commands to concurrent queue & wakes main WaitHandle
$script:CmdQueue = New-Object 'System.Collections.Concurrent.ConcurrentQueue[string]'
$rs = [RunspaceFactory]::CreateRunspace()
$rs.Open()
$psReader = [PowerShell]::Create()
$psReader.Runspace = $rs
$null = $psReader.AddScript({
    param($queue, $wake)
    while ($true) {
        $line = [Console]::In.ReadLine()
        if ($null -eq $line) {
            $queue.Enqueue('{"cmd":"__exit"}')
            $null = $wake.Set()
            break
        }
        if ($line.Trim()) {
            $queue.Enqueue($line)
            $null = $wake.Set()
        }
    }
}).AddArgument($script:CmdQueue).AddArgument($script:WakeEvent)
$null = $psReader.BeginInvoke()

# Main Event-Driven Loop (blocks on kernel AutoResetEvent; 1.8s sync while media active, 30s idle otherwise)
while ($true) {
    $waitMs = if ($script:SmtcActiveFlag) { 1800 } else { 30000 }
    $signaled = $script:WakeEvent.WaitOne($waitMs)
    if (-not $signaled) {
        if ($script:SmtcActiveFlag) {
            Emit-SmtcState
        }
        if (([DateTime]::UtcNow - $script:LastPowerPollAt).TotalSeconds -ge 28) {
            $script:LastPowerPollAt = [DateTime]::UtcNow
            $curPwr = Get-PowerState
            $curKey = "$($curPwr.hasBattery)|$($curPwr.percent)|$($curPwr.charging)"
            if ($curKey -ne $script:LastPowerKey) {
                Signal-Work 'system'
            }
        }
    }

    $line = $null
    while ($script:CmdQueue.TryDequeue([ref]$line)) {
        try {
            $req = $line | ConvertFrom-Json
            $cmd = [string]$req.cmd
            if ($cmd -eq '__exit') { exit 0 }

            switch ($cmd) {
                'setVolume' {
                    $v = [math]::Max(0, [math]::Min(100, [int]$req.value))
                    [AenzoriaAudio.AudioController]::SetVolume($v)
                    Emit-AudioState
                }
                'toggleMute' {
                    $cur = [AenzoriaAudio.AudioController]::GetMute()
                    $target = if ($null -ne $req.value) { [bool]$req.value } else { -not $cur }
                    [AenzoriaAudio.AudioController]::SetMute($target)
                    Emit-AudioState
                }
                'setBrightness' {
                    $v = [math]::Max(0, [math]::Min(100, [int]$req.value))
                    $null = Set-BrightnessValue $v
                    Emit-SystemSnapshot $false
                }
                'smtc' {
                    $sub = [string]$req.action
                    if ($null -ne $script:SmtcManager -and $sub -ne 'refresh') {
                        $s = Get-BestSmtcSession
                        if ($null -ne $s) {
                            try {
                                if ($sub -eq 'playPause') {
                                    $null = Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool])
                                } elseif ($sub -eq 'play') {
                                    $ok = Await-WinRT ($s.TryPlayAsync()) ([bool])
                                    if (-not $ok) {
                                        $pbNow = $s.GetPlaybackInfo()
                                        if ([string]$pbNow.PlaybackStatus -ne 'Playing') {
                                            $null = Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool])
                                        }
                                    }
                                } elseif ($sub -eq 'pause') {
                                    $ok = Await-WinRT ($s.TryPauseAsync()) ([bool])
                                    if (-not $ok) {
                                        $pbNow = $s.GetPlaybackInfo()
                                        if ([string]$pbNow.PlaybackStatus -eq 'Playing') {
                                            $null = Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool])
                                        }
                                    }
                                } elseif ($sub -eq 'next') {
                                    $null = Await-WinRT ($s.TrySkipNextAsync()) ([bool])
                                } elseif ($sub -eq 'prev') {
                                    $null = Await-WinRT ($s.TrySkipPreviousAsync()) ([bool])
                                } elseif ($sub -eq 'seek') {
                                    $timelineNow = $s.GetTimelineProperties()
                                    $baseSec = if ($timelineNow.StartTime.TotalSeconds -gt 0) { [double]$timelineNow.StartTime.TotalSeconds } else { 0 }
                                    $ticks = [int64](($baseSec + [math]::Max(0, [double]$req.value)) * 10000000)
                                    $null = Await-WinRT ($s.TryChangePlaybackPositionAsync($ticks)) ([bool])
                                } elseif ($sub -eq 'shuffle') {
                                    $null = Await-WinRT ($s.TryChangeShuffleActiveAsync([bool]$req.value)) ([bool])
                                } elseif ($sub -eq 'repeat') {
                                    $mode = if ([bool]$req.value) { [Windows.Media.MediaPlaybackAutoRepeatMode]::Track } else { [Windows.Media.MediaPlaybackAutoRepeatMode]::None }
                                    $null = Await-WinRT ($s.TryChangeAutoRepeatModeAsync($mode)) ([bool])
                                }
                            } catch {}
                        }
                        Start-Sleep -Milliseconds 180
                    }
                    Attach-SmtcSessionEvents
                    Emit-SmtcState
                }
                'toggleWifi' {
                    $targetOn = [bool]$req.value
                    $toggled = $false
                    try {
                        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
                        foreach ($r in $radios) {
                            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::WiFi) {
                                $state = if ($targetOn) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
                                $null = Await-WinRT ($r.SetStateAsync($state)) ([Windows.Devices.Radios.RadioAccessStatus])
                                $toggled = $true
                            }
                        }
                    } catch {}
                    Start-Sleep -Milliseconds 350
                    Emit-SystemSnapshot $false
                }
                'scanWifi' {
                    Emit-SystemSnapshot $true
                }
                'connectWifi' {
                    $ssid = [string]$req.ssid
                    if ($ssid -match '^[a-zA-Z0-9 _\-\.\(\)\[\]]{1,64}$') {
                        & netsh.exe wlan connect "name=$ssid" | Out-Null
                        Start-Sleep -Milliseconds 600
                    }
                    Emit-SystemSnapshot $true
                }
                'toggleBluetooth' {
                    $targetOn = [bool]$req.value
                    try {
                        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
                        foreach ($r in $radios) {
                            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::Bluetooth) {
                                $state = if ($targetOn) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
                                $null = Await-WinRT ($r.SetStateAsync($state)) ([Windows.Devices.Radios.RadioAccessStatus])
                            }
                        }
                    } catch {}
                    Start-Sleep -Milliseconds 350
                    Emit-SystemSnapshot $false
                }
                'toggleBluetoothDevice' {
                    $devId = [string]$req.id
                    $connect = [bool]$req.connect
                    if ($devId -match '^BTHENUM\\[A-Za-z0-9_\\&-]+$') {
                        try {
                            if ($connect) {
                                Enable-PnpDevice -InstanceId $devId -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
                            } else {
                                Disable-PnpDevice -InstanceId $devId -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
                            }
                        } catch {}
                    }
                    Start-Sleep -Milliseconds 400
                    Emit-SystemSnapshot $false
                }
                'refreshSystem' {
                    Emit-AudioState
                    Emit-SmtcState
                    Emit-SystemSnapshot ([bool]$req.scanWifi)
                }
            }
        } catch {}
    }

    $dummy = $false
    if ($script:PendingFlags.TryRemove('smtc-reattach', [ref]$dummy)) {
        Attach-SmtcSessionEvents
        Emit-SmtcState
    }
    if ($script:PendingFlags.TryRemove('smtc', [ref]$dummy)) {
        Emit-SmtcState
    }
    if ($script:PendingFlags.TryRemove('system', [ref]$dummy)) {
        Emit-SystemSnapshot $false
    }
}

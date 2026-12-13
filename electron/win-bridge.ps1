$ErrorActionPreference = 'SilentlyContinue'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = $utf8NoBom
[Console]::InputEncoding = $utf8NoBom

Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Management
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

try { $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Radios.Radio, Windows.Devices.Radios, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Radios.RadioKind, Windows.Devices.Radios, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Radios.RadioState, Windows.Devices.Radios, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Enumeration.DeviceInformation, Windows.Devices.Enumeration, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Enumeration.DeviceInformationCollection, Windows.Devices.Enumeration, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Bluetooth.BluetoothDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Bluetooth.BluetoothLEDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Bluetooth.BluetoothConnectionStatus, Windows.Devices.Bluetooth, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Bluetooth.BluetoothCacheMode, Windows.Devices.Bluetooth, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Bluetooth.Rfcomm.RfcommDeviceServicesResult, Windows.Devices.Bluetooth.Rfcomm, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Bluetooth.GenericAttributeProfile.GattDeviceServicesResult, Windows.Devices.Bluetooth.GenericAttributeProfile, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Devices.Power.Battery, Windows.Devices.Power, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.System.Power.PowerManager, Windows.System.Power, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.System.Power.EnergySaverStatus, Windows.System.Power, ContentType = WindowsRuntime] } catch {}
try { $null = [Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType = WindowsRuntime] } catch {}

Add-Type -ReferencedAssemblies @('System.Windows.Forms', 'System.Drawing') -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;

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
        int OpenPropertyStore(uint stgmAccess, out IntPtr ppProperties);
        int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
        int GetState(out uint pdwState);
    }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IMMDeviceEnumerator {
        int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
        int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    public class MMDeviceEnumeratorComObject { }

    [Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPolicyConfig {
        int GetMixFormat([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, out IntPtr ppFormat);
        int GetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, [MarshalAs(UnmanagedType.Bool)] bool bDefault, out IntPtr ppFormat);
        int ResetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName);
        int SetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, IntPtr pEndpointFormat, IntPtr mixFormat);
        int GetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, [MarshalAs(UnmanagedType.Bool)] bool bDefault, out long pmftDefaultPeriod, out long pmftMinimumPeriod);
        int SetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, ref long pmftPeriod);
        int GetShareMode([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, out IntPtr pMode);
        int SetShareMode([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, IntPtr mode);
        int GetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, [MarshalAs(UnmanagedType.Bool)] bool bFxStore, IntPtr key, IntPtr pv);
        int SetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, [MarshalAs(UnmanagedType.Bool)] bool bFxStore, IntPtr key, IntPtr pv);
        int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string wszDeviceId, int eRole);
        int SetEndpointVisibility([MarshalAs(UnmanagedType.LPWStr)] string wszDeviceId, [MarshalAs(UnmanagedType.Bool)] bool bVisible);
    }

    [ComImport, Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")]
    public class PolicyConfigClientComObject { }

    public class VolumeCallback : IAudioEndpointVolumeCallback {
        private readonly System.Threading.AutoResetEvent _wake;
        private readonly Action _markDirty;
        public VolumeCallback(System.Threading.AutoResetEvent wake, Action markDirty) {
            _wake = wake;
            _markDirty = markDirty;
        }
        public int OnNotify(IntPtr pNotifyData) {
            if (_markDirty != null) _markDirty();
            try {
                if (_wake != null) _wake.Set();
            } catch {}
            return 0;
        }
    }

    public static class AudioController {
        private static IAudioEndpointVolume _vol;
        private static string _deviceId = "";
        private static VolumeCallback _cb;
        private static System.Threading.AutoResetEvent _wakeRef;
        private static volatile bool _audioDirty = false;

        private static void ReleaseEndpoint() {
            if (_vol != null) {
                try {
                    if (_cb != null) _vol.UnregisterControlChangeNotify(_cb);
                } catch {}
                try {
                    Marshal.ReleaseComObject(_vol);
                } catch {}
                _vol = null;
            }
            _deviceId = "";
        }

        private static IAudioEndpointVolume EnsureEndpoint(bool checkDefaultChanged) {
            if (_vol != null && !checkDefaultChanged) return _vol;
            var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
            IMMDevice dev = null;
            try {
                try {
                    enumerator.GetDefaultAudioEndpoint(0, 1, out dev); // eRender = 0, eMultimedia = 1
                } catch {
                    dev = null;
                }
                if (dev == null) {
                    try {
                        enumerator.GetDefaultAudioEndpoint(0, 0, out dev); // fallback eConsole = 0
                    } catch {
                        dev = null;
                    }
                }
                if (dev == null) {
                    ReleaseEndpoint();
                    return null;
                }
                string id = "";
                try { dev.GetId(out id); } catch { id = ""; }
                if (_vol != null && !string.IsNullOrEmpty(_deviceId) && _deviceId == id) {
                    return _vol;
                }
                ReleaseEndpoint();
                Guid iid = typeof(IAudioEndpointVolume).GUID;
                object obj;
                dev.Activate(ref iid, 23, IntPtr.Zero, out obj);
                _vol = (IAudioEndpointVolume)obj;
                _deviceId = id ?? "";
                if (_wakeRef != null) {
                    if (_cb == null) _cb = new VolumeCallback(_wakeRef, delegate { _audioDirty = true; });
                    try { _vol.RegisterControlChangeNotify(_cb); } catch {}
                }
                _audioDirty = true;
                return _vol;
            } finally {
                if (dev != null) {
                    try { Marshal.ReleaseComObject(dev); } catch {}
                }
                if (enumerator != null) {
                    try { Marshal.ReleaseComObject(enumerator); } catch {}
                }
            }
        }

        public static void RegisterCallback(System.Threading.AutoResetEvent wake) {
            _wakeRef = wake;
            var v = EnsureEndpoint(true);
            if (v != null && _cb == null) {
                _cb = new VolumeCallback(wake, delegate { _audioDirty = true; });
                v.RegisterControlChangeNotify(_cb);
            }
        }

        public static void SyncDefaultDevice() {
            try { EnsureEndpoint(true); } catch {}
        }

        public static string GetDefaultDeviceId() {
            try {
                EnsureEndpoint(true);
                return _deviceId ?? "";
            } catch {
                return _deviceId ?? "";
            }
        }

        public static bool SetDefaultDevice(string pnpOrMmId) {
            if (string.IsNullOrWhiteSpace(pnpOrMmId)) return false;
            string mmId = pnpOrMmId.Trim();
            const string prefix = @"SWD\MMDEVAPI\";
            int idx = mmId.IndexOf(prefix, StringComparison.OrdinalIgnoreCase);
            if (idx >= 0) {
                mmId = mmId.Substring(idx + prefix.Length);
            }
            if (string.IsNullOrWhiteSpace(mmId)) return false;
            IPolicyConfig policy = null;
            try {
                policy = (IPolicyConfig)(new PolicyConfigClientComObject());
                policy.SetDefaultEndpoint(mmId, 0); // eConsole
                policy.SetDefaultEndpoint(mmId, 1); // eMultimedia
                policy.SetDefaultEndpoint(mmId, 2); // eCommunications
                ReleaseEndpoint();
                EnsureEndpoint(true);
                return true;
            } catch {
                return false;
            } finally {
                if (policy != null) {
                    try { Marshal.ReleaseComObject(policy); } catch {}
                }
            }
        }

        public static bool ConsumeDirty() {
            if (!_audioDirty) return false;
            _audioDirty = false;
            return true;
        }

        public static int GetVolume() {
            try {
                var v = EnsureEndpoint(false);
                if (v == null) return -1;
                float scalar;
                v.GetMasterVolumeLevelScalar(out scalar);
                return Math.Max(0, Math.Min(100, (int)Math.Round(scalar * 100.0)));
            } catch {
                try {
                    ReleaseEndpoint();
                    var v = EnsureEndpoint(true);
                    if (v == null) return -1;
                    float scalar;
                    v.GetMasterVolumeLevelScalar(out scalar);
                    return Math.Max(0, Math.Min(100, (int)Math.Round(scalar * 100.0)));
                } catch {
                    return -1;
                }
            }
        }

        public static bool GetMute() {
            try {
                var v = EnsureEndpoint(false);
                if (v == null) return false;
                bool m;
                v.GetMute(out m);
                return m;
            } catch {
                try {
                    ReleaseEndpoint();
                    var v = EnsureEndpoint(true);
                    if (v == null) return false;
                    bool m;
                    v.GetMute(out m);
                    return m;
                } catch {
                    return false;
                }
            }
        }

        public static void SetVolume(int percent) {
            int clamped = Math.Max(0, Math.Min(100, percent));
            float scalar = clamped / 100.0f;
            Guid g = Guid.Empty;
            try {
                var v = EnsureEndpoint(true);
                if (v == null) return;
                v.SetMasterVolumeLevelScalar(scalar, ref g);
                if (clamped > 0) {
                    bool curMuted = false;
                    try { v.GetMute(out curMuted); } catch {}
                    if (curMuted) {
                        try { v.SetMute(false, ref g); } catch {}
                    }
                }
            } catch {
                try {
                    ReleaseEndpoint();
                    var v = EnsureEndpoint(true);
                    if (v == null) return;
                    v.SetMasterVolumeLevelScalar(scalar, ref g);
                    if (clamped > 0) {
                        try { v.SetMute(false, ref g); } catch {}
                    }
                } catch {}
            }
        }

        public static void SetMute(bool muted) {
            Guid g = Guid.Empty;
            try {
                var v = EnsureEndpoint(true);
                if (v == null) return;
                v.SetMute(muted, ref g);
            } catch {
                try {
                    ReleaseEndpoint();
                    var v = EnsureEndpoint(true);
                    if (v == null) return;
                    v.SetMute(muted, ref g);
                } catch {}
            }
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct KEYBDINPUT {
            public ushort wVk;
            public ushort wScan;
            public uint dwFlags;
            public uint time;
            public UIntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Explicit)]
        private struct INPUTUNION {
            [FieldOffset(0)] public KEYBDINPUT ki;
            [FieldOffset(0)] public long padding0;
            [FieldOffset(8)] public long padding1;
            [FieldOffset(16)] public long padding2;
            [FieldOffset(24)] public long padding3;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct INPUT {
            public uint type;
            public INPUTUNION U;
        }

        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

        [DllImport("user32.dll")]
        private static extern uint MapVirtualKey(uint uCode, uint uMapType);

        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);

        public static void SendMediaKey(byte vk) {
            byte scan = (byte)(MapVirtualKey(vk, 0) & 0xFF);
            try {
                INPUT[] inputs = new INPUT[2];
                inputs[0].type = 1; // INPUT_KEYBOARD
                inputs[0].U.ki.wVk = vk;
                inputs[0].U.ki.wScan = scan;
                inputs[0].U.ki.dwFlags = 0x0001; // KEYEVENTF_EXTENDEDKEY
                inputs[1].type = 1;
                inputs[1].U.ki.wVk = vk;
                inputs[1].U.ki.wScan = scan;
                inputs[1].U.ki.dwFlags = 0x0003; // KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP
                uint sent = SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT)));
                if (sent > 0) return;
            } catch {}
            keybd_event(vk, scan, 0x0001, UIntPtr.Zero);
            System.Threading.Thread.Sleep(22);
            keybd_event(vk, scan, 0x0003, UIntPtr.Zero);
        }

        public static bool SendAppCommand(string procHint, int appCommandId) {
            string hint = (procHint ?? "").Trim().ToLowerInvariant();
            if (string.IsNullOrEmpty(hint)) return false;
            IntPtr lParam = new IntPtr(appCommandId << 16);
            bool sentAny = false;
            try {
                EnumWindows((hWnd, _) => {
                    if (!IsWindowVisible(hWnd)) return true;
                    uint pid = 0;
                    GetWindowThreadProcessId(hWnd, out pid);
                    if (pid == 0) return true;
                    Process proc = null;
                    try {
                        proc = Process.GetProcessById((int)pid);
                        string name = (proc != null && proc.ProcessName != null) ? proc.ProcessName.ToLowerInvariant() : "";
                        if (!string.IsNullOrEmpty(name) && (name.Contains(hint) || hint.Contains(name))) {
                            IntPtr res;
                            IntPtr ok = SendMessageTimeout(hWnd, 0x0319, hWnd, lParam, 0x0002, 160, out res);
                            if (ok != IntPtr.Zero) {
                                sentAny = true;
                            }
                        }
                    } catch {
                    } finally {
                        if (proc != null) {
                            try { proc.Dispose(); } catch {}
                        }
                    }
                    return true;
                }, IntPtr.Zero);
            } catch {}
            return sentAny;
        }
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    public struct PHYSICAL_MONITOR {
        public IntPtr hPhysicalMonitor;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string szPhysicalMonitorDescription;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RAMP {
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 256)]
        public ushort[] Red;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 256)]
        public ushort[] Green;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 256)]
        public ushort[] Blue;
    }

    public static class MonitorController {
        private delegate bool MonitorEnumProc(IntPtr hMonitor, IntPtr hdcMonitor, IntPtr lprcMonitor, IntPtr dwData);

        [DllImport("user32.dll")]
        private static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr lprcClip, MonitorEnumProc lpfnEnum, IntPtr dwData);

        [DllImport("dxva2.dll", SetLastError = true)]
        private static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr hMonitor, ref uint pdwNumberOfPhysicalMonitors);

        [DllImport("dxva2.dll", SetLastError = true)]
        private static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr hMonitor, uint dwPhysicalMonitorArraySize, [Out] PHYSICAL_MONITOR[] pPhysicalMonitorArray);

        [DllImport("dxva2.dll", SetLastError = true)]
        private static extern bool DestroyPhysicalMonitors(uint dwPhysicalMonitorArraySize, PHYSICAL_MONITOR[] pPhysicalMonitorArray);

        [DllImport("dxva2.dll", SetLastError = true)]
        private static extern bool GetMonitorBrightness(IntPtr hMonitor, out uint pdwMinimumBrightness, out uint pdwCurrentBrightness, out uint pdwMaximumBrightness);

        [DllImport("dxva2.dll", SetLastError = true)]
        private static extern bool SetMonitorBrightness(IntPtr hMonitor, uint dwNewBrightness);

        [DllImport("user32.dll")]
        private static extern IntPtr GetDC(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

        [DllImport("gdi32.dll")]
        private static extern bool SetDeviceGammaRamp(IntPtr hDC, ref RAMP lpRamp);

        private static int _gammaPercent = 100;

        public static int GetDdcBrightness() {
            int result = -1;
            try {
                EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr hMon, IntPtr hdc, IntPtr rect, IntPtr data) {
                    uint count = 0;
                    if (GetNumberOfPhysicalMonitorsFromHMONITOR(hMon, ref count) && count > 0) {
                        var arr = new PHYSICAL_MONITOR[count];
                        if (GetPhysicalMonitorsFromHMONITOR(hMon, count, arr)) {
                            uint minB = 0, curB = 0, maxB = 0;
                            if (GetMonitorBrightness(arr[0].hPhysicalMonitor, out minB, out curB, out maxB) && maxB > minB) {
                                result = (int)Math.Round(((double)(curB - minB) / (double)(maxB - minB)) * 100.0);
                            }
                            DestroyPhysicalMonitors(count, arr);
                        }
                    }
                    return result < 0;
                }, IntPtr.Zero);
            } catch {}
            return result;
        }

        public static bool SetDdcBrightness(int percent) {
            bool okAny = false;
            int clamped = Math.Max(0, Math.Min(100, percent));
            try {
                EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, delegate(IntPtr hMon, IntPtr hdc, IntPtr rect, IntPtr data) {
                    uint count = 0;
                    if (GetNumberOfPhysicalMonitorsFromHMONITOR(hMon, ref count) && count > 0) {
                        var arr = new PHYSICAL_MONITOR[count];
                        if (GetPhysicalMonitorsFromHMONITOR(hMon, count, arr)) {
                            for (int i = 0; i < arr.Length; i++) {
                                uint minB = 0, curB = 0, maxB = 100;
                                if (GetMonitorBrightness(arr[i].hPhysicalMonitor, out minB, out curB, out maxB) && maxB >= minB) {
                                    uint target = minB + (uint)Math.Round((clamped / 100.0) * (maxB - minB));
                                    if (SetMonitorBrightness(arr[i].hPhysicalMonitor, target)) {
                                        okAny = true;
                                    }
                                }
                            }
                            DestroyPhysicalMonitors(count, arr);
                        }
                    }
                    return true;
                }, IntPtr.Zero);
            } catch {}
            return okAny;
        }

        public static int GetGammaBrightness() {
            return _gammaPercent;
        }

        public static bool SetGammaBrightness(int percent) {
            int clamped = Math.Max(25, Math.Min(100, percent));
            _gammaPercent = clamped;
            double factor = clamped / 100.0;
            try {
                var ramp = new RAMP();
                ramp.Red = new ushort[256];
                ramp.Green = new ushort[256];
                ramp.Blue = new ushort[256];
                for (int i = 0; i < 256; i++) {
                    int val = (int)Math.Round(i * 256.0 * factor);
                    if (val > 65535) val = 65535;
                    ushort u = (ushort)val;
                    ramp.Red[i] = u;
                    ramp.Green[i] = u;
                    ramp.Blue[i] = u;
                }
                IntPtr hdc = GetDC(IntPtr.Zero);
                bool ok = false;
                if (hdc != IntPtr.Zero) {
                    ok = SetDeviceGammaRamp(hdc, ref ramp);
                    ReleaseDC(IntPtr.Zero, hdc);
                }
                return ok;
            } catch {
                return false;
            }
        }
    }

    public static class MemoryHelper {
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool SetProcessWorkingSetSize(IntPtr hProcess, IntPtr dwMinimumWorkingSetSize, IntPtr dwMaximumWorkingSetSize);

        public static void TrimMemory() {
            try {
                GC.Collect();
                GC.WaitForPendingFinalizers();
                SetProcessWorkingSetSize(System.Diagnostics.Process.GetCurrentProcess().Handle, new IntPtr(-1), new IntPtr(-1));
            } catch {}
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct SYSTEM_POWER_STATUS {
        public byte ACLineStatus;
        public byte BatteryFlag;
        public byte BatteryLifePercent;
        public byte SystemStatusFlag;
        public uint BatteryLifeTime;
        public uint BatteryFullLifeTime;
    }

    public static class PowerController {
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool GetSystemPowerStatus(out SYSTEM_POWER_STATUS lpSystemPowerStatus);

        [DllImport("powrprof.dll")]
        private static extern uint PowerGetActualOverlayScheme(out Guid ActualOverlayGuid);

        [DllImport("powrprof.dll")]
        private static extern uint PowerGetActiveScheme(IntPtr UserRootPowerKey, out IntPtr ActivePolicyGuid);

        [DllImport("kernel32.dll")]
        private static extern IntPtr LocalFree(IntPtr hMem);

        public static string GetFastPowerSummary() {
            try {
                SYSTEM_POWER_STATUS sps;
                if (!GetSystemPowerStatus(out sps)) return "0|100|0|0|-1";
                int hasBat = ((sps.BatteryFlag & 128) == 0 && sps.BatteryFlag != 255) || (sps.BatteryLifePercent <= 100) ? 1 : 0;
                int pct = sps.BatteryLifePercent <= 100 ? (int)sps.BatteryLifePercent : 100;
                int ac = sps.ACLineStatus == 1 ? 1 : 0;
                int saver = sps.SystemStatusFlag == 1 ? 1 : 0;
                int life = (sps.BatteryLifeTime != 0xFFFFFFFF && sps.BatteryLifeTime < 864000) ? (int)sps.BatteryLifeTime : -1;
                return hasBat + "|" + pct + "|" + ac + "|" + saver + "|" + life + "|" + sps.BatteryFlag;
            } catch {
                return "0|100|0|0|-1|0";
            }
        }

        public static string GetActivePowerModeLabel() {
            try {
                Guid overlay = Guid.Empty;
                if (PowerGetActualOverlayScheme(out overlay) == 0 && overlay != Guid.Empty) {
                    string og = overlay.ToString("D").ToLowerInvariant();
                    if (og == "961cc777-2547-4f9d-8174-7d86181b8a7a" || og == "3af9b8d9-7c97-431d-ad78-34a8bfea439f") return "Eficiencia energética";
                    if (og == "ded574b5-45a0-4f42-8737-46345c09c238") return "Mejor rendimiento";
                    if (og == "381b4222-f694-41f0-9685-ff5bb260df2e") return "Equilibrado";
                }
            } catch {}

            try {
                IntPtr ptr = IntPtr.Zero;
                if (PowerGetActiveScheme(IntPtr.Zero, out ptr) == 0 && ptr != IntPtr.Zero) {
                    try {
                        Guid scheme = (Guid)Marshal.PtrToStructure(ptr, typeof(Guid));
                        string sg = scheme.ToString("D").ToLowerInvariant();
                        if (sg == "381b4222-f694-41f0-9685-ff5bb260df2e") return "Equilibrado";
                        if (sg == "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c" || sg == "e9a42b02-d5df-448d-aa00-03f14749eb61") return "Mejor rendimiento";
                        if (sg == "a1841308-3541-4fab-bc81-f71556f20b4a") return "Eficiencia energética";
                    } finally {
                        LocalFree(ptr);
                    }
                }
            } catch {}
            return "";
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    public static class WindowContextHelper {
        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        private static extern IntPtr GetKeyboardLayout(uint idThread);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

        [DllImport("user32.dll")]
        private static extern bool IsZoomed(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

        [DllImport("kernel32.dll")]
        private static extern uint GetCurrentThreadId();

        [DllImport("user32.dll")]
        private static extern bool LockWorkStation();

        [DllImport("user32.dll")]
        private static extern short GetAsyncKeyState(int vKey);

        private static IntPtr _lastHwnd = IntPtr.Zero;
        private static string _lastProcName = "";
        private static bool _lastChromeFocused = false;
        private static bool _lastFullscreen = false;
        private static bool _lastMaximized = false;
        private static bool _leftWasDown = false;
        private static bool _rightWasDown = false;

        public static int GetMouseButtonsMask() {
            int m = 0;
            try {
                short sL = GetAsyncKeyState(0x01);
                bool lDown = (sL & 0x8000) != 0;
                if ((lDown && !_leftWasDown) || (!lDown && !_leftWasDown && (sL & 0x0001) != 0)) {
                    m |= 1;
                }
                _leftWasDown = lDown;

                short sR = GetAsyncKeyState(0x02);
                bool rDown = (sR & 0x8000) != 0;
                if ((rDown && !_rightWasDown) || (!rDown && !_rightWasDown && (sR & 0x0001) != 0)) {
                    m |= 2;
                }
                _rightWasDown = rDown;
            } catch {}
            return m;
        }

        public static string GetInputContext() {
            try {
                bool caps = System.Windows.Forms.Control.IsKeyLocked(System.Windows.Forms.Keys.CapsLock);
                IntPtr hwnd = GetForegroundWindow();
                uint tid = 0;
                if (hwnd != IntPtr.Zero) {
                    uint pid = 0;
                    tid = GetWindowThreadProcessId(hwnd, out pid);
                }
                IntPtr hkl = GetKeyboardLayout(tid);
                int langId = hkl.ToInt32() & 0xFFFF;
                string langCode = "EN";
                if (langId > 0) {
                    try {
                        CultureInfo ci = new CultureInfo(langId);
                        langCode = !string.IsNullOrEmpty(ci.Name) ? ci.Name.ToUpperInvariant() : ci.TwoLetterISOLanguageName.ToUpperInvariant();
                    } catch {
                        langCode = "L" + langId.ToString("X4");
                    }
                }
                return (caps ? "1" : "0") + "|" + langCode;
            } catch {
                return "0|";
            }
        }

        public static bool IsChromeRunning() {
            Process[] procs = null;
            try {
                procs = Process.GetProcessesByName("chrome");
                return procs != null && procs.Length > 0;
            } catch {
                return false;
            } finally {
                if (procs != null) {
                    for (int i = 0; i < procs.Length; i++) {
                        try { procs[i].Dispose(); } catch {}
                    }
                }
            }
        }

        public static string GetForegroundSummary() {
            try {
                IntPtr hwnd = GetForegroundWindow();
                if (hwnd == IntPtr.Zero) {
                    _lastHwnd = IntPtr.Zero;
                    _lastProcName = "";
                    _lastChromeFocused = false;
                    _lastFullscreen = false;
                    _lastMaximized = false;
                    return "0|0|0|1||0";
                }

                if (hwnd != _lastHwnd) {
                    _lastHwnd = hwnd;
                    _lastProcName = "";
                    uint pid = 0;
                    GetWindowThreadProcessId(hwnd, out pid);
                    if (pid > 0) {
                        Process p = null;
                        try {
                            p = Process.GetProcessById((int)pid);
                            _lastProcName = (p != null && p.ProcessName != null) ? p.ProcessName.ToLowerInvariant() : "";
                        } catch {
                            _lastProcName = "";
                        } finally {
                            if (p != null) {
                                try { p.Dispose(); } catch {}
                            }
                        }
                    }
                    _lastChromeFocused = (_lastProcName == "chrome");
                }

                bool fs = false;
                bool maxed = false;
                bool isDesktop = (_lastProcName == "electron" || _lastProcName == "aenzoria");
                if (_lastProcName != "shellexperiencehost" && _lastProcName != "searchhost" && _lastProcName != "startmenuexperiencehost" && _lastProcName != "electron" && _lastProcName != "aenzoria") {
                    StringBuilder sb = new StringBuilder(64);
                    GetClassName(hwnd, sb, sb.Capacity);
                    string cls = sb.ToString();
                    if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd") {
                        isDesktop = true;
                    } else if (cls != "NotifyIconOverflowWindow" && cls != "Windows.UI.Core.CoreWindow") {
                        if (!IsIconic(hwnd)) {
                            bool zoomed = IsZoomed(hwnd);
                            RECT r;
                            if (GetWindowRect(hwnd, out r)) {
                                System.Windows.Forms.Screen scrObj = System.Windows.Forms.Screen.FromHandle(hwnd);
                                System.Drawing.Rectangle scr = scrObj.Bounds;
                                System.Drawing.Rectangle wa = scrObj.WorkingArea;
                                int w = r.Right - r.Left;
                                int h = r.Bottom - r.Top;
                                if (!zoomed && w >= scr.Width - 2 && h >= scr.Height - 2 && r.Left <= scr.Left + 2 && r.Top <= scr.Top + 2) {
                                    fs = true;
                                }
                                if (zoomed || fs || (r.Top <= wa.Top + 12 && w >= (int)(wa.Width * 0.68) && h >= (int)(wa.Height * 0.78))) {
                                    maxed = true;
                                }
                            } else if (zoomed) {
                                maxed = true;
                            }
                        }
                    }
                } else {
                    isDesktop = true;
                }
                _lastFullscreen = fs;
                _lastMaximized = maxed;
                return (_lastChromeFocused ? "1" : "0") + "|" + (_lastFullscreen ? "1" : "0") + "|" + (_lastMaximized ? "1" : "0") + "|" + (isDesktop ? "1" : "0") + "|" + _lastProcName + "|" + hwnd.ToInt64().ToString();
            } catch {
                return "0|0|0|1||0";
            }
        }

        public static bool FocusWindowHandle(IntPtr hWnd) {
            if (hWnd == IntPtr.Zero) return false;
            try {
                if (IsIconic(hWnd)) {
                    ShowWindow(hWnd, 9);
                } else {
                    ShowWindow(hWnd, 5);
                }
                IntPtr fg = GetForegroundWindow();
                uint pid = 0;
                uint fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out pid) : 0;
                uint curThread = GetCurrentThreadId();
                bool attached = false;
                if (fgThread != 0 && fgThread != curThread) {
                    attached = AttachThreadInput(curThread, fgThread, true);
                }
                bool ok = SetForegroundWindow(hWnd);
                if (attached) {
                    AttachThreadInput(curThread, fgThread, false);
                }
                return ok;
            } catch {
                return false;
            }
        }

        public static bool MinimizeWindowHandle(IntPtr hWnd) {
            if (hWnd == IntPtr.Zero) return false;
            try { return ShowWindow(hWnd, 6); } catch { return false; }
        }

        public static bool MaximizeWindowHandle(IntPtr hWnd) {
            if (hWnd == IntPtr.Zero) return false;
            try { return ShowWindow(hWnd, 3); } catch { return false; }
        }

        public static bool RestoreWindowHandle(IntPtr hWnd) {
            if (hWnd == IntPtr.Zero) return false;
            try { return ShowWindow(hWnd, 9); } catch { return false; }
        }

        public static bool LockScreen() {
            try { return LockWorkStation(); } catch { return false; }
        }
    }
}
"@

$script:EmitLock = New-Object System.Object
$script:WakeEvent = New-Object System.Threading.AutoResetEvent($false)
$script:PendingFlags = New-Object 'System.Collections.Concurrent.ConcurrentDictionary[string, bool]'
$script:LastArtworkKey = ''
$script:LastArtworkUrl = ''
$script:LastSmtcFingerprint = ''
$script:LastMemoryTrimAt = [DateTime]::UtcNow

function Trim-BridgeMemory {
    $now = [DateTime]::UtcNow
    if (($now - $script:LastMemoryTrimAt).TotalSeconds -lt 12) { return }
    $script:LastMemoryTrimAt = $now
    try { [AenzoriaAudio.MemoryHelper]::TrimMemory() } catch {}
}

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
    $_.Name -eq 'AsTask' -and
    $_.IsGenericMethod -and
    $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
}) | Select-Object -First 1

function Await-WinRT($op, $resultType) {
    if ($null -eq $op -or $null -eq $script:AsTaskGeneric) { return $null }
    $m = $script:AsTaskGeneric.MakeGenericMethod($resultType)
    $t = $m.Invoke($null, @($op))
    $t.Wait(1500) | Out-Null
    if ($t.IsCompleted -and -not $t.IsFaulted) { return $t.Result }
    return $null
}

function Await-WinRTAction($op) {
    if ($null -eq $op) { return }
    $m = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and
        (-not $_.IsGenericMethod) -and
        $_.GetParameters().Count -eq 1 -and
        $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
    }) | Select-Object -First 1
    if ($null -eq $m) { return }
    $t = $m.Invoke($null, @($op))
    $t.Wait(1500) | Out-Null
}

# --- SMTC ---
$script:SmtcManager = $null
$script:ActiveSmtcSession = $null
$script:PreferredSmtcAppId = ''
$script:AttachedSessionIds = @()
$script:AttachedSessionKey = ''
$script:SmtcActiveFlag = $false
$script:LastPowerPollAt = [DateTime]::UtcNow

function Get-SmtcSourceLabel([string]$appId) {
    if ([string]::IsNullOrWhiteSpace($appId)) { return '' }
    $low = $appId.ToLowerInvariant()
    if ($low -match 'spotify') { return 'Spotify' }
    if ($low -match 'chrome') { return 'Chrome' }
    if ($low -match 'zune|wmplayer|mediaplayer') { return 'Windows Media' }
    if ($low -match 'msedge|edge') { return 'Edge' }
    if ($low -match 'firefox') { return 'Firefox' }
    if ($low -match 'brave') { return 'Brave' }
    if ($low -match 'opera') { return 'Opera' }
    if ($low -match 'vlc') { return 'VLC' }
    if ($low -match 'applemusic|itunes') { return 'Apple Music' }
    $clean = ($appId -replace '\.exe$', '' -replace '!.*$', '').Trim()
    if ($clean -match '([A-Za-z0-9_-]+)$') {
        $tail = $Matches[1]
        if ($tail.Length -gt 1) {
            return $tail.Substring(0, 1).ToUpperInvariant() + $tail.Substring(1)
        }
    }
    return $clean
}

function Get-SmtcSourceRank([string]$appId) {
    if ([string]::IsNullOrWhiteSpace($appId)) { return 99 }
    $low = $appId.ToLowerInvariant()
    if ($low -match 'spotify') { return 0 }
    if ($low -match 'chrome') { return 1 }
    if ($low -match 'zune|wmplayer|mediaplayer') { return 2 }
    if ($low -match 'msedge|edge') { return 3 }
    if ($low -match 'vlc') { return 4 }
    if ($low -match 'firefox') { return 5 }
    if ($low -match 'applemusic|itunes') { return 6 }
    return 10
}

function Init-SmtcManager {
    if ($null -ne $script:SmtcManager) { return $true }
    try {
        $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
        $mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
        if ($null -ne $mgr) {
            $script:SmtcManager = $mgr
            try { Register-ObjectEvent -InputObject $script:SmtcManager -EventName SessionsChanged -SourceIdentifier 'AenzoriaSmtcMgr_Sessions' -Action { Signal-Work 'smtc-reattach' } | Out-Null } catch {}
            try { Register-ObjectEvent -InputObject $script:SmtcManager -EventName CurrentSessionChanged -SourceIdentifier 'AenzoriaSmtcMgr_Current' -Action { Signal-Work 'smtc-reattach' } | Out-Null } catch {}
            try { Attach-SmtcSessionEvents } catch {}
            return $true
        }
    } catch {}
    return $false
}

function Get-SpotifyProcessMediaFallback {
    try {
        $spProcs = @(Get-Process -Name 'Spotify' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) })
        foreach ($sp in $spProcs) {
            $rawTitle = ([string]$sp.MainWindowTitle).Trim()
            if (-not $rawTitle -or $rawTitle -match '^(Spotify(\s+(Free|Premium))?)$') { continue }
            $idx = $rawTitle.IndexOf(' - ')
            if ($idx -gt 0 -and ($idx + 3) -lt $rawTitle.Length) {
                $artist = $rawTitle.Substring(0, $idx).Trim()
                $title = $rawTitle.Substring($idx + 3).Trim()
                if ($title) {
                    return @{
                        available = $true
                        playing = $true
                        title = $title
                        artist = $artist
                        album = ''
                        sourceApp = 'Spotify.exe'
                        sourceLabel = 'Spotify'
                    }
                }
            }
        }
    } catch {}
    return $null
}

function Get-ChromeMediaFallback {
    try {
        $chProcs = @(Get-Process -Name 'chrome' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) })
        foreach ($ch in $chProcs) {
            $raw = ([string]$ch.MainWindowTitle).Trim()
            if (-not $raw) { continue }
            $clean = ($raw -replace '\s*-\s*Google Chrome.*$', '').Trim()
            if ($clean -match '^(.+?)\s*-\s*(YouTube Music|YouTube|Spotify|SoundCloud|Twitch)$') {
                $main = $Matches[1].Trim()
                $svc = $Matches[2].Trim()
                if (-not $main -or $main -eq 'YouTube' -or $main -eq 'YouTube Music' -or $main -eq 'Home') { continue }
                $title = $main
                $artist = $svc
                $dashIdx = $main.IndexOf(' - ')
                if ($dashIdx -gt 0 -and ($dashIdx + 3) -lt $main.Length) {
                    $artist = $main.Substring(0, $dashIdx).Trim()
                    $title = $main.Substring($dashIdx + 3).Trim()
                }
                return @{
                    available = $true
                    playing = $true
                    title = $title
                    artist = $artist
                    album = ''
                    sourceApp = 'chrome.exe'
                    sourceLabel = 'Chrome'
                }
            }
        }
    } catch {}
    return $null
}

function Get-BestSmtcSession {
    if ($null -eq $script:SmtcManager) { return $null }
    try {
        $curr = $script:SmtcManager.GetCurrentSession()
        $all = $script:SmtcManager.GetSessions()
        if ($null -ne $all) {
            if (-not [string]::IsNullOrWhiteSpace($script:PreferredSmtcAppId)) {
                foreach ($s in $all) {
                    if ($null -eq $s) { continue }
                    $appId = [string]$s.SourceAppUserModelId
                    if ($appId -eq $script:PreferredSmtcAppId) {
                        $pbPref = $s.GetPlaybackInfo()
                        if ([string]$pbPref.PlaybackStatus -ne 'Closed') {
                            $pPref = $null
                            try { $pPref = Await-WinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]) } catch {}
                            $tPref = if ($null -ne $pPref) { [string]$pPref.Title } else { '' }
                            if (-not [string]::IsNullOrWhiteSpace($tPref)) {
                                return $s
                            }
                        }
                    }
                }
                $script:PreferredSmtcAppId = ''
            }
            # Prefer actively playing Spotify session first so browser tabs never shadow Spotify Desktop unless user picked another source
            $playingSpotify = $null
            $playingOther = $null
            $pausedSpotify = $null
            foreach ($s in $all) {
                if ($null -eq $s) { continue }
                $appId = [string]$s.SourceAppUserModelId
                $pb = $s.GetPlaybackInfo()
                $st = [string]$pb.PlaybackStatus
                if ($st -eq 'Closed') { continue }
                $isPlaying = ($st -eq 'Playing')
                $isSpotify = ($appId -match 'spotify')
                if ($isPlaying -and $isSpotify) { $playingSpotify = $s; break }
                if ($isPlaying -and $null -eq $playingOther) { $playingOther = $s }
                if (-not $isPlaying -and $isSpotify -and $null -eq $pausedSpotify) { $pausedSpotify = $s }
            }
            if ($null -ne $playingSpotify) { return $playingSpotify }
            if ($null -ne $curr) {
                $pbCurr = $curr.GetPlaybackInfo()
                if ([string]$pbCurr.PlaybackStatus -eq 'Playing') { return $curr }
            }
            if ($null -ne $playingOther) { return $playingOther }
            if ($null -ne $curr) {
                $pbCurr2 = $curr.GetPlaybackInfo()
                if ([string]$pbCurr2.PlaybackStatus -ne 'Closed') { return $curr }
            }
            if ($null -ne $pausedSpotify) { return $pausedSpotify }
        }
        return $curr
    } catch {
        return $null
    }
}

function Get-SmtcSessionsSnapshot {
    $list = @()
    if ($null -eq $script:SmtcManager) { return $list }
    try {
        $all = $script:SmtcManager.GetSessions()
        if ($null -eq $all) { return $list }
        $seen = @{}
        foreach ($s in $all) {
            if ($null -eq $s) { continue }
            $appId = [string]$s.SourceAppUserModelId
            if ([string]::IsNullOrWhiteSpace($appId) -or $seen.ContainsKey($appId)) { continue }
            $pb = $s.GetPlaybackInfo()
            $st = [string]$pb.PlaybackStatus
            if ($st -eq 'Closed') { continue }
            $p = $null
            try { $p = Await-WinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]) } catch {}
            $t = if ($null -ne $p) { [string]$p.Title } else { '' }
            $a = if ($null -ne $p) { [string]$p.Artist } else { '' }
            if ([string]::IsNullOrWhiteSpace($t)) { continue }
            $seen[$appId] = $true
            $list += [PSCustomObject]@{
                id = $appId
                label = (Get-SmtcSourceLabel $appId)
                title = $t
                artist = $a
                playing = ($st -eq 'Playing')
                rank = (Get-SmtcSourceRank $appId)
            }
        }
        $ordered = @($list | Sort-Object -Property rank, id | ForEach-Object {
            @{
                id = $_.id
                label = $_.label
                title = $_.title
                artist = $_.artist
                playing = $_.playing
            }
        })
        return $ordered
    } catch {}
    return $list
}

function Get-SmtcCapabilities($playback, [bool]$isWinRt = $true) {
    if ($null -eq $playback -or $null -eq $playback.Controls) {
        if ($isWinRt) {
            return @{
                canPlayPause = $true
                canPlay = $true
                canPause = $true
                canNext = $true
                canPrev = $true
                canSeek = $false
                canShuffle = $false
                canRepeat = $false
            }
        }
        return @{
            canPlayPause = $true
            canPlay = $true
            canPause = $true
            canNext = $true
            canPrev = $true
            canSeek = $false
            canShuffle = $false
            canRepeat = $false
        }
    }
    try {
        $c = $playback.Controls
        $canPlay = [bool]$c.IsPlayEnabled
        $canPause = [bool]$c.IsPauseEnabled
        $canToggle = [bool]$c.IsPlayPauseToggleEnabled
        return @{
            canPlayPause = ($canToggle -or $canPlay -or $canPause)
            canPlay = ($canPlay -or $canToggle)
            canPause = ($canPause -or $canToggle)
            canNext = [bool]$c.IsNextEnabled
            canPrev = [bool]$c.IsPreviousEnabled
            canSeek = [bool]$c.IsPlaybackPositionEnabled
            canShuffle = [bool]$c.IsShuffleEnabled
            canRepeat = [bool]$c.IsRepeatEnabled
        }
    } catch {
        return @{
            canPlayPause = $true
            canPlay = $true
            canPause = $true
            canNext = $true
            canPrev = $true
            canSeek = $false
            canShuffle = $false
            canRepeat = $false
        }
    }
}

function Emit-SmtcState([bool]$Force = $false) {
    try {
        $smtcOk = Init-SmtcManager
        $session = if ($smtcOk) { Get-BestSmtcSession } else { $null }
        $props = $null
        $playback = $null
        $timeline = $null
        $status = 'Closed'
        $title = ''
        $artist = ''
        $album = ''
        $sourceApp = ''
        $sourceLabel = ''
        $isAvailable = $false
        $fromWinRt = $false

        if ($null -ne $session) {
            try { $props = Await-WinRT ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]) } catch {}
            try { $playback = $session.GetPlaybackInfo() } catch {}
            try { $timeline = $session.GetTimelineProperties() } catch {}
            $status = if ($null -ne $playback) { [string]$playback.PlaybackStatus } else { '' }
            $title = if ($null -ne $props) { [string]$props.Title } else { '' }
            $artist = if ($null -ne $props) { [string]$props.Artist } else { '' }
            $album = if ($null -ne $props) { [string]$props.AlbumTitle } else { '' }
            $sourceApp = [string]$session.SourceAppUserModelId
            $sourceLabel = Get-SmtcSourceLabel $sourceApp
            $isAvailable = (-not [string]::IsNullOrWhiteSpace($title)) -and ($status -ne 'Closed')
            if ($isAvailable) { $fromWinRt = $true }
        }

        if (-not $isAvailable) {
            $spFb = Get-SpotifyProcessMediaFallback
            if ($null -eq $spFb) {
                $spFb = Get-ChromeMediaFallback
            }
            if ($null -ne $spFb) {
                $isAvailable = $true
                $status = 'Playing'
                $title = [string]$spFb.title
                $artist = [string]$spFb.artist
                $album = ''
                $sourceApp = [string]$spFb.sourceApp
                $sourceLabel = [string]$spFb.sourceLabel
                $props = $null
                $playback = $null
                $timeline = $null
                $fromWinRt = $false
            }
        }

        $artKey = "$sourceApp|$title|$artist|$album"
        if (-not $isAvailable) {
            $script:LastArtworkKey = ''
            $script:LastArtworkUrl = ''
            $script:SmtcActiveFlag = $false
            if ($Force -or $script:LastSmtcFingerprint -ne 'NONE') {
                $script:LastSmtcFingerprint = 'NONE'
                Emit-Json @{
                    type = 'smtc'
                    available = $false
                    playing = $false
                    isPlaying = $false
                    title = ''
                    artist = ''
                    album = ''
                    positionSec = 0
                    position = 0
                    durationSec = 0
                    duration = 0
                    sourceApp = $sourceApp
                    sourceLabel = $sourceLabel
                    capabilities = @{
                        canPlayPause = $false
                        canPlay = $false
                        canPause = $false
                        canNext = $false
                        canPrev = $false
                        canSeek = $false
                        canShuffle = $false
                        canRepeat = $false
                    }
                    sessions = @()
                    artworkUrl = ''
                    thumbnail = ''
                }
            }
            return
        }

        $isPlaying = ($status -eq 'Playing')
        $script:SmtcActiveFlag = $isPlaying

        if ($artKey -ne $script:LastArtworkKey) {
            $script:LastArtworkKey = $artKey
            $script:LastArtworkUrl = ''
        }

        $startSec = if ($null -ne $timeline) { [double]$timeline.StartTime.TotalSeconds } else { 0 }
        $endSec = if ($null -ne $timeline) { [double]$timeline.EndTime.TotalSeconds } else { 0 }
        $posSec = if ($null -ne $timeline) { [double]$timeline.Position.TotalSeconds } else { 0 }
        $durSec = if ($endSec -gt $startSec) { $endSec - $startSec } else { $endSec }
        if ($startSec -gt 0 -and $posSec -ge $startSec) {
            $posSec = $posSec - $startSec
        }
        if ($isPlaying -and $null -ne $timeline -and $null -ne $timeline.LastUpdatedTime -and $timeline.LastUpdatedTime.Year -gt 2000) {
            try {
                $elapsed = ([DateTimeOffset]::UtcNow - $timeline.LastUpdatedTime).TotalSeconds
                if ($elapsed -gt 0 -and $elapsed -lt 36000) {
                    $posSec += $elapsed
                }
            } catch {}
        }
        if ($durSec -gt 0 -and $posSec -gt $durSec) { $posSec = $durSec }

        $posRound = [math]::Max(0, [math]::Round($posSec, 1))
        $durRound = [math]::Max(0, [math]::Round($durSec, 1))
        $hasThumb = ($null -ne $props -and $null -ne $props.Thumbnail)
        $shuffleVal = $false
        try { if ($null -ne $playback.IsShuffleActive) { $shuffleVal = [bool]$playback.IsShuffleActive } } catch {}
        $repeatStr = ''
        try { if ($null -ne $playback.AutoRepeatMode) { $repeatStr = [string]$playback.AutoRepeatMode } } catch {}
        $sessionsSnap = @(Get-SmtcSessionsSnapshot)
        if ($sessionsSnap.Count -eq 0 -and $isAvailable -and -not [string]::IsNullOrWhiteSpace($sourceApp)) {
            $sessionsSnap = @(@{
                id = $sourceApp
                label = $(if ($sourceLabel) { $sourceLabel } else { Get-SmtcSourceLabel $sourceApp })
                title = $title
                artist = $artist
                playing = $isPlaying
            })
        }
        $caps = Get-SmtcCapabilities $playback $fromWinRt
        $capSig = "$($caps.canPlayPause)|$($caps.canNext)|$($caps.canPrev)|$($caps.canSeek)|$($caps.canShuffle)|$($caps.canRepeat)"
        $sessSig = ($sessionsSnap | ForEach-Object { "$($_.id):$($_.playing):$($_.title)" }) -join ';'
        $fp = if ($isPlaying) {
            "$isAvailable|$status|$artKey|$durRound|$shuffleVal|$repeatStr|$capSig|$($script:PreferredSmtcAppId)|$sessSig|$([math]::Floor($posRound))"
        } else {
            "$isAvailable|$status|$artKey|$durRound|$shuffleVal|$repeatStr|$capSig|$($script:PreferredSmtcAppId)|$sessSig|$posRound"
        }
        if (-not $Force -and $fp -eq $script:LastSmtcFingerprint -and (-not $hasThumb -or -not [string]::IsNullOrEmpty($script:LastArtworkUrl))) {
            return
        }
        $script:LastSmtcFingerprint = $fp

        # Retry thumbnail read only if track changed OR Spotify attached Thumbnail asynchronously after metadata
        if ([string]::IsNullOrEmpty($script:LastArtworkUrl) -and $hasThumb) {
            try {
                $stream = Await-WinRT ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
                if ($null -ne $stream) {
                    try { $stream.Seek(0) } catch {}
                    $ct = [string]$stream.ContentType
                    if ([string]::IsNullOrWhiteSpace($ct) -or $ct -notmatch '^image/') {
                        $ct = 'image/jpeg'
                    }
                    $bytes = $null
                    try {
                        $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
                        $ms = New-Object System.IO.MemoryStream
                        $netStream.CopyTo($ms)
                        $bytes = $ms.ToArray()
                        $ms.Dispose()
                        $netStream.Dispose()
                    } catch {
                        $bytes = $null
                    }
                    if ($null -eq $bytes -or $bytes.Length -eq 0) {
                        try {
                            $size = [uint32]$stream.Size
                            if ($size -gt 0 -and $size -lt 2500000) {
                                $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
                                $loaded = Await-WinRT ($reader.LoadAsync($size)) ([uint32])
                                if ($loaded -gt 0) {
                                    $bytes = New-Object byte[] $loaded
                                    $reader.ReadBytes($bytes)
                                }
                                $reader.Dispose()
                            }
                        } catch {}
                    }
                    if ($null -ne $bytes -and $bytes.Length -gt 0 -and $bytes.Length -lt 2500000) {
                        $b64 = [Convert]::ToBase64String($bytes)
                        $script:LastArtworkUrl = "data:${ct};base64,$b64"
                    }
                    $stream.Dispose()
                }
            } catch {}
        }

        Emit-Json @{
            type = 'smtc'
            available = $isAvailable
            playing = $isPlaying
            isPlaying = $isPlaying
            title = $title
            artist = $artist
            album = $album
            positionSec = $posRound
            position = $posRound
            durationSec = $durRound
            duration = $durRound
            sourceApp = $sourceApp
            sourceLabel = $sourceLabel
            shuffleActive = $shuffleVal
            repeatMode = $repeatStr
            capabilities = $caps
            sessions = $sessionsSnap
            artworkUrl = $script:LastArtworkUrl
            thumbnail = $script:LastArtworkUrl
        }
    } catch {}
}

function Attach-SmtcSessionEvents([bool]$onlyIfChanged = $false) {
    try {
        if ($null -eq $script:SmtcManager) { return }
        $sessions = $script:SmtcManager.GetSessions()
        if ($null -eq $sessions -or $sessions.Count -eq 0) {
            $curr = $script:SmtcManager.GetCurrentSession()
            if ($null -ne $curr) { $sessions = @($curr) }
        }

        $idParts = @()
        if ($null -ne $sessions) {
            foreach ($sess in $sessions) {
                if ($null -ne $sess) { $idParts += [string]$sess.SourceAppUserModelId }
            }
        }
        $nextKey = ($idParts -join '|')
        if ($onlyIfChanged -and $nextKey -eq $script:AttachedSessionKey) {
            return
        }
        $script:AttachedSessionKey = $nextKey

        # Clean up previous session event subscriptions to prevent duplicates and memory growth
        Get-EventSubscriber | Where-Object { $_.SourceIdentifier -like 'AenzoriaSmtcSess_*' } | ForEach-Object {
            Unregister-Event -SubscriptionId $_.SubscriptionId -Force -ErrorAction SilentlyContinue
        }

        $script:ActiveSmtcSession = Get-BestSmtcSession
        $idx = 0
        if ($null -ne $sessions) {
            foreach ($sess in $sessions) {
                if ($null -eq $sess) { continue }
                $prefix = "AenzoriaSmtcSess_${idx}_"
                try { Register-ObjectEvent -InputObject $sess -EventName MediaPropertiesChanged -SourceIdentifier "${prefix}Media" -Action { Signal-Work 'smtc' } | Out-Null } catch {}
                try { Register-ObjectEvent -InputObject $sess -EventName PlaybackInfoChanged -SourceIdentifier "${prefix}Playback" -Action { Signal-Work 'smtc' } | Out-Null } catch {}
                try { Register-ObjectEvent -InputObject $sess -EventName TimelinePropertiesChanged -SourceIdentifier "${prefix}Timeline" -Action { Signal-Work 'smtc' } | Out-Null } catch {}
                $idx++
            }
        }
    } catch {}
}

# --- Brightness (WMI laptop + DDC/CI desktop monitor + Gamma fallback) ---
$script:BrightnessMode = 'unknown'
$script:LastBrightnessVal = -1

function Get-BrightnessState {
    try {
        $allB = @(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop)
        $b = $allB | Where-Object { $_.Active -ne $false } | Select-Object -First 1
        if ($null -eq $b) { $b = $allB | Select-Object -First 1 }
        if ($null -ne $b -and $null -ne $b.CurrentBrightness) {
            $script:BrightnessMode = 'wmi'
            $val = [math]::Max(0, [math]::Min(100, [int]$b.CurrentBrightness))
            $script:LastBrightnessVal = $val
            return @{ supported = $true; value = $val; mode = 'wmi' }
        }
    } catch {}
    try {
        $allWmiB = @(Get-WmiObject -Namespace root\wmi -Class WmiMonitorBrightness -ErrorAction Stop)
        $wb = $allWmiB | Where-Object { $_.Active -ne $false } | Select-Object -First 1
        if ($null -eq $wb) { $wb = $allWmiB | Select-Object -First 1 }
        if ($null -ne $wb -and $null -ne $wb.CurrentBrightness) {
            $script:BrightnessMode = 'wmi'
            $val = [math]::Max(0, [math]::Min(100, [int]$wb.CurrentBrightness))
            $script:LastBrightnessVal = $val
            return @{ supported = $true; value = $val; mode = 'wmi' }
        }
    } catch {}
    try {
        $ddc = [AenzoriaAudio.MonitorController]::GetDdcBrightness()
        if ($ddc -ge 0) {
            $script:BrightnessMode = 'ddc'
            $val = [int]$ddc
            $script:LastBrightnessVal = $val
            return @{ supported = $true; value = $val; mode = 'ddc' }
        }
    } catch {}
    $script:BrightnessMode = 'gamma'
    $gVal = 100
    try {
        $gVal = [int]([AenzoriaAudio.MonitorController]::GetGammaBrightness())
    } catch {
        if ($script:LastBrightnessVal -ge 0) { $gVal = [int]$script:LastBrightnessVal }
    }
    $script:LastBrightnessVal = $gVal
    return @{ supported = $true; value = $gVal; mode = 'gamma' }
}

function Set-BrightnessValue([int]$val) {
    $clamped = [math]::Max(0, [math]::Min(100, $val))
    try {
        $allM = @(Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop)
        $m = $allM | Where-Object { $_.Active -ne $false } | Select-Object -First 1
        if ($null -eq $m) { $m = $allM | Select-Object -First 1 }
        if ($null -ne $m) {
            $script:BrightnessMode = 'wmi'
            Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = [byte]$clamped } -ErrorAction Stop | Out-Null
            $script:LastBrightnessVal = $clamped
            return $true
        }
    } catch {}
    try {
        $allWmiM = @(Get-WmiObject -Namespace root\wmi -Class WmiMonitorBrightnessMethods -ErrorAction Stop)
        $wm = $allWmiM | Where-Object { $_.Active -ne $false } | Select-Object -First 1
        if ($null -eq $wm) { $wm = $allWmiM | Select-Object -First 1 }
        if ($null -ne $wm) {
            $script:BrightnessMode = 'wmi'
            $null = $wm.WmiSetBrightness(1, [byte]$clamped)
            $script:LastBrightnessVal = $clamped
            return $true
        }
    } catch {}
    try {
        if ([AenzoriaAudio.MonitorController]::SetDdcBrightness($clamped)) {
            $script:BrightnessMode = 'ddc'
            $script:LastBrightnessVal = $clamped
            return $true
        }
    } catch {}
    try {
        $script:BrightnessMode = 'gamma'
        $ok = [AenzoriaAudio.MonitorController]::SetGammaBrightness($clamped)
        if ($ok) { $script:LastBrightnessVal = $clamped }
        return $ok
    } catch {}
    return $false
}

function Emit-BrightnessState {
    try {
        $br = Get-BrightnessState
        Emit-Json @{ type = 'brightness'; brightness = $br }
    } catch {}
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
        if ($raw -match '(?m)^\s*(?:Name|Nombre)\s*:\s*(.+)$') {
            $adapterName = $Matches[1].Trim()
        }
        if ($raw -match '(?i)(?:State|Estado)\s*:\s*(?:connected|conectado)') {
            $connected = $true
            $enabled = $true
        }
        if ($raw -match '(?m)^\s*SSID\s*:\s*(.+)$') {
            $candSsid = $Matches[1].Trim()
            if ($candSsid -and $candSsid -notmatch '^<.*>$') {
                $ssid = $candSsid
            }
        }
        if ($raw -match '(?m)^\s*(?:Signal|Se[^\r\n:]*al)\s*:\s*(\d+)%') {
            $signal = [int]$Matches[1]
        }
        if (-not $ssid -and $raw -match '(?m)^\s*(?:Profile|Perfil)\s*:\s*(.+)$') {
            $profCand = $Matches[1].Trim()
            if ($profCand -and $profCand -notmatch '^<.*>$') {
                $ssid = $profCand
            }
        }
    } catch {}

    # WinRT NetworkInformation fallback for accurate SSID & signal bars across localized Windows 11 installs
    if (-not $ssid -or -not $connected) {
        try {
            $connProfiles = [Windows.Networking.Connectivity.NetworkInformation]::GetConnectionProfiles()
            foreach ($cp in $connProfiles) {
                if ($null -ne $cp -and $cp.IsWlanConnectionProfile) {
                    $lvl = [string]$cp.GetNetworkConnectivityLevel()
                    if ($lvl -ne 'None') {
                        $connected = $true
                        $enabled = $true
                    }
                    if (-not $ssid -and $null -ne $cp.WlanConnectionProfileDetails) {
                        $wSsid = [string]$cp.WlanConnectionProfileDetails.GetConnectedSsid()
                        if (-not [string]::IsNullOrWhiteSpace($wSsid)) {
                            $ssid = $wSsid.Trim()
                        }
                    }
                    if (-not $ssid -and -not [string]::IsNullOrWhiteSpace($cp.ProfileName)) {
                        $ssid = ([string]$cp.ProfileName).Trim()
                    }
                    if ($signal -le 0) {
                        $bars = $cp.GetSignalBars()
                        if ($null -ne $bars) {
                            $signal = [math]::Max(0, [math]::Min(100, [int]$bars * 20))
                        }
                    }
                    if ($ssid) { break }
                }
            }
        } catch {}
    }

    try {
        $wifiAdapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object {
            $_.InterfaceDescription -match 'Wi-Fi|Wireless|802\.11|WLAN|Centrino|Intel.*AX|Killer.*Wireless|Realtek.*88|MediaTek.*Wi-Fi' -or $_.Name -match 'Wi-?Fi|WLAN'
        })
        if ($wifiAdapters.Count -gt 0) {
            $activeAd = $wifiAdapters | Where-Object { $_.Status -eq 'Up' } | Select-Object -First 1
            if ($null -ne $activeAd) {
                $adapterName = [string]$activeAd.Name
                $enabled = $true
            } elseif (-not $connected -and $wifiAdapters[0].Status -eq 'Disabled') {
                $adapterName = [string]$wifiAdapters[0].Name
            }
        }
    } catch {}

    try {
        $wifiNics = @([System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object {
            $_.OperationalStatus -eq 'Up' -and ($_.NetworkInterfaceType -eq 'Wireless80211' -or $_.Name -eq $adapterName)
        })
        $orderedNics = @($wifiNics | Sort-Object -Property @{Expression = { $_.Name -eq $adapterName }; Descending = $true})
        foreach ($nic in $orderedNics) {
            $props = $nic.GetIPProperties()
            foreach ($ua in $props.UnicastAddresses) {
                if ($ua.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $ua.Address.IPAddressToString -notlike '169.254.*') {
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

    $pnpAll = @()
    try {
        $pnpAll = @(Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue)
        if (-not $supported -and $pnpAll.Count -gt 0) {
            $supported = $true
            $activeRadio = $pnpAll | Where-Object { $_.FriendlyName -match 'Radio|Adapter|Bluetooth' -and $_.Status -eq 'OK' } | Select-Object -First 1
            if ($null -ne $activeRadio) { $enabled = $true }
        }
    } catch {}

    $seen = @{}

    # 1. WinRT paired Classic & BLE devices (accurate ConnectionStatus without requiring Admin)
    try {
        $classicSel = [Windows.Devices.Bluetooth.BluetoothDevice]::GetDeviceSelectorFromPairingState($true)
        $classicList = Await-WinRT ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($classicSel)) ([Windows.Devices.Enumeration.DeviceInformationCollection])
        if ($null -ne $classicList) {
            foreach ($info in $classicList) {
                $name = ([string]$info.Name).Trim()
                if (-not $name -or $seen.ContainsKey($name.ToLower())) { continue }
                $isConn = $false
                try {
                    $btDev = Await-WinRT ([Windows.Devices.Bluetooth.BluetoothDevice]::FromIdAsync($info.Id)) ([Windows.Devices.Bluetooth.BluetoothDevice])
                    if ($null -ne $btDev) {
                        $isConn = ([string]$btDev.ConnectionStatus -eq 'Connected')
                        $btDev.Dispose()
                    }
                } catch {}
                $seen[$name.ToLower()] = $true
                $devices += @{
                    id = "WINRT_BT::$($info.Id)"
                    name = $name
                    connected = $isConn
                    battery = $null
                }
            }
        }
    } catch {}

    try {
        $bleSel = [Windows.Devices.Bluetooth.BluetoothLEDevice]::GetDeviceSelectorFromPairingState($true)
        $bleList = Await-WinRT ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($bleSel)) ([Windows.Devices.Enumeration.DeviceInformationCollection])
        if ($null -ne $bleList) {
            foreach ($info in $bleList) {
                $name = ([string]$info.Name).Trim()
                if (-not $name -or $seen.ContainsKey($name.ToLower())) { continue }
                $isConn = $false
                try {
                    $bleDev = Await-WinRT ([Windows.Devices.Bluetooth.BluetoothLEDevice]::FromIdAsync($info.Id)) ([Windows.Devices.Bluetooth.BluetoothLEDevice])
                    if ($null -ne $bleDev) {
                        $isConn = ([string]$bleDev.ConnectionStatus -eq 'Connected')
                        $bleDev.Dispose()
                    }
                } catch {}
                $seen[$name.ToLower()] = $true
                $devices += @{
                    id = "WINRT_BLE::$($info.Id)"
                    name = $name
                    connected = $isConn
                    battery = $null
                }
            }
        }
    } catch {}

    # 2. Enrich battery level (HFP DEVPKEY) & catch any extra PnP Bluetooth devices using DEVPKEY_Device_IsConnected
    try {
        foreach ($dev in $pnpAll) {
            if (-not $dev.FriendlyName) { continue }
            if ($dev.FriendlyName -match 'Radio|Adapter|Enumerator|Transport|Protocol|Service|Microsoft Bluetooth|Avrcp|A2dp') { continue }
            if ($dev.InstanceId -notmatch '^(BTHENUM|BTHLE|BTHLEDEVICE)\\') { continue }
            $name = $dev.FriendlyName.Trim()
            $key = $name.ToLower()

            $isConn = $false
            try {
                $connProp = Get-PnpDeviceProperty -InstanceId $dev.InstanceId -KeyName '{83DA6326-97A6-4088-9453-A1923F573B29} 15' -ErrorAction SilentlyContinue
                if ($null -ne $connProp -and $null -ne $connProp.Data) {
                    $isConn = [bool]$connProp.Data
                }
            } catch {}

            $battery = $null
            try {
                $batProp = Get-PnpDeviceProperty -InstanceId $dev.InstanceId -KeyName '{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2' -ErrorAction SilentlyContinue
                if ($null -ne $batProp -and $null -ne $batProp.Data) {
                    $battery = [int]$batProp.Data
                }
            } catch {}

            $existing = $devices | Where-Object { $_.name.ToLower() -eq $key } | Select-Object -First 1
            if ($null -ne $existing) {
                if ($null -ne $battery) { $existing.battery = $battery }
                if ($isConn) { $existing.connected = $true }
            } elseif (-not $seen.ContainsKey($key)) {
                $seen[$key] = $true
                $devices += @{
                    id = [string]$dev.InstanceId
                    name = $name
                    connected = $isConn
                    battery = $battery
                }
            }
        }
    } catch {}

    return @{
        supported = $supported
        enabled = $enabled
        devices = @($devices | Sort-Object -Property @{Expression = {$_.connected}; Descending = $true}, @{Expression = {$_.name}; Descending = $false})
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
            $_.Name -notmatch 'vEthernet|WSL|Hyper-V|VirtualBox|VMware|Loopback|Bluetooth|ZeroTier|Tailscale|WireGuard'
        }
        if (-not $ethNics) {
            $ethNics = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object {
                $_.OperationalStatus -eq 'Up' -and $_.NetworkInterfaceType -eq 'Ethernet' -and $_.Name -notmatch 'vEthernet|WSL|Hyper-V|VirtualBox|VMware|Loopback|Bluetooth'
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
        if (-not $connected) {
            $physEth = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object {
                $_.Status -eq 'Up' -and $_.NdisPhysicalMedium -ne 9 -and $_.InterfaceDescription -notmatch 'Wi-Fi|Wireless|802\.11|Bluetooth'
            } | Select-Object -First 1
            if ($null -ne $physEth) {
                $adapterName = [string]$physEth.Name
                $ipObj = Get-NetIPAddress -InterfaceIndex $physEth.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1
                if ($null -ne $ipObj) {
                    $connected = $true
                    $ip = [string]$ipObj.IPAddress
                    $speedMbps = [int][math]::Round($physEth.LinkSpeed / 1000000)
                }
            }
        }
    } catch {}

    return @{
        connected = $connected
        adapterName = $adapterName
        ip = $ip
        speedMbps = $speedMbps
    }
}

# --- Power & Battery (Windows 11 SystemInformation + Win32_Battery + WinRT BatteryReport + Power Mode) ---
$script:CachedPowerMode = ''
$script:LastPowerModeCheckAt = [DateTime]::MinValue

function Get-WindowsPowerModeLabel([bool]$batterySaver = $false) {
    $now = [DateTime]::UtcNow
    if ([string]::IsNullOrEmpty($script:CachedPowerMode) -or ($now - $script:LastPowerModeCheckAt).TotalSeconds -ge 15) {
        $script:LastPowerModeCheckAt = $now
        $modeLabel = ''
        try {
            $modeLabel = [AenzoriaAudio.PowerController]::GetActivePowerModeLabel()
        } catch {}
        if ([string]::IsNullOrEmpty($modeLabel)) {
            try {
                $plan = Get-CimInstance -Namespace root\cimv2\power -ClassName Win32_PowerPlan -Filter "IsActive=True" -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($null -ne $plan -and $plan.ElementName) {
                    $ename = [string]$plan.ElementName
                    if ($ename -match 'Balanced|Equilibrado') { $modeLabel = 'Equilibrado' }
                    elseif ($ename -match 'High|Ultimate|Alto|Mejor|Máximo|Maximo') { $modeLabel = 'Mejor rendimiento' }
                    elseif ($ename -match 'Saver|Efficiency|Economizador|Ahorro|Eficiencia') { $modeLabel = 'Eficiencia energética' }
                    else { $modeLabel = $ename }
                }
            } catch {}
        }
        if ([string]::IsNullOrEmpty($modeLabel)) { $modeLabel = 'Equilibrado' }
        $script:CachedPowerMode = $modeLabel
    }
    if ($batterySaver -and $script:CachedPowerMode -eq 'Equilibrado') {
        return 'Eficiencia energética'
    }
    return $script:CachedPowerMode
}

function Get-PowerState {
    $hasBattery = $false
    $percent = 100
    $pluggedIn = $false
    $win32AcKnown = $false
    $activelyCharging = $false
    $fullyCharged = $false
    $batterySaver = $false
    $remainingSec = -1
    $timeToFullSec = -1
    $pctValid = $false

    try {
        $fastRaw = [AenzoriaAudio.PowerController]::GetFastPowerSummary()
        $fp = $fastRaw.Split('|')
        if ($fp.Length -ge 6) {
            $hasBattery = ($fp[0] -eq '1')
            $rawPct = [int]$fp[1]
            if ($rawPct -ge 0 -and $rawPct -le 100) {
                $percent = $rawPct
                $pctValid = $true
            }
            if ($fp[2] -eq '1') {
                $pluggedIn = $true
                $win32AcKnown = $true
            }
            $batterySaver = ($fp[3] -eq '1')
            $remainingSec = [int]$fp[4]
            $batFlag = [int]$fp[5]
            $activelyCharging = (($batFlag -band 8) -ne 0)
        }
    } catch {}

    try {
        $ps = [System.Windows.Forms.SystemInformation]::PowerStatus
        if ($ps.BatteryChargeStatus -ne [System.Windows.Forms.BatteryChargeStatus]::NoSystemBattery -and $ps.BatteryChargeStatus -ne [System.Windows.Forms.BatteryChargeStatus]::Unknown) {
            $hasBattery = $true
        }
        if (-not $pctValid) {
            $rawPct = [int][math]::Round($ps.BatteryLifePercent * 100)
            if ($rawPct -ge 0 -and $rawPct -le 100) {
                $percent = $rawPct
                $pctValid = $true
            }
        }
        if ($ps.PowerLineStatus -eq [System.Windows.Forms.PowerLineStatus]::Online) {
            $pluggedIn = $true
            $win32AcKnown = $true
        }
        if (($ps.BatteryChargeStatus -band [System.Windows.Forms.BatteryChargeStatus]::Charging) -ne 0) {
            $activelyCharging = $true
            $pluggedIn = $true
            $win32AcKnown = $true
        }
        if ($remainingSec -le 0 -and [int]$ps.BatteryLifeRemaining -gt 0 -and [int]$ps.BatteryLifeRemaining -lt 864000) {
            $remainingSec = [int]$ps.BatteryLifeRemaining
        }
    } catch {}

    if (-not $batterySaver) {
        try {
            $es = [Windows.System.Power.PowerManager]::EnergySaverStatus
            if ([string]$es -eq 'On') { $batterySaver = $true }
        } catch {}
    }

    # Enrich with Win32_Battery (BatteryStatus, EstimatedRunTime, TimeToFullCharge)
    try {
        $wmiBat = Get-CimInstance -ClassName Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $wmiBat) {
            $hasBattery = $true
            if ($null -ne $wmiBat.EstimatedChargeRemaining -and ((-not $pctValid) -or $percent -lt 0)) {
                $percent = [math]::Max(0, [math]::Min(100, [int]$wmiBat.EstimatedChargeRemaining))
                $pctValid = $true
            }
            if ($null -ne $wmiBat.BatteryStatus) {
                $bs = [int]$wmiBat.BatteryStatus
                if ($bs -eq 6 -or $bs -eq 7 -or $bs -eq 8 -or $bs -eq 9) {
                    $pluggedIn = $true
                    $activelyCharging = $true
                } elseif ($bs -eq 2) {
                    $pluggedIn = $true
                    if ($percent -lt 100) { $activelyCharging = $true }
                } elseif ($bs -eq 3) {
                    $pluggedIn = $true
                    $fullyCharged = $true
                    $activelyCharging = $false
                } elseif ((-not $win32AcKnown) -and ($bs -eq 1 -or $bs -eq 4 -or $bs -eq 5 -or $bs -eq 11)) {
                    $pluggedIn = $false
                    $activelyCharging = $false
                }
            }
            if (-not $pluggedIn -and $remainingSec -le 0 -and $null -ne $wmiBat.EstimatedRunTime) {
                $ertMin = [int]$wmiBat.EstimatedRunTime
                if ($ertMin -gt 0 -and $ertMin -lt 14400) {
                    $remainingSec = $ertMin * 60
                }
            }
            if ($pluggedIn -and $null -ne $wmiBat.TimeToFullCharge) {
                $ttfMin = [int]$wmiBat.TimeToFullCharge
                if ($ttfMin -gt 0 -and $ttfMin -lt 3600) {
                    $timeToFullSec = $ttfMin * 60
                }
            }
        }
    } catch {}

    # WinRT Battery.AggregateBattery fallback for precise charge/discharge rate ETA when OS omits it
    if ($hasBattery -and (($pluggedIn -and -not $fullyCharged -and $timeToFullSec -le 0) -or (-not $pluggedIn -and $remainingSec -le 0))) {
        try {
            $aggBat = [Windows.Devices.Power.Battery]::AggregateBattery
            if ($null -ne $aggBat) {
                $rep = $aggBat.GetReport()
                if ($null -ne $rep -and $null -ne $rep.RemainingCapacityInMilliwattHours -and $null -ne $rep.FullChargeCapacityInMilliwattHours -and $null -ne $rep.ChargeRateInMilliwatts) {
                    $remMwh = [double]$rep.RemainingCapacityInMilliwattHours
                    $fullMwh = [double]$rep.FullChargeCapacityInMilliwattHours
                    $rateMw = [double]$rep.ChargeRateInMilliwatts
                    if ($pluggedIn -and $rateMw -gt 200 -and $fullMwh -gt $remMwh) {
                        $calcFull = [int][math]::Round((($fullMwh - $remMwh) / $rateMw) * 3600)
                        if ($calcFull -gt 30 -and $calcFull -lt 86400) {
                            $timeToFullSec = $calcFull
                        }
                    } elseif (-not $pluggedIn -and $rateMw -lt -200 -and $remMwh -gt 0) {
                        $calcRem = [int][math]::Round(($remMwh / [math]::Abs($rateMw)) * 3600)
                        if ($calcRem -gt 30 -and $calcRem -lt 172800) {
                            $remainingSec = $calcRem
                        }
                    }
                }
            }
        } catch {}
    }

    if ($hasBattery -and $pluggedIn -and $percent -ge 100 -and -not $activelyCharging) {
        $fullyCharged = $true
    }
    if ($pluggedIn -and -not $fullyCharged) {
        $activelyCharging = $true
    }
    if ($fullyCharged) {
        $timeToFullSec = 0
    }

    $powerMode = Get-WindowsPowerModeLabel $batterySaver

    return @{
        hasBattery = $hasBattery
        percent = $percent
        charging = $pluggedIn
        pluggedIn = $pluggedIn
        activelyCharging = $activelyCharging
        fullyCharged = $fullyCharged
        batterySaver = $batterySaver
        remainingSec = $remainingSec
        timeToFullSec = $timeToFullSec
        powerMode = $powerMode
    }
}

function Emit-PowerState([bool]$force = $false) {
    $pwr = Get-PowerState
    $key = "$($pwr.hasBattery)|$($pwr.percent)|$($pwr.pluggedIn)|$($pwr.batterySaver)|$($pwr.remainingSec)|$($pwr.timeToFullSec)|$($pwr.powerMode)"
    if ($force -or $key -ne $script:LastPowerKey) {
        $script:LastPowerKey = $key
        Emit-Json @{ type = 'power'; power = $pwr }
    }
}

$script:CachedAudioOutputs = @()
$script:LastAudioOutputScanAt = [DateTime]::MinValue
$script:CachedAudioDefaultName = ''

function Get-AudioOutputsInfo {
    $now = [DateTime]::UtcNow
    $defId = ''
    try { $defId = [AenzoriaAudio.AudioController]::GetDefaultDeviceId() } catch {}
    if (($now - $script:LastAudioOutputScanAt).TotalSeconds -ge 8 -or $script:CachedAudioOutputs.Count -eq 0) {
        $script:LastAudioOutputScanAt = $now
        $list = @()
        try {
            $endpoints = @(Get-PnpDevice -Class AudioEndpoint -Status OK -ErrorAction SilentlyContinue | Where-Object {
                $_.InstanceId -like 'SWD\MMDEVAPI\{0.0.0.*'
            })
            foreach ($ep in $endpoints) {
                $fname = ([string]$ep.FriendlyName).Trim()
                if (-not $fname) { continue }
                $iid = [string]$ep.InstanceId
                $isActive = ($defId -and $iid -like "*$defId")
                $list += @{
                    id = $iid
                    name = $fname
                    active = $isActive
                }
                if ($isActive) { $script:CachedAudioDefaultName = $fname }
            }
        } catch {}
        $script:CachedAudioOutputs = @($list)
    } else {
        $foundName = ''
        foreach ($item in $script:CachedAudioOutputs) {
            $isAct = ($defId -and ([string]$item.id) -like "*$defId")
            $item.active = $isAct
            if ($isAct) { $foundName = [string]$item.name }
        }
        if ($foundName) { $script:CachedAudioDefaultName = $foundName }
    }
    return @{
        outputName = $script:CachedAudioDefaultName
        outputs = @($script:CachedAudioOutputs)
    }
}

$script:LastAudioKey = ''
$script:LastValidVol = -1

function Emit-AudioState([bool]$Force = $false) {
    try {
        $vol = [AenzoriaAudio.AudioController]::GetVolume()
        if ($vol -lt 0 -or $vol -gt 100) {
            if ($script:LastValidVol -ge 0) {
                $vol = $script:LastValidVol
            } else {
                return
            }
        } else {
            $script:LastValidVol = $vol
        }
        $muted = [AenzoriaAudio.AudioController]::GetMute()
        $outInfo = Get-AudioOutputsInfo
        $audioKey = "$vol|$muted|$($outInfo.outputName)|$($outInfo.outputs.Count)"
        if (-not $Force -and $audioKey -eq $script:LastAudioKey) {
            return
        }
        $script:LastAudioKey = $audioKey
        Emit-Json @{
            type = 'audio'
            volume = $vol
            muted = $muted
            outputName = $outInfo.outputName
            outputs = $outInfo.outputs
        }
    } catch {}
}

$script:LastPowerKey = ''
$script:LastChromeKey = ''
$script:LastChromeCheckAt = [DateTime]::MinValue
$script:CachedChromeOpen = $false
$script:LastTimeConfigKey = ''

function Get-WindowsTimeFormatPayload {
    $shortTime = ''
    $iTime = ''
    $iTlZero = ''
    try {
        $regKey = 'HKEY_CURRENT_USER\Control Panel\International'
        $shortTime = [string][Microsoft.Win32.Registry]::GetValue($regKey, 'sShortTime', '')
        $iTime = [string][Microsoft.Win32.Registry]::GetValue($regKey, 'iTime', '')
        $iTlZero = [string][Microsoft.Win32.Registry]::GetValue($regKey, 'iTLZero', '')
    } catch {}
    if ([string]::IsNullOrWhiteSpace($shortTime)) {
        try {
            $shortTime = [string][System.Globalization.CultureInfo]::CurrentCulture.DateTimeFormat.ShortTimePattern
        } catch {}
    }

    $is24h = $false
    if ($shortTime -cmatch 'H') {
        $is24h = $true
    } elseif ($shortTime -cmatch 'h') {
        $is24h = $false
    } elseif ($iTime -eq '1') {
        $is24h = $true
    } elseif ($iTime -eq '0') {
        $is24h = $false
    }

    $tzOffsetMin = 0
    try {
        $tzOffsetMin = [int][TimeZoneInfo]::Local.GetUtcOffset([DateTime]::Now).TotalMinutes
    } catch {}

    return @{
        type = 'timeSync'
        hour12 = (-not $is24h)
        pattern = $shortTime
        zeroPad = ($iTlZero -ne '0' -or $shortTime -cmatch 'hh|HH')
        tzOffsetMin = $tzOffsetMin
    }
}

function Emit-TimeSync([bool]$force = $false) {
    $payload = Get-WindowsTimeFormatPayload
    $key = "$($payload.hour12)|$($payload.pattern)|$($payload.zeroPad)|$($payload.tzOffsetMin)"
    if ($force -or $key -ne $script:LastTimeConfigKey) {
        $script:LastTimeConfigKey = $key
        Emit-Json $payload
    }
}

function Get-ChromeContext([bool]$refreshProc = $false) {
    $now = [DateTime]::UtcNow
    if ($refreshProc -or ($now - $script:LastChromeCheckAt).TotalSeconds -ge 10) {
        $script:LastChromeCheckAt = $now
        try {
            $script:CachedChromeOpen = [AenzoriaAudio.WindowContextHelper]::IsChromeRunning()
        } catch {
            $script:CachedChromeOpen = $false
        }
    }
    $focused = $false
    $fullscreen = $false
    $maximized = $false
    $desktopFocused = $true
    $fgProc = ''
    $fgHwnd = '0'
    try {
        $fg = [AenzoriaAudio.WindowContextHelper]::GetForegroundSummary()
        $parts = $fg.Split('|')
        $focused = ($parts.Length -ge 1 -and $parts[0] -eq '1')
        $fullscreen = ($parts.Length -ge 2 -and $parts[1] -eq '1')
        $maximized = ($parts.Length -ge 3 -and $parts[2] -eq '1')
        $desktopFocused = ($parts.Length -ge 4 -and $parts[3] -eq '1')
        $fgProc = if ($parts.Length -ge 5) { [string]$parts[4] } else { '' }
        $fgHwnd = if ($parts.Length -ge 6) { [string]$parts[5] } else { '0' }
    } catch {}
    if ($focused) { $script:CachedChromeOpen = $true }
    return @{
        open = $script:CachedChromeOpen
        focused = $focused
        fullscreen = $fullscreen
        maximized = $maximized
        desktopFocused = $desktopFocused
        fgProc = $fgProc
        fgHwnd = $fgHwnd
    }
}

$script:LastCapsState = ''
$script:LastInputLang = ''

function Emit-InputHudIfChanged([bool]$initOnly = $false) {
    try {
        $raw = [AenzoriaAudio.WindowContextHelper]::GetInputContext()
        $parts = $raw.Split('|')
        $caps = ($parts.Length -ge 1 -and $parts[0] -eq '1')
        $lang = if ($parts.Length -ge 2) { [string]$parts[1] } else { '' }
        $capsStr = if ($caps) { '1' } else { '0' }
        if ($initOnly -or [string]::IsNullOrEmpty($script:LastCapsState)) {
            $script:LastCapsState = $capsStr
            $script:LastInputLang = $lang
            return
        }
        $payload = @{ type = 'inputHud' }
        $changed = $false
        if ($capsStr -ne $script:LastCapsState) {
            $script:LastCapsState = $capsStr
            $payload['capslock'] = $caps
            $changed = $true
        }
        if (-not [string]::IsNullOrEmpty($lang) -and $lang -ne $script:LastInputLang) {
            $script:LastInputLang = $lang
            $payload['inputLang'] = $lang
            $changed = $true
        }
        if ($changed) {
            Emit-Json $payload
        }
    } catch {}
}

function Emit-ChromeContextIfChanged([bool]$force = $false) {
    $ctx = Get-ChromeContext $force
    $key = "$($ctx.open)|$($ctx.focused)|$($ctx.fullscreen)|$($ctx.maximized)|$($ctx.desktopFocused)|$($ctx.fgProc)|$($ctx.fgHwnd)"
    if ($force -or $key -ne $script:LastChromeKey) {
        $script:LastChromeKey = $key
        Emit-Json @{
            type = 'chrome'
            open = $ctx.open
            focused = $ctx.focused
            fullscreen = $ctx.fullscreen
            maximized = $ctx.maximized
            desktopFocused = $ctx.desktopFocused
            fgProc = $ctx.fgProc
            fgHwnd = $ctx.fgHwnd
        }
    }
}

function Emit-MouseClickIfPressed {
    try {
        $mask = [AenzoriaAudio.WindowContextHelper]::GetMouseButtonsMask()
        if ($mask -ne 0) {
            $ctx = Get-ChromeContext $false
            Emit-Json @{
                type = 'mouseClick'
                button = $mask
                fgProc = $ctx.fgProc
                fgHwnd = $ctx.fgHwnd
            }
        }
    } catch {}
}

$script:LastNetBtKey = ''
$script:LastNetBtPollAt = [DateTime]::UtcNow

function Get-NetBtSyncKey {
    $wOn = $false
    $wConn = $false
    $wSsid = ''
    $wSig = 0
    $bOn = $false
    $connBt = @()
    try {
        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
        foreach ($r in $radios) {
            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::WiFi) {
                $wOn = ($r.State -eq [Windows.Devices.Radios.RadioState]::On)
            } elseif ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::Bluetooth) {
                $bOn = ($r.State -eq [Windows.Devices.Radios.RadioState]::On)
            }
        }
    } catch {}
    try {
        $wQuick = Get-WifiState $false
        $wOn = [bool]$wQuick.enabled
        $wConn = [bool]$wQuick.connected
        $wSsid = [string]$wQuick.ssid
        $wSig = [int]$wQuick.signal
    } catch {}
    if ($bOn) {
        try {
            $classicSel = [Windows.Devices.Bluetooth.BluetoothDevice]::GetDeviceSelectorFromConnectionStatus([Windows.Devices.Bluetooth.BluetoothConnectionStatus]::Connected)
            $classicList = Await-WinRT ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($classicSel)) ([Windows.Devices.Enumeration.DeviceInformationCollection])
            if ($null -ne $classicList) {
                foreach ($info in $classicList) {
                    if ($info.Name) { $connBt += "C:$($info.Name)" }
                }
            }
        } catch {}
        try {
            $bleSel = [Windows.Devices.Bluetooth.BluetoothLEDevice]::GetDeviceSelectorFromConnectionStatus([Windows.Devices.Bluetooth.BluetoothConnectionStatus]::Connected)
            $bleList = Await-WinRT ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($bleSel)) ([Windows.Devices.Enumeration.DeviceInformationCollection])
            if ($null -ne $bleList) {
                foreach ($info in $bleList) {
                    if ($info.Name) { $connBt += "L:$($info.Name)" }
                }
            }
        } catch {}
    }
    $btSig = ($connBt | Sort-Object -Unique) -join ','
    return "$wOn|$wConn|$wSsid|$wSig|$bOn|$btSig"
}

function Emit-SystemSnapshot([bool]$includeWifiScan = $false) {
    $br = @{ supported = $true; value = 100 }
    try { $br = Get-BrightnessState } catch {}
    $wifi = @{ enabled = $false; connected = $false; ssid = ''; signal = 0; ip = ''; adapterName = 'Wi-Fi'; networks = @() }
    try { $wifi = Get-WifiState $includeWifiScan } catch {}
    $lan = @{ connected = $false; adapterName = 'Ethernet'; ip = ''; speedMbps = 0 }
    try { $lan = Get-LanState } catch {}
    $bt = @{ supported = $false; enabled = $false; devices = @() }
    try { $bt = Get-BluetoothState } catch {}
    $pwr = @{ hasBattery = $false; percent = 100; charging = $true; pluggedIn = $true; activelyCharging = $false; fullyCharged = $false; batterySaver = $false; remainingSec = -1; timeToFullSec = -1; powerMode = 'Equilibrado' }
    try { $pwr = Get-PowerState } catch {}
    $chrome = @{ open = $false; focused = $false; fullscreen = $false; maximized = $false; desktopFocused = $true; fgProc = ''; fgHwnd = '0' }
    try { $chrome = Get-ChromeContext $true } catch {}
    $script:LastPowerKey = "$($pwr.hasBattery)|$($pwr.percent)|$($pwr.pluggedIn)|$($pwr.batterySaver)|$($pwr.remainingSec)|$($pwr.timeToFullSec)|$($pwr.powerMode)"
    $script:LastChromeKey = "$($chrome.open)|$($chrome.focused)|$($chrome.fullscreen)|$($chrome.maximized)|$($chrome.desktopFocused)|$($chrome.fgProc)|$($chrome.fgHwnd)"
    try { $script:LastNetBtKey = Get-NetBtSyncKey } catch {}
    Emit-Json @{
        type = 'system'
        brightness = $br
        wifi = $wifi
        lan = $lan
        bluetooth = $bt
        power = $pwr
        chrome = $chrome
    }
}

# Register OS Event Listeners (Event-Driven, ~0% idle CPU)
$null = Init-SmtcManager

try {
    [AenzoriaAudio.AudioController]::RegisterCallback($script:WakeEvent)
} catch {}

try {
    $brWatcher = New-Object System.Management.ManagementEventWatcher('root\WMI', 'SELECT * FROM WmiMonitorBrightnessEvent')
    Register-ObjectEvent -InputObject $brWatcher -EventName EventArrived -Action { Signal-Work 'brightness' } | Out-Null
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
    Register-ObjectEvent -InputObject ([Microsoft.Win32.SystemEvents]) -EventName PowerModeChanged -Action {
        $script:LastPowerModeCheckAt = [DateTime]::MinValue
        Signal-Work 'power'
        Signal-Work 'time'
    } | Out-Null
    Register-ObjectEvent -InputObject ([Microsoft.Win32.SystemEvents]) -EventName TimeChanged -Action {
        Signal-Work 'time'
    } | Out-Null
} catch {}

$script:LastFastPowerKey = ''
try { $script:LastFastPowerKey = [AenzoriaAudio.PowerController]::GetFastPowerSummary() } catch {}
try { $null = [AenzoriaAudio.WindowContextHelper]::GetMouseButtonsMask() } catch {}

# Initial snapshot + immediate working-set RAM trim
Emit-TimeSync $true
Emit-InputHudIfChanged $true
Emit-AudioState $true
Emit-BrightnessState
Emit-SmtcState $true
Emit-SystemSnapshot $false
try { [AenzoriaAudio.MemoryHelper]::TrimMemory() } catch {}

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

# Main Event-Driven Loop (~0.0% idle CPU: 500ms CoreAudio poll, 2s battery poll, event-driven SMTC)
$script:LastIdleSmtcPoll = [DateTime]::UtcNow
$script:LastFastSmtcPoll = [DateTime]::UtcNow
$script:LastAudioPollAt = [DateTime]::UtcNow
$script:LastPowerFastCheckAt = [DateTime]::UtcNow
$script:LastFgPollAt = [DateTime]::UtcNow
$script:LastBrightPollAt = [DateTime]::UtcNow
$script:LoopStopwatch = [System.Diagnostics.Stopwatch]::StartNew()
$script:LastUtcCheck = [DateTime]::UtcNow
$script:LastStopwatchMs = $script:LoopStopwatch.ElapsedMilliseconds
$script:LastTzId = [TimeZoneInfo]::Local.Id
while ($true) {
    $targetWaitMs = 2500
    $sleepStepMs = if ($script:SmtcActiveFlag) { 100 } else { 150 }
    $waitedMs = 0
    while ($waitedMs -lt $targetWaitMs) {
        if (-not $script:CmdQueue.IsEmpty -or $script:PendingFlags.Count -gt 0) { break }
        if ($script:WakeEvent.WaitOne(0)) { break }
        Start-Sleep -Milliseconds $sleepStepMs
        $waitedMs += $sleepStepMs
        Emit-InputHudIfChanged $false
        Emit-MouseClickIfPressed
        $nowStep = [DateTime]::UtcNow
        if (($nowStep - $script:LastFgPollAt).TotalMilliseconds -ge 160) {
            $script:LastFgPollAt = $nowStep
            Emit-ChromeContextIfChanged $false
        }
        if (($nowStep - $script:LastAudioPollAt).TotalMilliseconds -ge 500) {
            $script:LastAudioPollAt = $nowStep
            try {
                [AenzoriaAudio.AudioController]::SyncDefaultDevice()
                Emit-AudioState $false
            } catch {}
        }
        if (($nowStep - $script:LastPowerFastCheckAt).TotalMilliseconds -ge 2000) {
            $script:LastPowerFastCheckAt = $nowStep
            try {
                $fastPwrStep = [AenzoriaAudio.PowerController]::GetFastPowerSummary()
                $pwrElapsedSec = ($nowStep - $script:LastPowerPollAt).TotalSeconds
                if (($fastPwrStep -and $fastPwrStep -ne $script:LastFastPowerKey) -or $pwrElapsedSec -ge 2.0) {
                    $script:LastFastPowerKey = $fastPwrStep
                    $script:LastPowerPollAt = $nowStep
                    Emit-PowerState $false
                }
            } catch {}
        }
        $smtcPollMs = if ($script:SmtcActiveFlag -or $script:LastSmtcFingerprint -ne 'NONE') { 400 } else { 800 }
        if (($nowStep - $script:LastFastSmtcPoll).TotalMilliseconds -ge $smtcPollMs) {
            $script:LastFastSmtcPoll = $nowStep
            if (Init-SmtcManager) {
                Attach-SmtcSessionEvents $true
            }
            Emit-SmtcState $false
        }
        # Fallback poll for physical brightness keys / Windows Quick Settings (WMI + DDC/CI)
        if ($script:BrightnessMode -eq 'wmi' -and ($nowStep - $script:LastBrightPollAt).TotalMilliseconds -ge 700) {
            $script:LastBrightPollAt = $nowStep
            try {
                $bCheck = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction SilentlyContinue | Where-Object { $_.Active -ne $false } | Select-Object -First 1
                if ($null -eq $bCheck) {
                    $bCheck = Get-WmiObject -Namespace root\wmi -Class WmiMonitorBrightness -ErrorAction SilentlyContinue | Where-Object { $_.Active -ne $false } | Select-Object -First 1
                }
                if ($null -ne $bCheck -and [int]$bCheck.CurrentBrightness -ne $script:LastBrightnessVal) {
                    Signal-Work 'brightness'
                    break
                }
            } catch {}
        } elseif ($script:BrightnessMode -eq 'ddc' -and ($nowStep - $script:LastBrightPollAt).TotalMilliseconds -ge 1400) {
            $script:LastBrightPollAt = $nowStep
            try {
                $ddcNow = [AenzoriaAudio.MonitorController]::GetDdcBrightness()
                if ($ddcNow -ge 0 -and [int]$ddcNow -ne $script:LastBrightnessVal) {
                    Signal-Work 'brightness'
                    break
                }
            } catch {}
        }
    }

    # Detect Windows sleep/wake, manual clock change, or timezone change immediately
    $nowUtcLoop = [DateTime]::UtcNow
    $swNowMs = $script:LoopStopwatch.ElapsedMilliseconds
    $wallDeltaMs = ($nowUtcLoop - $script:LastUtcCheck).TotalMilliseconds
    $swDeltaMs = $swNowMs - $script:LastStopwatchMs
    $script:LastUtcCheck = $nowUtcLoop
    $script:LastStopwatchMs = $swNowMs
    try { [TimeZoneInfo]::ClearCachedData() } catch {}
    $curTzId = [TimeZoneInfo]::Local.Id
    if ($curTzId -ne $script:LastTzId -or [math]::Abs($wallDeltaMs - $swDeltaMs) -gt 3500 -or $wallDeltaMs -lt -1000) {
        $script:LastTzId = $curTzId
        Signal-Work 'time'
    } else {
        Emit-TimeSync $false
    }

    if (($nowUtcLoop - $script:LastAudioPollAt).TotalMilliseconds -ge 500) {
        $script:LastAudioPollAt = $nowUtcLoop
        try {
            [AenzoriaAudio.AudioController]::SyncDefaultDevice()
            Emit-AudioState $false
        } catch {}
    }

    if (($nowUtcLoop - $script:LastPowerFastCheckAt).TotalMilliseconds -ge 2000) {
        $script:LastPowerFastCheckAt = $nowUtcLoop
        try {
            $script:LastFastPowerKey = [AenzoriaAudio.PowerController]::GetFastPowerSummary()
            $script:LastPowerPollAt = $nowUtcLoop
            Emit-PowerState $false
        } catch {}
    }

    if (($nowUtcLoop - $script:LastNetBtPollAt).TotalMilliseconds -ge 2500) {
        $script:LastNetBtPollAt = $nowUtcLoop
        try {
            $nextNetBtKey = Get-NetBtSyncKey
            if ($nextNetBtKey -ne $script:LastNetBtKey) {
                $script:LastNetBtKey = $nextNetBtKey
                Emit-SystemSnapshot $false
            }
        } catch {}
    }

    if ($waitedMs -ge $targetWaitMs) {
        $script:LastIdleSmtcPoll = [DateTime]::UtcNow
        $script:LastFastSmtcPoll = [DateTime]::UtcNow
        if (Init-SmtcManager) {
            Attach-SmtcSessionEvents $true
        }
        Emit-SmtcState $false
        Emit-ChromeContextIfChanged $false
        Trim-BridgeMemory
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
                    $script:LastAudioPollAt = [DateTime]::UtcNow
                    Emit-AudioState $true
                }
                'toggleMute' {
                    $cur = [AenzoriaAudio.AudioController]::GetMute()
                    $target = if ($null -ne $req.value) { [bool]$req.value } else { -not $cur }
                    [AenzoriaAudio.AudioController]::SetMute($target)
                    $script:LastAudioPollAt = [DateTime]::UtcNow
                    Emit-AudioState $true
                }
                'setAudioOutput' {
                    $devId = ([string]$req.id).Trim()
                    if ($devId) {
                        $null = [AenzoriaAudio.AudioController]::SetDefaultDevice($devId)
                        $script:LastAudioOutputScanAt = [DateTime]::MinValue
                        Start-Sleep -Milliseconds 120
                    }
                    $script:LastAudioPollAt = [DateTime]::UtcNow
                    Emit-AudioState $true
                }
                'setBrightness' {
                    $v = [math]::Max(0, [math]::Min(100, [int]$req.value))
                    $null = Set-BrightnessValue $v
                    Emit-BrightnessState
                }
                'smtc' {
                    $sub = [string]$req.action
                    if ($sub -eq 'selectSession') {
                        $script:PreferredSmtcAppId = [string]$req.value
                        $script:LastSmtcFingerprint = ''
                        $script:LastArtworkKey = ''
                        $script:LastArtworkUrl = ''
                        if (Init-SmtcManager) {
                            Attach-SmtcSessionEvents $false
                        }
                    } elseif ($sub -ne 'refresh') {
                        $null = Init-SmtcManager
                        $s = if ($null -ne $script:SmtcManager) { Get-BestSmtcSession } else { $null }
                        $allSessions = if ($null -ne $script:SmtcManager) { $script:SmtcManager.GetSessions() } else { $null }
                        $multiSessions = ($null -ne $allSessions -and $allSessions.Count -gt 1)
                        $targetId = if ($null -ne $s) { [string]$s.SourceAppUserModelId } elseif ($script:PreferredSmtcAppId) { [string]$script:PreferredSmtcAppId } else { '' }
                        $procHint = if ($targetId -match 'spotify') { 'spotify' } elseif ($targetId -match 'chrome') { 'chrome' } elseif ($targetId -match 'edge|msedge') { 'msedge' } elseif ($targetId -match 'vlc') { 'vlc' } elseif ($targetId -match 'firefox') { 'firefox' } elseif ($targetId -match 'brave') { 'brave' } else { '' }
                        $spFallback = Get-SpotifyProcessMediaFallback
                        if (-not $procHint -and $null -ne $spFallback) { $procHint = 'spotify' }

                        $beforeStatus = if ($null -ne $s) { try { [string]($s.GetPlaybackInfo()).PlaybackStatus } catch { '' } } else { '' }
                        $beforeTitle = if ($null -ne $s) {
                            try {
                                $bp = Await-WinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
                                if ($null -ne $bp) { [string]$bp.Title } else { '' }
                            } catch { '' }
                        } else { '' }
                        $beforePosS = if ($null -ne $s) { try { [double]($s.GetTimelineProperties()).Position.TotalSeconds } catch { 0 } } else { 0 }

                        $verifyTransition = {
                            param([string]$kind, [string]$prevSt, [string]$prevTi, [double]$prevP)
                            if ($null -eq $s) { return $false }
                            try {
                                $stNow = [string]($s.GetPlaybackInfo()).PlaybackStatus
                                if ($kind -eq 'play') { return ($stNow -eq 'Playing') }
                                if ($kind -eq 'pause') { return ($stNow -ne 'Playing') }
                                if ($kind -eq 'playPause') { return ($stNow -ne $prevSt) }
                                if ($kind -eq 'next' -or $kind -eq 'prev') {
                                    $np = Await-WinRT ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
                                    $tiNow = if ($null -ne $np) { [string]$np.Title } else { '' }
                                    if ($tiNow -and $tiNow -ne $prevTi) { return $true }
                                    if ($kind -eq 'prev') {
                                        $pNow = try { [double]($s.GetTimelineProperties()).Position.TotalSeconds } catch { $prevP }
                                        if ($prevP -gt 2 -and $pNow -lt ($prevP - 1.5)) { return $true }
                                    }
                                    return $false
                                }
                            } catch {}
                            return $false
                        }

                        if ($sub -eq 'playPause' -or $sub -eq 'play' -or $sub -eq 'pause') {
                            $alreadyAtTarget = ($sub -eq 'play' -and $beforeStatus -eq 'Playing') -or ($sub -eq 'pause' -and $beforeStatus -ne 'Playing' -and $null -ne $s)
                            if (-not $alreadyAtTarget) {
                                $h = $false
                                if ($null -ne $s) {
                                    if ($sub -eq 'play') {
                                        try { $h = [bool](Await-WinRT ($s.TryPlayAsync()) ([bool])) } catch { $h = $false }
                                    } elseif ($sub -eq 'pause') {
                                        try { $h = [bool](Await-WinRT ($s.TryPauseAsync()) ([bool])) } catch { $h = $false }
                                    } else {
                                        try { $h = [bool](Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool])) } catch { $h = $false }
                                    }
                                    if (-not $h) {
                                        if ($sub -eq 'playPause') {
                                            if ($beforeStatus -eq 'Playing') {
                                                try { $h = [bool](Await-WinRT ($s.TryPauseAsync()) ([bool])) } catch { $h = $false }
                                            } else {
                                                try { $h = [bool](Await-WinRT ($s.TryPlayAsync()) ([bool])) } catch { $h = $false }
                                            }
                                        } else {
                                            try { $h = [bool](Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool])) } catch { $h = $false }
                                        }
                                    }
                                }
                                Start-Sleep -Milliseconds 85
                                $changed = & $verifyTransition $sub $beforeStatus $beforeTitle $beforePosS
                                if (-not $changed -and $procHint) {
                                    $appCmd = if ($sub -eq 'play') { 46 } elseif ($sub -eq 'pause') { 47 } else { 14 }
                                    $sentCmd = [AenzoriaAudio.AudioController]::SendAppCommand($procHint, $appCmd)
                                    if (-not $sentCmd -and $appCmd -ne 14) {
                                        $sentCmd = [AenzoriaAudio.AudioController]::SendAppCommand($procHint, 14)
                                    }
                                    if ($sentCmd) {
                                        Start-Sleep -Milliseconds 75
                                        $changed = & $verifyTransition $sub $beforeStatus $beforeTitle $beforePosS
                                    }
                                }
                                if (-not $changed -and (-not $multiSessions -or $null -eq $s -or $procHint -eq 'spotify')) {
                                    [AenzoriaAudio.AudioController]::SendMediaKey(0xB3)
                                    Start-Sleep -Milliseconds 75
                                }
                            }
                        } elseif ($sub -eq 'next' -or $sub -eq 'prev') {
                            $h = $false
                            if ($null -ne $s) {
                                if ($sub -eq 'next') {
                                    try { $h = [bool](Await-WinRT ($s.TrySkipNextAsync()) ([bool])) } catch { $h = $false }
                                } else {
                                    try { $h = [bool](Await-WinRT ($s.TrySkipPreviousAsync()) ([bool])) } catch { $h = $false }
                                }
                            }
                            Start-Sleep -Milliseconds 95
                            $changed = & $verifyTransition $sub $beforeStatus $beforeTitle $beforePosS
                            if (-not $changed -and $procHint) {
                                $appCmd = if ($sub -eq 'next') { 11 } else { 12 }
                                $sentCmd = [AenzoriaAudio.AudioController]::SendAppCommand($procHint, $appCmd)
                                if ($sentCmd) {
                                    Start-Sleep -Milliseconds 85
                                    $changed = & $verifyTransition $sub $beforeStatus $beforeTitle $beforePosS
                                }
                            }
                            if (-not $changed -and (-not $multiSessions -or $null -eq $s -or $procHint -eq 'spotify')) {
                                $vk = if ($sub -eq 'next') { 0xB0 } else { 0xB1 }
                                [AenzoriaAudio.AudioController]::SendMediaKey($vk)
                                Start-Sleep -Milliseconds 85
                            }
                        } elseif ($sub -eq 'seek' -and $null -ne $s) {
                            try {
                                $timelineNow = $s.GetTimelineProperties()
                                $startTicks = [int64]$timelineNow.StartTime.Ticks
                                $endTicks = [int64]$timelineNow.EndTime.Ticks
                                $baseSec = if ($timelineNow.StartTime.TotalSeconds -gt 0) { [double]$timelineNow.StartTime.TotalSeconds } else { 0 }
                                $ticks = [int64](($baseSec + [math]::Max(0, [double]$req.value)) * 10000000)
                                if ($endTicks -gt $startTicks) {
                                    if ($ticks -lt $startTicks) { $ticks = $startTicks }
                                    if ($ticks -gt $endTicks) { $ticks = $endTicks }
                                }
                                $null = Await-WinRT ($s.TryChangePlaybackPositionAsync($ticks)) ([bool])
                            } catch {}
                        } elseif ($sub -eq 'shuffle' -and $null -ne $s) {
                            try { $null = Await-WinRT ($s.TryChangeShuffleActiveAsync([bool]$req.value)) ([bool]) } catch {}
                        } elseif ($sub -eq 'repeat' -and $null -ne $s) {
                            try {
                                $mode = if ([bool]$req.value) { [Windows.Media.MediaPlaybackAutoRepeatMode]::Track } else { [Windows.Media.MediaPlaybackAutoRepeatMode]::None }
                                $okRep = [bool](Await-WinRT ($s.TryChangeAutoRepeatModeAsync($mode)) ([bool]))
                                if (-not $okRep -and [bool]$req.value) {
                                    $null = Await-WinRT ($s.TryChangeAutoRepeatModeAsync([Windows.Media.MediaPlaybackAutoRepeatMode]::List)) ([bool])
                                }
                            } catch {}
                        }
                        if ($sub -eq 'seek' -or $sub -eq 'shuffle' -or $sub -eq 'repeat') {
                            Start-Sleep -Milliseconds 90
                        }
                    }
                    if (Init-SmtcManager) {
                        Attach-SmtcSessionEvents $false
                    }
                    $script:LastFastSmtcPoll = [DateTime]::UtcNow
                    Emit-SmtcState $true
                }
                'toggleWifi' {
                    $targetOn = [bool]$req.value
                    $toggled = $false
                    try {
                        $null = Await-WinRT ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus])
                        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
                        foreach ($r in $radios) {
                            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::WiFi) {
                                $state = if ($targetOn) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
                                $acc = Await-WinRT ($r.SetStateAsync($state)) ([Windows.Devices.Radios.RadioAccessStatus])
                                if ([string]$acc -eq 'Allowed') { $toggled = $true }
                            }
                        }
                    } catch {}
                    if (-not $toggled) {
                        try {
                            $wifiAd = Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object {
                                $_.InterfaceDescription -match 'Wi-Fi|Wireless|802\.11|WLAN' -or $_.Name -match 'Wi-?Fi|WLAN'
                            } | Select-Object -First 1
                            if ($null -ne $wifiAd) {
                                $errAction = $null
                                if ($targetOn) {
                                    Enable-NetAdapter -Name $wifiAd.Name -Confirm:$false -ErrorAction SilentlyContinue -ErrorVariable errAction | Out-Null
                                } else {
                                    Disable-NetAdapter -Name $wifiAd.Name -Confirm:$false -ErrorAction SilentlyContinue -ErrorVariable errAction | Out-Null
                                }
                                if ($errAction -and $errAction.Count -gt 0) {
                                    $adSafe = $wifiAd.Name -replace "'", "''"
                                    $verbCmd = if ($targetOn) { "Enable-NetAdapter -Name '$adSafe' -Confirm:`$false" } else { "Disable-NetAdapter -Name '$adSafe' -Confirm:`$false" }
                                    Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', $verbCmd) -Verb RunAs -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue | Out-Null
                                }
                            }
                        } catch {}
                    }
                    Start-Sleep -Milliseconds 350
                    Emit-SystemSnapshot $false
                }
                'scanWifi' {
                    Emit-SystemSnapshot $true
                }
                'connectWifi' {
                    $ssid = ([string]$req.ssid).Trim()
                    if ($ssid.Length -gt 0 -and $ssid.Length -le 64 -and $ssid -notmatch '[\r\n"&|<>^]') {
                        & netsh.exe wlan connect "name=$ssid" | Out-Null
                        Start-Sleep -Milliseconds 650
                    }
                    Emit-SystemSnapshot $true
                }
                'toggleBluetooth' {
                    $targetOn = [bool]$req.value
                    try {
                        $null = Await-WinRT ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus])
                        $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
                        foreach ($r in $radios) {
                            if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::Bluetooth) {
                                $state = if ($targetOn) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
                                $null = Await-WinRT ($r.SetStateAsync($state)) ([Windows.Devices.Radios.RadioAccessStatus])
                            }
                        }
                    } catch {}
                    Start-Sleep -Milliseconds 400
                    Emit-SystemSnapshot $false
                }
                'toggleBluetoothDevice' {
                    $devId = [string]$req.id
                    $connect = [bool]$req.connect
                    $didWinRt = $false

                    # Ensure Bluetooth radio is ON before attempting device connection
                    if ($connect) {
                        try {
                            $radios = Await-WinRT ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
                            foreach ($r in $radios) {
                                if ($r.Kind -eq [Windows.Devices.Radios.RadioKind]::Bluetooth -and $r.State -ne [Windows.Devices.Radios.RadioState]::On) {
                                    $null = Await-WinRT ($r.SetStateAsync([Windows.Devices.Radios.RadioState]::On)) ([Windows.Devices.Radios.RadioAccessStatus])
                                    Start-Sleep -Milliseconds 450
                                }
                            }
                        } catch {}
                    }

                    if ($devId.StartsWith('WINRT_BT::')) {
                        $rawId = $devId.Substring(10)
                        try {
                            $btDev = Await-WinRT ([Windows.Devices.Bluetooth.BluetoothDevice]::FromIdAsync($rawId)) ([Windows.Devices.Bluetooth.BluetoothDevice])
                            if ($null -ne $btDev) {
                                if ($connect) {
                                    $null = Await-WinRT ($btDev.GetRfcommServicesAsync([Windows.Devices.Bluetooth.BluetoothCacheMode]::Uncached)) ([Windows.Devices.Bluetooth.Rfcomm.RfcommDeviceServicesResult])
                                    $didWinRt = $true
                                }
                                $btDev.Dispose()
                            }
                        } catch {}
                    } elseif ($devId.StartsWith('WINRT_BLE::')) {
                        $rawId = $devId.Substring(11)
                        try {
                            $bleDev = Await-WinRT ([Windows.Devices.Bluetooth.BluetoothLEDevice]::FromIdAsync($rawId)) ([Windows.Devices.Bluetooth.BluetoothLEDevice])
                            if ($null -ne $bleDev) {
                                if ($connect) {
                                    $null = Await-WinRT ($bleDev.GetGattServicesAsync([Windows.Devices.Bluetooth.BluetoothCacheMode]::Uncached)) ([Windows.Devices.Bluetooth.GenericAttributeProfile.GattDeviceServicesResult])
                                    $didWinRt = $true
                                }
                                $bleDev.Dispose()
                            }
                        } catch {}
                    }

                    if ((-not $didWinRt) -or (-not $connect)) {
                        $pnpId = if ($devId -match '^(BTHENUM|BTHLE|BTHLEDEVICE)\\[A-Za-z0-9_\\&-]+$') { $devId } else { '' }
                        if ($pnpId) {
                            try {
                                if ($connect) {
                                    Enable-PnpDevice -InstanceId $pnpId -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
                                } else {
                                    Disable-PnpDevice -InstanceId $pnpId -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
                                }
                            } catch {}
                        }
                    }

                    Start-Sleep -Milliseconds 500
                    Emit-SystemSnapshot $false
                }
                'refreshPower' {
                    $script:LastPowerModeCheckAt = [DateTime]::MinValue
                    Emit-PowerState $true
                }
                'refreshSystem' {
                    $script:LastPowerModeCheckAt = [DateTime]::MinValue
                    Emit-TimeSync $true
                    Emit-AudioState $true
                    Emit-BrightnessState
                    Emit-SmtcState $true
                    Emit-SystemSnapshot ([bool]$req.scanWifi)
                }
                'rpc' {
                    $reqId = [string]$req.id
                    $op = [string]$req.op
                    $rpcArgs = $req.args
                    try {
                        switch ($op) {
                            'launchApp' {
                                $q = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.query) { ([string]$rpcArgs.query).Trim() } else { '' }
                                if ([string]::IsNullOrWhiteSpace($q)) {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = 'Nombre de aplicación vacío' }
                                    break
                                }
                                $launchedName = ''
                                $method = ''

                                # 1) Registry App Paths (Chrome, WinWord, Excel, PowerPnt, Code, Spotify, etc.)
                                $regRoots = @(
                                    'HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths',
                                    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths',
                                    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths'
                                )
                                $candidates = @($q)
                                if (-not $q.ToLowerInvariant().EndsWith('.exe')) { $candidates += "$q.exe" }
                                foreach ($root in $regRoots) {
                                    if ($launchedName) { break }
                                    if (-not (Test-Path $root)) { continue }
                                    $items = Get-ChildItem -Path $root -ErrorAction SilentlyContinue
                                    foreach ($item in $items) {
                                        $keyName = $item.PSChildName
                                        $matchedCand = $false
                                        foreach ($c in $candidates) {
                                            if ($keyName -ieq $c -or $keyName -like "*$q*") { $matchedCand = $true; break }
                                        }
                                        if ($matchedCand) {
                                            try {
                                                $exePath = (Get-ItemProperty -Path $item.PSPath -ErrorAction SilentlyContinue).'(default)'
                                                if ($exePath) {
                                                    $cleanExe = $exePath.Trim().Trim('"')
                                                    if (Test-Path $cleanExe) {
                                                        Start-Process -FilePath $cleanExe -ErrorAction Stop | Out-Null
                                                        $launchedName = $keyName
                                                        $method = 'app-paths'
                                                        break
                                                    }
                                                }
                                            } catch {}
                                        }
                                    }
                                }

                                # 2) Microsoft Store / UWP / Start Menu AppsFolder
                                if (-not $launchedName) {
                                    try {
                                        $apps = @(Get-StartApps -ErrorAction SilentlyContinue)
                                        $hit = $apps | Where-Object { $_.Name -ieq $q } | Select-Object -First 1
                                        if ($null -eq $hit) {
                                            $hit = $apps | Where-Object { $_.Name -like "$q*" } | Select-Object -First 1
                                        }
                                        if ($null -eq $hit) {
                                            $hit = $apps | Where-Object { $_.Name -like "*$q*" } | Select-Object -First 1
                                        }
                                        if ($null -ne $hit -and -not [string]::IsNullOrWhiteSpace($hit.AppID)) {
                                            Start-Process -FilePath 'explorer.exe' -ArgumentList ("shell:AppsFolder\" + $hit.AppID) -ErrorAction Stop | Out-Null
                                            $launchedName = [string]$hit.Name
                                            $method = 'apps-folder'
                                        }
                                    } catch {}
                                }

                                # 3) Executable in PATH
                                if (-not $launchedName) {
                                    try {
                                        $cmdHit = Get-Command -Name $q -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
                                        if ($null -eq $cmdHit -and -not $q.ToLowerInvariant().EndsWith('.exe')) {
                                            $cmdHit = Get-Command -Name "$q.exe" -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
                                        }
                                        if ($null -ne $cmdHit -and $cmdHit.Source) {
                                            Start-Process -FilePath $cmdHit.Source -ErrorAction Stop | Out-Null
                                            $launchedName = [string]$cmdHit.Name
                                            $method = 'path-cmd'
                                        }
                                    } catch {}
                                }

                                if ($launchedName) {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ name = $launchedName; method = $method } }
                                } else {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "No encontré '$q' instalada en Windows." }
                                }
                            }
                            'getSystemStats' {
                                $cpuPct = 0
                                $cpuName = ''
                                try {
                                    $procs = @(Get-CimInstance -ClassName Win32_Processor -ErrorAction SilentlyContinue)
                                    if ($procs.Count -gt 0) {
                                        $cpuName = ([string]$procs[0].Name).Trim()
                                        $avg = ($procs | Measure-Object -Property LoadPercentage -Average).Average
                                        if ($null -ne $avg) { $cpuPct = [math]::Round([double]$avg) }
                                    }
                                } catch {}

                                $ramTotalGb = 0
                                $ramUsedGb = 0
                                $ramFreeGb = 0
                                try {
                                    $osInfo = Get-CimInstance -ClassName Win32_OperatingSystem -ErrorAction SilentlyContinue | Select-Object -First 1
                                    if ($null -ne $osInfo) {
                                        $totKb = [double]$osInfo.TotalVisibleMemorySize
                                        $freeKb = [double]$osInfo.FreePhysicalMemory
                                        $ramTotalGb = [math]::Round($totKb / 1048576.0, 1)
                                        $ramFreeGb = [math]::Round($freeKb / 1048576.0, 1)
                                        $ramUsedGb = [math]::Round(($totKb - $freeKb) / 1048576.0, 1)
                                    }
                                } catch {}

                                $diskFreeGb = 0
                                $diskTotalGb = 0
                                try {
                                    $drv = Get-PSDrive -Name C -ErrorAction SilentlyContinue
                                    if ($null -ne $drv) {
                                        $diskFreeGb = [math]::Round(([double]$drv.Free) / 1GB, 1)
                                        $diskTotalGb = [math]::Round(([double]($drv.Used + $drv.Free)) / 1GB, 1)
                                    }
                                } catch {}

                                $vol = if ($script:LastValidVol -ge 0) { $script:LastValidVol } else { 75 }
                                $muted = $false
                                try {
                                    $readVol = [AenzoriaAudio.AudioController]::GetVolume()
                                    if ($readVol -ge 0 -and $readVol -le 100) {
                                        $vol = $readVol
                                        $script:LastValidVol = $readVol
                                    }
                                    $muted = [AenzoriaAudio.AudioController]::GetMute()
                                } catch {}
                                $br = Get-BrightnessState
                                $pwr = Get-PowerState
                                $wifi = Get-WifiState $false
                                $bt = Get-BluetoothState

                                Emit-Json @{
                                    type = 'rpc'
                                    id = $reqId
                                    ok = $true
                                    data = @{
                                        cpuPercent = $cpuPct
                                        cpuName = $cpuName
                                        ramUsedGb = $ramUsedGb
                                        ramTotalGb = $ramTotalGb
                                        ramFreeGb = $ramFreeGb
                                        diskFreeGb = $diskFreeGb
                                        diskTotalGb = $diskTotalGb
                                        volume = $vol
                                        muted = $muted
                                        brightness = $br
                                        power = $pwr
                                        wifi = @{ enabled = $wifi.enabled; connected = $wifi.connected; ssid = $wifi.ssid; signal = $wifi.signal; ip = $wifi.ip }
                                        bluetooth = @{ supported = $bt.supported; enabled = $bt.enabled }
                                    }
                                }
                            }
                            'trashFile' {
                                $target = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.path) { ([string]$rpcArgs.path).Trim() } else { '' }
                                if ([string]::IsNullOrWhiteSpace($target) -or -not (Test-Path -LiteralPath $target)) {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = 'El archivo o carpeta no existe.' }
                                    break
                                }
                                Add-Type -AssemblyName Microsoft.VisualBasic -ErrorAction SilentlyContinue
                                $item = Get-Item -LiteralPath $target -Force -ErrorAction Stop
                                if ($item.PSIsContainer) {
                                    [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory(
                                        $item.FullName,
                                        [Microsoft.VisualBasic.FileIO.UIOption]::OnlyErrorDialogs,
                                        [Microsoft.VisualBasic.FileIO.RecycleOption]::SendToRecycleBin
                                    )
                                } else {
                                    [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile(
                                        $item.FullName,
                                        [Microsoft.VisualBasic.FileIO.UIOption]::OnlyErrorDialogs,
                                        [Microsoft.VisualBasic.FileIO.RecycleOption]::SendToRecycleBin
                                    )
                                }
                                Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ deleted = $item.FullName; recycleBin = $true } }
                            }
                            'powerAction' {
                                $mode = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.mode) { ([string]$rpcArgs.mode).ToLowerInvariant() } else { '' }
                                if ($mode -eq 'shutdown') {
                                    Start-Process -FilePath 'shutdown.exe' -ArgumentList '/s', '/t', '5' -WindowStyle Hidden
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ mode = 'shutdown'; delaySec = 5 } }
                                } elseif ($mode -eq 'restart') {
                                    Start-Process -FilePath 'shutdown.exe' -ArgumentList '/r', '/t', '5' -WindowStyle Hidden
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ mode = 'restart'; delaySec = 5 } }
                                } else {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = 'Acción de energía no válida.' }
                                }
                            }
                            'listProcesses' {
                                $list = @()
                                $procs = Get-Process -ErrorAction SilentlyContinue | Where-Object {
                                    $_.MainWindowHandle -ne [IntPtr]::Zero -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle)
                                } | Sort-Object ProcessName
                                foreach ($p in $procs) {
                                    $list += @{
                                        pid = [int]$p.Id
                                        name = [string]$p.ProcessName
                                        title = [string]$p.MainWindowTitle
                                        memoryMb = [math]::Round(($p.WorkingSet64 / 1MB), 1)
                                        responding = [bool]$p.Responding
                                    }
                                    if ($list.Count -ge 40) { break }
                                }
                                Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ processes = $list; count = $list.Count } }
                            }
                            'windowAction' {
                                $q = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.query) { ([string]$rpcArgs.query).Trim() } else { '' }
                                $act = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.action) { ([string]$rpcArgs.action).Trim().ToLowerInvariant() } else { 'focus' }
                                if ([string]::IsNullOrWhiteSpace($q)) {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = 'Especifica el nombre de la aplicación o ventana.' }
                                    break
                                }
                                $qLow = $q.ToLowerInvariant()
                                $procAliasMap = @{
                                    'word' = @('winword'); 'microsoft word' = @('winword');
                                    'excel' = @('excel'); 'microsoft excel' = @('excel');
                                    'powerpoint' = @('powerpnt'); 'power point' = @('powerpnt');
                                    'chrome' = @('chrome'); 'google chrome' = @('chrome');
                                    'edge' = @('msedge'); 'microsoft edge' = @('msedge');
                                    'vscode' = @('code'); 'vs code' = @('code'); 'visual studio code' = @('code');
                                    'bloc de notas' = @('notepad'); 'calculadora' = @('calculatorapp', 'calc');
                                    'explorador' = @('explorer'); 'terminal' = @('windowsterminal', 'wt', 'powershell', 'cmd');
                                    'administrador de tareas' = @('taskmgr');
                                }
                                $aliasTerms = if ($procAliasMap.ContainsKey($qLow)) { $procAliasMap[$qLow] } else { @($qLow) }
                                $allProcs = @(Get-Process -ErrorAction SilentlyContinue)
                                $matched = @($allProcs | Where-Object {
                                    $pn = ([string]$_.ProcessName).ToLowerInvariant()
                                    $wt = ([string]$_.MainWindowTitle).ToLowerInvariant()
                                    $okMatch = $false
                                    foreach ($term in $aliasTerms) {
                                        if ($pn -eq $term -or $pn -like "*$term*" -or ($wt -and $wt -like "*$term*")) {
                                            $okMatch = $true
                                            break
                                        }
                                    }
                                    if (-not $okMatch -and ($pn -like "*$qLow*" -or ($wt -and $wt -like "*$qLow*"))) {
                                        $okMatch = $true
                                    }
                                    $okMatch
                                })
                                if ($matched.Count -eq 0) {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "No encontré ningún proceso o ventana abierta para '$q'." }
                                    break
                                }
                                $withWnd = @($matched | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero })
                                $primary = if ($withWnd.Count -gt 0) { $withWnd[0] } else { $matched[0] }
                                $affected = @()

                                if ($act -eq 'focus' -or $act -eq 'switch') {
                                    if ($primary.MainWindowHandle -eq [IntPtr]::Zero) {
                                        Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "'$($primary.ProcessName)' está ejecutándose en segundo plano sin ventana visible." }
                                        break
                                    }
                                    $okFocus = [AenzoriaAudio.WindowContextHelper]::FocusWindowHandle($primary.MainWindowHandle)
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ action = 'focus'; process = [string]$primary.ProcessName; title = [string]$primary.MainWindowTitle; focused = $okFocus } }
                                } elseif ($act -eq 'minimize') {
                                    foreach ($m in $withWnd) {
                                        $null = [AenzoriaAudio.WindowContextHelper]::MinimizeWindowHandle($m.MainWindowHandle)
                                        $affected += [string]$m.ProcessName
                                    }
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = ($affected.Count -gt 0); data = @{ action = 'minimize'; processes = $affected } }
                                } elseif ($act -eq 'maximize') {
                                    $okMax = [AenzoriaAudio.WindowContextHelper]::MaximizeWindowHandle($primary.MainWindowHandle)
                                    $null = [AenzoriaAudio.WindowContextHelper]::FocusWindowHandle($primary.MainWindowHandle)
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $okMax; data = @{ action = 'maximize'; process = [string]$primary.ProcessName; title = [string]$primary.MainWindowTitle } }
                                } elseif ($act -eq 'restore') {
                                    $okRest = [AenzoriaAudio.WindowContextHelper]::RestoreWindowHandle($primary.MainWindowHandle)
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $okRest; data = @{ action = 'restore'; process = [string]$primary.ProcessName } }
                                } elseif ($act -eq 'close' -or $act -eq 'kill') {
                                    $closedNames = @()
                                    $needForce = ($act -eq 'kill')
                                    if (-not $needForce) {
                                        foreach ($m in $withWnd) {
                                            try {
                                                if ($m.CloseMainWindow()) {
                                                    $closedNames += [string]$m.ProcessName
                                                }
                                            } catch {}
                                        }
                                        if ($closedNames.Count -eq 0) { $needForce = $true }
                                    }
                                    if ($needForce) {
                                        foreach ($m in $matched) {
                                            if ($m.Id -eq $PID) { continue }
                                            try {
                                                Stop-Process -Id $m.Id -Force -ErrorAction Stop
                                                $closedNames += [string]$m.ProcessName
                                            } catch {
                                                try {
                                                    Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-Command', "Stop-Process -Id $($m.Id) -Force") -Verb RunAs -WindowStyle Hidden -Wait -ErrorAction SilentlyContinue | Out-Null
                                                    $closedNames += [string]$m.ProcessName
                                                } catch {}
                                            }
                                        }
                                    }
                                    $uniqueClosed = @($closedNames | Select-Object -Unique)
                                    if ($uniqueClosed.Count -gt 0) {
                                        Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ action = $act; closed = $uniqueClosed } }
                                    } else {
                                        Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "No se pudo cerrar '$q'." }
                                    }
                                } else {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "Acción de ventana desconocida: $act" }
                                }
                            }
                            'systemPowerMode' {
                                $act = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.action) { ([string]$rpcArgs.action).Trim().ToLowerInvariant() } else { '' }
                                $enabled = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.enabled) { [bool]$rpcArgs.enabled } else { $true }
                                if ($act -eq 'lock') {
                                    $okLock = [AenzoriaAudio.WindowContextHelper]::LockScreen()
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $okLock; data = @{ action = 'lock' } }
                                } elseif ($act -eq 'sleep') {
                                    Start-Job -ScriptBlock {
                                        Start-Sleep -Milliseconds 350
                                        Add-Type -AssemblyName System.Windows.Forms
                                        [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) | Out-Null
                                    } | Out-Null
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ action = 'sleep' } }
                                } elseif ($act -eq 'dnd') {
                                    try {
                                        $notifPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings'
                                        if (-not (Test-Path $notifPath)) { New-Item -Path $notifPath -Force | Out-Null }
                                        $toastVal = if ($enabled) { 0 } else { 1 }
                                        Set-ItemProperty -Path $notifPath -Name 'NOC_GLOBAL_SETTING_TOASTS_ENABLED' -Value $toastVal -Type DWord -Force
                                        Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ action = 'dnd'; enabled = $enabled } }
                                    } catch {
                                        Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = 'No se pudo cambiar el modo No Molestar.' }
                                    }
                                } elseif ($act -eq 'night_light') {
                                    $changed = $false
                                    try {
                                        $csKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate'
                                        if (Test-Path $csKey) {
                                            $data = (Get-ItemProperty -Path $csKey -Name 'Data' -ErrorAction Stop).Data
                                            if ($data -and $data.Length -gt 24) {
                                                $isOn = ($data[18] -eq 0x15)
                                                if ($enabled -and -not $isOn) {
                                                    $newData = New-Object byte[] ($data.Length + 2)
                                                    [Array]::Copy($data, 0, $newData, 0, 22)
                                                    $newData[18] = 0x15
                                                    $newData[22] = 0x10; $newData[23] = 0x00
                                                    [Array]::Copy($data, 22, $newData, 24, $data.Length - 22)
                                                    Set-ItemProperty -Path $csKey -Name 'Data' -Value $newData -Type Binary -Force
                                                    $changed = $true
                                                } elseif (-not $enabled -and $isOn) {
                                                    $newData = New-Object byte[] ($data.Length - 2)
                                                    [Array]::Copy($data, 0, $newData, 0, 22)
                                                    $newData[18] = 0x13
                                                    [Array]::Copy($data, 24, $newData, 22, $data.Length - 24)
                                                    Set-ItemProperty -Path $csKey -Name 'Data' -Value $newData -Type Binary -Force
                                                    $changed = $true
                                                } else {
                                                    $changed = $true
                                                }
                                            }
                                        }
                                    } catch {}
                                    if (-not $changed) {
                                        Start-Process -FilePath 'ms-settings:nightlight' -ErrorAction SilentlyContinue | Out-Null
                                    }
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ action = 'night_light'; enabled = $enabled; direct = $changed } }
                                } else {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "Modo de sistema desconocido: $act" }
                                }
                            }
                            'searchFilesDeep' {
                                $q = if ($null -ne $rpcArgs -and $null -ne $rpcArgs.query) { ([string]$rpcArgs.query).Trim() } else { '' }
                                if ([string]::IsNullOrWhiteSpace($q)) {
                                    Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = 'Consulta vacía' }
                                    break
                                }
                                $found = @()
                                $drives = @([System.IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' -and $_.IsReady } | ForEach-Object { $_.RootDirectory.FullName })
                                $pattern = "*$q*"
                                foreach ($drv in $drives) {
                                    if ($found.Count -ge 12) { break }
                                    try {
                                        $topItems = Get-ChildItem -LiteralPath $drv -Filter $pattern -Depth 2 -ErrorAction SilentlyContinue | Where-Object {
                                            $_.FullName -notmatch '\\(Windows|ProgramData|\$Recycle\.Bin|node_modules|\.git)\\'
                                        } | Select-Object -First 8
                                        foreach ($it in $topItems) {
                                            $found += @{ name = [string]$it.Name; path = [string]$it.FullName; isDir = [bool]$it.PSIsContainer }
                                        }
                                    } catch {}
                                }
                                Emit-Json @{ type = 'rpc'; id = $reqId; ok = $true; data = @{ matches = $found } }
                            }
                            default {
                                Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = "Operación RPC desconocida: $op" }
                            }
                        }
                    } catch {
                        Emit-Json @{ type = 'rpc'; id = $reqId; ok = $false; error = [string]$_.Exception.Message }
                    }
                }
            }
        } catch {}
    }

    try {
        if ([AenzoriaAudio.AudioController]::ConsumeDirty()) {
            $script:LastAudioPollAt = [DateTime]::UtcNow
            Emit-AudioState $true
        }
    } catch {}

    $dummy = $false
    if ($script:PendingFlags.TryRemove('smtc-reattach', [ref]$dummy)) {
        Attach-SmtcSessionEvents
        Emit-SmtcState $true
    }
    if ($script:PendingFlags.TryRemove('smtc', [ref]$dummy)) {
        Emit-SmtcState $true
    }
    if ($script:PendingFlags.TryRemove('brightness', [ref]$dummy)) {
        Emit-BrightnessState
    }
    if ($script:PendingFlags.TryRemove('power', [ref]$dummy)) {
        Emit-PowerState $true
    }
    if ($script:PendingFlags.TryRemove('system', [ref]$dummy)) {
        Emit-SystemSnapshot $false
        Trim-BridgeMemory
    }
    if ($script:PendingFlags.TryRemove('time', [ref]$dummy)) {
        Emit-TimeSync $true
    }
}

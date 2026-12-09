import type KoffiModule from 'koffi';
import type { DisplayBounds } from '@aurawall/shared';

const GWL_STYLE = -16;
const GWL_EXSTYLE = -20;

const WS_CHILD = 0x40000000n;
const WS_VISIBLE = 0x10000000n;
const WS_POPUP = 0x80000000n;
const WS_CAPTION = 0x00c00000n;
const WS_THICKFRAME = 0x00040000n;
const WS_BORDER = 0x00800000n;
const WS_DLGFRAME = 0x00400000n;
const WS_SYSMENU = 0x00080000n;
const WS_MINIMIZEBOX = 0x00020000n;
const WS_MAXIMIZEBOX = 0x00010000n;
const WS_MAXIMIZE = 0x01000000n;

const WS_EX_DLGMODALFRAME = 0x00000001n;
const WS_EX_TRANSPARENT = 0x00000020n;
const WS_EX_TOOLWINDOW = 0x00000080n;
const WS_EX_WINDOWEDGE = 0x00000100n;
const WS_EX_CLIENTEDGE = 0x00000200n;
const WS_EX_STATICEDGE = 0x00020000n;
const WS_EX_APPWINDOW = 0x00040000n;
const WS_EX_LAYERED = 0x00080000n;
const WS_EX_NOACTIVATE = 0x08000000n;

const LWA_ALPHA = 0x00000002;
const SMTO_NORMAL = 0x0000;
const SWP_NOSIZE = 0x0001;
const SWP_NOMOVE = 0x0002;
const SWP_NOZORDER = 0x0004;
const SWP_NOACTIVATE = 0x0010;
const SWP_FRAMECHANGED = 0x0020;
const SWP_SHOWWINDOW = 0x0040;
const SW_HIDE = 0;
const MONITOR_DEFAULTTONEAREST = 0x00000002;
const SPI_SETDESKWALLPAPER = 0x0014;
const SPIF_SENDCHANGE = 0x0002;

const DWMWA_EXTENDED_FRAME_BOUNDS = 9;
const DWMWA_CLOAKED = 14;
const DWMWA_WINDOW_CORNER_PREFERENCE = 33;
const DWMWCP_DONOTROUND = 1;
const DWMWA_BORDER_COLOR = 34;
const DWMWA_COLOR_NONE = 0xfffffffe;

const GW_HWNDNEXT = 2;

const QUNS_RUNNING_D3D_FULL_SCREEN = 3;
const QUNS_PRESENTATION_MODE = 4;

const COVER_TOLERANCE_PX = 4;
const TASKBAR_MIN_GAP_PX = 16;
const MIN_FULLSCREEN_WINDOW_SIZE = 200;
const OCCLUSION_WORK_AREA_RATIO = 0.75;
const MAX_ZORDER_SCAN_WINDOWS = 256;

const IGNORED_FULLSCREEN_CLASSES = new Set([
  'Progman',
  'WorkerW',
  'Shell_TrayWnd',
  'Shell_SecondaryTrayWnd',
  'Windows.UI.Core.CoreWindow',
  'ForegroundStaging',
  'EdgeUiInputTopWndClass',
  'EdgeUiInputWndClass',
  'ApplicationManager_ImmersiveShellWindow',
  'TaskListThumbnailWnd',
  'NotifyIconOverflowWindow',
  'MultitaskingViewFrame',
  'XamlExplorerHostIslandWindow',
  'Shell_InputSwitchTopLevelWindow',
  'DummyDWMListenerWindow',
]);

export interface Win32Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface FullscreenHeuristicInput {
  isZoomed: boolean;
  style: number | bigint;
  winRect: Win32Rect;
  monitorRect: Win32Rect;
  workRect: Win32Rect;
  className?: string;
}

export type Win32Handle = number | bigint;

interface Win32Bindings {
  FindWindowW: (lpClassName: string | null, lpWindowName: string | null) => Win32Handle;
  FindWindowExW: (
    hWndParent: Win32Handle,
    hWndChildAfter: Win32Handle,
    lpszClass: string | null,
    lpszWindow: string | null
  ) => Win32Handle;
  SetParent: (hWndChild: Win32Handle, hWndNewParent: Win32Handle) => Win32Handle;
  SendMessageTimeoutW: (
    hWnd: Win32Handle,
    Msg: number,
    wParam: number,
    lParam: number,
    fuFlags: number,
    uTimeout: number,
    lpdwResult: Array<number | bigint> | null
  ) => number;
  SetWindowPos: (
    hWnd: Win32Handle,
    hWndInsertAfter: Win32Handle,
    X: number,
    Y: number,
    cx: number,
    cy: number,
    uFlags: number
  ) => boolean;
  ShowWindow: (hWnd: Win32Handle, nCmdShow: number) => boolean;
  GetWindowLongPtrW: (hWnd: Win32Handle, nIndex: number) => number | bigint;
  SetWindowLongPtrW: (hWnd: Win32Handle, nIndex: number, dwNewLong: number | bigint) => number | bigint;
  SetLayeredWindowAttributes: (
    hWnd: Win32Handle,
    crKey: number,
    bAlpha: number,
    dwFlags: number
  ) => boolean;
  DwmSetWindowAttribute?: (
    hWnd: Win32Handle,
    dwAttribute: number,
    pvAttribute: Uint32Array,
    cbAttribute: number
  ) => number;
  DwmGetWindowAttributeRect?: (
    hWnd: Win32Handle,
    dwAttribute: number,
    pvAttribute: Win32Rect,
    cbAttribute: number
  ) => number;
  DwmGetWindowAttributeU32?: (
    hWnd: Win32Handle,
    dwAttribute: number,
    pvAttribute: number[],
    cbAttribute: number
  ) => number;
  SHQueryUserNotificationState?: (pquns: number[]) => number;
  IsZoomed: (hWnd: Win32Handle) => boolean;
  IsWindowVisible: (hWnd: Win32Handle) => boolean;
  IsIconic: (hWnd: Win32Handle) => boolean;
  GetTopWindow: (hWnd: Win32Handle) => Win32Handle;
  GetWindow: (hWnd: Win32Handle, uCmd: number) => Win32Handle;
  EnumWindows: (lpEnumFunc: unknown, lParam: number) => boolean;
  GetLastInputInfo: (plii: { cbSize: number; dwTime: number }) => boolean;
  GetTickCount: () => number;
  GetForegroundWindow: () => Win32Handle;
  GetWindowRect: (
    hWnd: Win32Handle,
    lpRect: { left: number; top: number; right: number; bottom: number }
  ) => boolean;
  GetClassNameW: (hWnd: Win32Handle, lpClassName: Buffer, nMaxCount: number) => number;
  MonitorFromWindow: (hWnd: Win32Handle, dwFlags: number) => Win32Handle;
  GetMonitorInfoW: (hMonitor: Win32Handle, lpmi: Record<string, unknown>) => boolean;
  GetWindowThreadProcessId: (hWnd: Win32Handle, lpdwProcessId: number[]) => number;
  SystemParametersInfoW: (
    uiAction: number,
    uiParam: number,
    pvParam: unknown,
    fWinIni: number
  ) => boolean;
  EnumWindowsCallbackProto: unknown;
}

let cachedBindings: Win32Bindings | null = null;
let cachedKoffi: typeof KoffiModule | null = null;
let loadAttempted = false;
let detectedEngineMode: 'win32-progman-24h2' | 'win32-workerw' | 'fallback' = 'fallback';

function getKoffi(): typeof KoffiModule | null {
  if (process.platform !== 'win32') {
    return null;
  }
  if (!cachedKoffi) {
    cachedKoffi = require('koffi') as typeof KoffiModule;
  }
  return cachedKoffi;
}

function isNullHandle(h: Win32Handle | null | undefined): boolean {
  return !h || h === 0 || h === 0n;
}

function getBindings(): Win32Bindings | null {
  if (process.platform !== 'win32') {
    return null;
  }
  if (loadAttempted) {
    return cachedBindings;
  }
  loadAttempted = true;

  const koffi = getKoffi();
  if (!koffi) {
    return null;
  }

  try {
    // Define structs and callbacks BEFORE binding functions that reference them (RECT, MONITORINFO, etc.)
    const RECT = koffi.struct('RECT', {
      left: 'long',
      top: 'long',
      right: 'long',
      bottom: 'long',
    });

    const MONITORINFO = koffi.struct('MONITORINFO', {
      cbSize: 'uint32',
      rcMonitor: RECT,
      rcWork: RECT,
      dwFlags: 'uint32',
    });

    const LASTINPUTINFO = koffi.struct('LASTINPUTINFO', {
      cbSize: 'uint32',
      dwTime: 'uint32',
    });

    const EnumWindowsCallbackProto = koffi.proto(
      'bool __stdcall EnumWindowsProc(uintptr hwnd, intptr lParam)'
    );

    const user32 = koffi.load('user32.dll');
    const kernel32 = koffi.load('kernel32.dll');

    let DwmSetWindowAttribute: Win32Bindings['DwmSetWindowAttribute'];
    let DwmGetWindowAttributeRect: Win32Bindings['DwmGetWindowAttributeRect'];
    let DwmGetWindowAttributeU32: Win32Bindings['DwmGetWindowAttributeU32'];
    try {
      const dwmapi = koffi.load('dwmapi.dll');
      try {
        DwmSetWindowAttribute = dwmapi.func(
          'long __stdcall DwmSetWindowAttribute(uintptr hwnd, uint32 dwAttribute, uint32* pvAttribute, uint32 cbAttribute)'
        );
      } catch {
        DwmSetWindowAttribute = undefined;
      }
      try {
        DwmGetWindowAttributeRect = dwmapi.func(
          'long __stdcall DwmGetWindowAttribute(uintptr hwnd, uint32 dwAttribute, _Out_ RECT* pvAttribute, uint32 cbAttribute)'
        );
      } catch {
        DwmGetWindowAttributeRect = undefined;
      }
      try {
        DwmGetWindowAttributeU32 = dwmapi.func(
          'long __stdcall DwmGetWindowAttribute(uintptr hwnd, uint32 dwAttribute, _Out_ uint32* pvAttribute, uint32 cbAttribute)'
        );
      } catch {
        DwmGetWindowAttributeU32 = undefined;
      }
    } catch {
      DwmSetWindowAttribute = undefined;
      DwmGetWindowAttributeRect = undefined;
      DwmGetWindowAttributeU32 = undefined;
    }

    let SHQueryUserNotificationState: Win32Bindings['SHQueryUserNotificationState'];
    try {
      const shell32 = koffi.load('shell32.dll');
      SHQueryUserNotificationState = shell32.func(
        'long __stdcall SHQueryUserNotificationState(_Out_ int* pquns)'
      );
    } catch {
      SHQueryUserNotificationState = undefined;
    }

    const is64 = process.arch === 'x64' || process.arch === 'arm64';
    const longPtrType = is64 ? 'int64' : 'int32';
    const getLongPtrFnName = is64 ? 'GetWindowLongPtrW' : 'GetWindowLongW';
    const setLongPtrFnName = is64 ? 'SetWindowLongPtrW' : 'SetWindowLongW';

    // Touch struct references so TypeScript doesn't flag unused locals when passed by name in koffi strings
    void MONITORINFO;
    void LASTINPUTINFO;

    cachedBindings = {
      FindWindowW: user32.func('uintptr __stdcall FindWindowW(str16 lpClassName, str16 lpWindowName)'),
      FindWindowExW: user32.func(
        'uintptr __stdcall FindWindowExW(uintptr hWndParent, uintptr hWndChildAfter, str16 lpszClass, str16 lpszWindow)'
      ),
      SetParent: user32.func('uintptr __stdcall SetParent(uintptr hWndChild, uintptr hWndNewParent)'),
      SendMessageTimeoutW: user32.func(
        'int __stdcall SendMessageTimeoutW(uintptr hWnd, uint32 Msg, uintptr wParam, intptr lParam, uint32 fuFlags, uint32 uTimeout, _Out_ uintptr* lpdwResult)'
      ),
      SetWindowPos: user32.func(
        'bool __stdcall SetWindowPos(uintptr hWnd, uintptr hWndInsertAfter, int X, int Y, int cx, int cy, uint32 uFlags)'
      ),
      ShowWindow: user32.func('bool __stdcall ShowWindow(uintptr hWnd, int nCmdShow)'),
      GetWindowLongPtrW: user32.func(
        `${longPtrType} __stdcall ${getLongPtrFnName}(uintptr hWnd, int nIndex)`
      ),
      SetWindowLongPtrW: user32.func(
        `${longPtrType} __stdcall ${setLongPtrFnName}(uintptr hWnd, int nIndex, ${longPtrType} dwNewLong)`
      ),
      SetLayeredWindowAttributes: user32.func(
        'bool __stdcall SetLayeredWindowAttributes(uintptr hWnd, uint32 crKey, uint8 bAlpha, uint32 dwFlags)'
      ),
      DwmSetWindowAttribute,
      DwmGetWindowAttributeRect,
      DwmGetWindowAttributeU32,
      SHQueryUserNotificationState,
      IsZoomed: user32.func('bool __stdcall IsZoomed(uintptr hWnd)'),
      IsWindowVisible: user32.func('bool __stdcall IsWindowVisible(uintptr hWnd)'),
      IsIconic: user32.func('bool __stdcall IsIconic(uintptr hWnd)'),
      GetTopWindow: user32.func('uintptr __stdcall GetTopWindow(uintptr hWnd)'),
      GetWindow: user32.func('uintptr __stdcall GetWindow(uintptr hWnd, uint32 uCmd)'),
      EnumWindows: user32.func('bool __stdcall EnumWindows(EnumWindowsProc* lpEnumFunc, intptr lParam)'),
      GetLastInputInfo: user32.func('bool __stdcall GetLastInputInfo(_Inout_ LASTINPUTINFO* plii)'),
      GetTickCount: kernel32.func('uint32 __stdcall GetTickCount()'),
      GetForegroundWindow: user32.func('uintptr __stdcall GetForegroundWindow()'),
      GetWindowRect: user32.func('bool __stdcall GetWindowRect(uintptr hWnd, _Out_ RECT* lpRect)'),
      GetClassNameW: user32.func(
        'int __stdcall GetClassNameW(uintptr hWnd, _Out_ uint8* lpClassName, int nMaxCount)'
      ),
      MonitorFromWindow: user32.func('uintptr __stdcall MonitorFromWindow(uintptr hWnd, uint32 dwFlags)'),
      GetMonitorInfoW: user32.func('bool __stdcall GetMonitorInfoW(uintptr hMonitor, _Inout_ MONITORINFO* lpmi)'),
      GetWindowThreadProcessId: user32.func(
        'uint32 __stdcall GetWindowThreadProcessId(uintptr hWnd, _Out_ uint32* lpdwProcessId)'
      ),
      SystemParametersInfoW: user32.func(
        'bool __stdcall SystemParametersInfoW(uint32 uiAction, uint32 uiParam, void* pvParam, uint32 fWinIni)'
      ),
      EnumWindowsCallbackProto,
    };

    return cachedBindings;
  } catch (err) {
    console.error('[Win32Desktop] Falha ao carregar user32.dll via koffi:', err);
    cachedBindings = null;
    return null;
  }
}

export function hwndFromNativeHandle(handleBuffer: Buffer): Win32Handle {
  if (handleBuffer.length >= 8) {
    const val = handleBuffer.readBigUInt64LE(0);
    return val <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(val) : val;
  }
  return handleBuffer.readUInt32LE(0);
}

export function computeChildStyleMasks(
  currentStyleInput: number | bigint,
  currentExStyleInput: number | bigint,
  addLayered: boolean
): { style: bigint; exStyle: bigint } {
  const removeStyleMask =
    WS_POPUP |
    WS_CAPTION |
    WS_THICKFRAME |
    WS_BORDER |
    WS_DLGFRAME |
    WS_SYSMENU |
    WS_MINIMIZEBOX |
    WS_MAXIMIZEBOX;

  const removeExStyleMask =
    WS_EX_DLGMODALFRAME |
    WS_EX_WINDOWEDGE |
    WS_EX_CLIENTEDGE |
    WS_EX_STATICEDGE |
    WS_EX_APPWINDOW;

  const currentStyle = BigInt.asUintN(32, BigInt(currentStyleInput));
  const currentExStyle = BigInt.asUintN(32, BigInt(currentExStyleInput));

  const nextStyle = BigInt.asIntN(
    64,
    (currentStyle & ~removeStyleMask) | WS_CHILD
  );

  let nextExStyleUnsigned =
    (currentExStyle & ~removeExStyleMask) |
    WS_EX_TOOLWINDOW |
    WS_EX_NOACTIVATE |
    WS_EX_TRANSPARENT;

  if (addLayered) {
    nextExStyleUnsigned |= WS_EX_LAYERED;
  }

  const nextExStyle = BigInt.asIntN(64, nextExStyleUnsigned);
  return { style: nextStyle, exStyle: nextExStyle };
}

function stripWindowChromeForChild(
  win32: Win32Bindings,
  hwnd: Win32Handle,
  addLayered: boolean
): void {
  if (win32.DwmSetWindowAttribute) {
    try {
      const noRound = new Uint32Array([DWMWCP_DONOTROUND]);
      win32.DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, noRound, 4);
      const noBorder = new Uint32Array([DWMWA_COLOR_NONE]);
      win32.DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, noBorder, 4);
    } catch {
      // Ignorado em builds mais antigas do Windows 10 sem DWMWA_WINDOW_CORNER_PREFERENCE
    }
  }

  const currentStyle = win32.GetWindowLongPtrW(hwnd, GWL_STYLE);
  const currentExStyle = win32.GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
  const { style, exStyle } = computeChildStyleMasks(currentStyle, currentExStyle, addLayered);

  win32.SetWindowLongPtrW(hwnd, GWL_STYLE, style);
  win32.SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle);

  if (addLayered) {
    win32.SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA);
  }
}

function readWindowClassName(win32: Win32Bindings, hwnd: Win32Handle): string {
  const buf = Buffer.alloc(256);
  const len = win32.GetClassNameW(hwnd, buf, 128);
  if (len <= 0) return '';
  return buf.subarray(0, len * 2).toString('utf16le');
}

export function getDetectedDesktopEngineMode(): 'win32-progman-24h2' | 'win32-workerw' | 'fallback' {
  return detectedEngineMode;
}

export function attachWindowToDesktop(
  nativeHandleBuffer: Buffer,
  relativePhysicalBounds: DisplayBounds
): boolean {
  const win32 = getBindings();
  if (!win32) {
    detectedEngineMode = 'fallback';
    return false;
  }

  try {
    const hwnd = hwndFromNativeHandle(nativeHandleBuffer);
    if (isNullHandle(hwnd)) {
      detectedEngineMode = 'fallback';
      return false;
    }

    const progman = win32.FindWindowW('Progman', null);
    if (isNullHandle(progman)) {
      detectedEngineMode = 'fallback';
      return false;
    }

    const resultHolder: Array<number | bigint> = [0];
    // Inicializa/separa camada WorkerW/DefView do Desktop
    win32.SendMessageTimeoutW(progman, 0x052c, 0x0d, 0x01, SMTO_NORMAL, 1000, resultHolder);
    win32.SendMessageTimeoutW(progman, 0x052c, 0, 0, SMTO_NORMAL, 1000, resultHolder);

    // Verifica primeiro se há WorkerW clássico como janela top-level irmã de quem tem SHELLDLL_DefView
    const koffi = getKoffi();
    if (!koffi) {
      detectedEngineMode = 'fallback';
      return false;
    }

    let classicWorkerW: Win32Handle = 0;
    const cb = koffi.register((topHwnd: Win32Handle) => {
      const defView = win32.FindWindowExW(topHwnd, 0, 'SHELLDLL_DefView', null);
      if (!isNullHandle(defView)) {
        const siblingWorker = win32.FindWindowExW(0, topHwnd, 'WorkerW', null);
        if (!isNullHandle(siblingWorker)) {
          classicWorkerW = siblingWorker;
          return false;
        }
      }
      return true;
    }, koffi.pointer(win32.EnumWindowsCallbackProto as KoffiModule.IKoffiCType));

    try {
      win32.EnumWindows(cb, 0);
    } finally {
      koffi.unregister(cb);
    }

    // Modo Windows 11 24H2+ (Raised Desktop): SHELLDLL_DefView vive diretamente dentro de Progman
    const defViewInProgman = win32.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
    const workerInProgman = win32.FindWindowExW(progman, 0, 'WorkerW', null);

    if (!isNullHandle(defViewInProgman) && (!isNullHandle(workerInProgman) || isNullHandle(classicWorkerW))) {
      stripWindowChromeForChild(win32, hwnd, true);
      win32.SetParent(hwnd, progman);
      win32.SetWindowPos(
        hwnd,
        defViewInProgman,
        Math.round(relativePhysicalBounds.x),
        Math.round(relativePhysicalBounds.y),
        Math.round(relativePhysicalBounds.width),
        Math.round(relativePhysicalBounds.height),
        SWP_NOACTIVATE | SWP_FRAMECHANGED
      );
      detectedEngineMode = 'win32-progman-24h2';
      return true;
    }

    // Modo Clássico (Windows 10 / Windows 11 <= 23H2)
    if (!isNullHandle(classicWorkerW)) {
      stripWindowChromeForChild(win32, hwnd, false);
      win32.SetParent(hwnd, classicWorkerW);
      win32.SetWindowPos(
        hwnd,
        0,
        Math.round(relativePhysicalBounds.x),
        Math.round(relativePhysicalBounds.y),
        Math.round(relativePhysicalBounds.width),
        Math.round(relativePhysicalBounds.height),
        SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
      );
      detectedEngineMode = 'win32-workerw';
      return true;
    }

    detectedEngineMode = 'fallback';
    return false;
  } catch (err) {
    console.error('[Win32Desktop] Erro ao anexar janela ao desktop:', err);
    detectedEngineMode = 'fallback';
    return false;
  }
}

export function removeTopLevelWindowBorder(
  nativeHandleBuffer: Buffer,
  physicalBounds?: DisplayBounds
): void {
  const win32 = getBindings();
  if (!win32) return;

  try {
    const hwnd = hwndFromNativeHandle(nativeHandleBuffer);
    if (isNullHandle(hwnd)) return;

    if (win32.DwmSetWindowAttribute) {
      try {
        const noRound = new Uint32Array([DWMWCP_DONOTROUND]);
        win32.DwmSetWindowAttribute(hwnd, DWMWA_WINDOW_CORNER_PREFERENCE, noRound, 4);
        const noBorder = new Uint32Array([DWMWA_COLOR_NONE]);
        win32.DwmSetWindowAttribute(hwnd, DWMWA_BORDER_COLOR, noBorder, 4);
      } catch {
        // Ignorado em builds antigas do Windows 10
      }
    }

    const removeStyleMask =
      WS_CAPTION |
      WS_THICKFRAME |
      WS_BORDER |
      WS_DLGFRAME |
      WS_SYSMENU |
      WS_MINIMIZEBOX |
      WS_MAXIMIZEBOX;

    const removeExStyleMask =
      WS_EX_DLGMODALFRAME |
      WS_EX_WINDOWEDGE |
      WS_EX_CLIENTEDGE |
      WS_EX_STATICEDGE;

    const currentStyle = BigInt.asUintN(32, BigInt(win32.GetWindowLongPtrW(hwnd, GWL_STYLE)));
    const currentExStyle = BigInt.asUintN(32, BigInt(win32.GetWindowLongPtrW(hwnd, GWL_EXSTYLE)));

    win32.SetWindowLongPtrW(
      hwnd,
      GWL_STYLE,
      BigInt.asIntN(64, (currentStyle & ~removeStyleMask) | WS_POPUP)
    );
    win32.SetWindowLongPtrW(
      hwnd,
      GWL_EXSTYLE,
      BigInt.asIntN(64, currentExStyle & ~removeExStyleMask)
    );

    if (physicalBounds) {
      win32.SetWindowPos(
        hwnd,
        0,
        Math.round(physicalBounds.x),
        Math.round(physicalBounds.y),
        Math.round(physicalBounds.width),
        Math.round(physicalBounds.height),
        SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
      );
    } else {
      win32.SetWindowPos(
        hwnd,
        0,
        0,
        0,
        0,
        0,
        SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
      );
    }
  } catch (err) {
    console.error('[Win32Desktop] Erro ao remover borda da janela:', err);
  }
}

export function showAttachedDesktopWindow(
  nativeHandleBuffer: Buffer,
  relativePhysicalBounds: DisplayBounds
): void {
  const win32 = getBindings();
  if (!win32) return;

  try {
    const hwnd = hwndFromNativeHandle(nativeHandleBuffer);
    if (isNullHandle(hwnd)) return;

    const currentStyle = BigInt.asUintN(32, BigInt(win32.GetWindowLongPtrW(hwnd, GWL_STYLE)));
    win32.SetWindowLongPtrW(hwnd, GWL_STYLE, BigInt.asIntN(64, currentStyle | WS_CHILD | WS_VISIBLE));

    const progman = win32.FindWindowW('Progman', null);
    const defViewInProgman = !isNullHandle(progman)
      ? win32.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null)
      : 0;

    if (detectedEngineMode === 'win32-progman-24h2' && !isNullHandle(defViewInProgman)) {
      win32.SetWindowPos(
        hwnd,
        defViewInProgman,
        Math.round(relativePhysicalBounds.x),
        Math.round(relativePhysicalBounds.y),
        Math.round(relativePhysicalBounds.width),
        Math.round(relativePhysicalBounds.height),
        SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED
      );
      return;
    }

    win32.SetWindowPos(
      hwnd,
      0,
      Math.round(relativePhysicalBounds.x),
      Math.round(relativePhysicalBounds.y),
      Math.round(relativePhysicalBounds.width),
      Math.round(relativePhysicalBounds.height),
      SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED
    );
  } catch (err) {
    console.error('[Win32Desktop] Erro ao exibir janela anexada:', err);
  }
}

export function updateAttachedWindowBounds(
  nativeHandleBuffer: Buffer,
  relativePhysicalBounds: DisplayBounds
): void {
  const win32 = getBindings();
  if (!win32) return;

  try {
    const hwnd = hwndFromNativeHandle(nativeHandleBuffer);
    if (isNullHandle(hwnd)) return;
    win32.SetWindowPos(
      hwnd,
      0,
      Math.round(relativePhysicalBounds.x),
      Math.round(relativePhysicalBounds.y),
      Math.round(relativePhysicalBounds.width),
      Math.round(relativePhysicalBounds.height),
      SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
    );
  } catch (err) {
    console.error('[Win32Desktop] Erro ao atualizar posição da janela:', err);
  }
}

export function refreshDesktopZOrder(nativeHandleBuffer: Buffer): void {
  const win32 = getBindings();
  if (!win32) return;

  try {
    const hwnd = hwndFromNativeHandle(nativeHandleBuffer);
    const progman = win32.FindWindowW('Progman', null);
    if (isNullHandle(hwnd) || isNullHandle(progman)) return;
    const defViewInProgman = win32.FindWindowExW(progman, 0, 'SHELLDLL_DefView', null);
    if (!isNullHandle(defViewInProgman)) {
      win32.SetWindowPos(
        hwnd,
        defViewInProgman,
        0,
        0,
        0,
        0,
        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE
      );
    }
  } catch {
    // Ignora
  }
}

export function detachWindowFromDesktop(nativeHandleBuffer: Buffer): void {
  const win32 = getBindings();
  if (!win32) return;

  try {
    const hwnd = hwndFromNativeHandle(nativeHandleBuffer);
    if (isNullHandle(hwnd)) return;
    // Oculta antes de soltar do Progman/WorkerW para nunca piscar acima das janelas
    win32.ShowWindow(hwnd, SW_HIDE);
    win32.SetParent(hwnd, 0);
    win32.SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, null, SPIF_SENDCHANGE);
  } catch (err) {
    console.error('[Win32Desktop] Erro ao desanexar janela:', err);
  }
}

export function getSystemIdleTimeMs(): number {
  const win32 = getBindings();
  if (!win32) return 0;

  try {
    const info = { cbSize: 8, dwTime: 0 };
    const ok = win32.GetLastInputInfo(info);
    if (!ok) return 0;
    const nowTicks = win32.GetTickCount();
    return (nowTicks - info.dwTime) >>> 0;
  } catch {
    return 0;
  }
}

export function isWindowFullscreenHeuristic(input: FullscreenHeuristicInput): boolean {
  const m = input.monitorRect;
  const monitorWidth = m.right - m.left;
  const monitorHeight = m.bottom - m.top;
  if (monitorWidth <= 0 || monitorHeight <= 0) {
    return false;
  }

  const w = input.winRect;
  const coversMonitor =
    w.left <= m.left + COVER_TOLERANCE_PX &&
    w.top <= m.top + COVER_TOLERANCE_PX &&
    w.right >= m.right - COVER_TOLERANCE_PX &&
    w.bottom >= m.bottom - COVER_TOLERANCE_PX;

  if (!coversMonitor) {
    return false;
  }

  const work = input.workRect;
  const workWidth = work.right - work.left;
  const workHeight = work.bottom - work.top;
  const hasVisibleTaskbar =
    workWidth > 0 &&
    workHeight > 0 &&
    (monitorWidth - workWidth >= TASKBAR_MIN_GAP_PX ||
      monitorHeight - workHeight >= TASKBAR_MIN_GAP_PX);

  // Se há barra de tarefas visível, janelas maximizadas param em rcWork e nunca cobrem rcMonitor inteiro.
  // Cobrir rcMonitor por cima da barra de tarefas indica tela cheia real (vídeo HTML5, player, F11, jogo).
  if (hasVisibleTaskbar) {
    return true;
  }

  // Barra de tarefas oculta automaticamente ou monitor secundário sem barra (rcWork ≈ rcMonitor):
  // distingue janela maximizada comum / redimensionada manualmente de tela cheia.
  const styleUnsigned = BigInt.asUintN(32, BigInt(input.style));
  const hasCaption = (styleUnsigned & WS_CAPTION) === WS_CAPTION;
  const hasThickFrame = (styleUnsigned & WS_THICKFRAME) !== 0n;
  const isMaximized = input.isZoomed || (styleUnsigned & WS_MAXIMIZE) !== 0n;

  if (isMaximized && (hasCaption || hasThickFrame)) {
    return false;
  }

  if (input.className !== 'ApplicationFrameWindow' && hasCaption && hasThickFrame) {
    return false;
  }

  return true;
}

function isWindowCloaked(win32: Win32Bindings, hwnd: Win32Handle): boolean {
  if (!win32.DwmGetWindowAttributeU32) return false;
  const cloakedOut = [0];
  const hr = win32.DwmGetWindowAttributeU32(hwnd, DWMWA_CLOAKED, cloakedOut, 4);
  return hr === 0 && cloakedOut[0] !== 0;
}

function getWindowVisibleRect(win32: Win32Bindings, hwnd: Win32Handle): Win32Rect | null {
  const rect: Win32Rect = { left: 0, top: 0, right: 0, bottom: 0 };
  if (win32.DwmGetWindowAttributeRect) {
    const hr = win32.DwmGetWindowAttributeRect(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, rect, 16);
    if (hr === 0) {
      return rect;
    }
  }
  if (win32.GetWindowRect(hwnd, rect)) {
    return rect;
  }
  return null;
}

function computeRectIntersectionArea(a: Win32Rect, b: Win32Rect): number {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (right <= left || bottom <= top) return 0;
  return (right - left) * (bottom - top);
}

type FullscreenInspectResult =
  | { ignored: true }
  | {
      ignored: false;
      monitorKey: string;
      isFullscreen: boolean;
      occludesMonitor: boolean;
    };

function inspectWindowForFullscreen(
  win32: Win32Bindings,
  hwnd: Win32Handle
): FullscreenInspectResult {
  if (isNullHandle(hwnd)) return { ignored: true };

  const pidOut = [0];
  win32.GetWindowThreadProcessId(hwnd, pidOut);
  if (pidOut[0] === process.pid) {
    return { ignored: true };
  }

  if (!win32.IsWindowVisible(hwnd) || win32.IsIconic(hwnd)) {
    return { ignored: true };
  }

  if (isWindowCloaked(win32, hwnd)) {
    return { ignored: true };
  }

  const className = readWindowClassName(win32, hwnd);
  if (IGNORED_FULLSCREEN_CLASSES.has(className)) {
    return { ignored: true };
  }

  const exStyle = BigInt.asUintN(32, BigInt(win32.GetWindowLongPtrW(hwnd, GWL_EXSTYLE)));
  if (
    (exStyle & WS_EX_TOOLWINDOW) !== 0n ||
    (exStyle & WS_EX_NOACTIVATE) !== 0n ||
    ((exStyle & WS_EX_TRANSPARENT) !== 0n && (exStyle & WS_EX_LAYERED) !== 0n)
  ) {
    return { ignored: true };
  }

  const winRect = getWindowVisibleRect(win32, hwnd);
  if (!winRect) {
    return { ignored: true };
  }

  const winWidth = winRect.right - winRect.left;
  const winHeight = winRect.bottom - winRect.top;
  if (winWidth < MIN_FULLSCREEN_WINDOW_SIZE || winHeight < MIN_FULLSCREEN_WINDOW_SIZE) {
    return { ignored: true };
  }

  const monitor = win32.MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
  if (isNullHandle(monitor)) {
    return { ignored: true };
  }

  const monitorInfo = {
    cbSize: 40,
    rcMonitor: { left: 0, top: 0, right: 0, bottom: 0 },
    rcWork: { left: 0, top: 0, right: 0, bottom: 0 },
    dwFlags: 0,
  };
  if (!win32.GetMonitorInfoW(monitor, monitorInfo)) {
    return { ignored: true };
  }

  const m = monitorInfo.rcMonitor;
  const work = monitorInfo.rcWork;
  const monitorKey = `${m.left},${m.top},${m.right},${m.bottom}`;
  const isZoomed = win32.IsZoomed(hwnd);
  const style = win32.GetWindowLongPtrW(hwnd, GWL_STYLE);

  const isFullscreen = isWindowFullscreenHeuristic({
    isZoomed,
    style,
    winRect,
    monitorRect: m,
    workRect: work,
    className,
  });

  const workArea = Math.max(0, work.right - work.left) * Math.max(0, work.bottom - work.top);
  const occludesMonitor =
    workArea > 0 &&
    computeRectIntersectionArea(winRect, work) / workArea >= OCCLUSION_WORK_AREA_RATIO;

  return {
    ignored: false,
    monitorKey,
    isFullscreen,
    occludesMonitor,
  };
}

export function isForegroundWindowFullscreen(): boolean {
  const win32 = getBindings();
  if (!win32) return false;

  try {
    // 1. Jogos Direct3D exclusivos e modo de apresentação (PowerPoint/etc.)
    if (win32.SHQueryUserNotificationState) {
      const stateOut = [0];
      const hr = win32.SHQueryUserNotificationState(stateOut);
      if (
        hr === 0 &&
        (stateOut[0] === QUNS_RUNNING_D3D_FULL_SCREEN || stateOut[0] === QUNS_PRESENTATION_MODE)
      ) {
        return true;
      }
    }

    // 2. Caminho rápido: janela em primeiro plano
    const fg = win32.GetForegroundWindow();
    const fgResult = inspectWindowForFullscreen(win32, fg);
    if (!fgResult.ignored && fgResult.isFullscreen) {
      return true;
    }

    // 3. Varredura top-to-bottom no Z-order para capturar vídeo em tela cheia em qualquer monitor
    // (ex: monitor secundário reproduzindo vídeo enquanto o usuário foca outro monitor)
    const occludedMonitors = new Set<string>();
    let cur = win32.GetTopWindow(0);
    let visited = 0;

    while (!isNullHandle(cur) && visited < MAX_ZORDER_SCAN_WINDOWS) {
      visited += 1;
      const res = inspectWindowForFullscreen(win32, cur);
      if (!res.ignored) {
        if (!occludedMonitors.has(res.monitorKey)) {
          if (res.isFullscreen) {
            return true;
          }
          if (res.occludesMonitor) {
            occludedMonitors.add(res.monitorKey);
          }
        }
      }
      cur = win32.GetWindow(cur, GW_HWNDNEXT);
    }

    return false;
  } catch {
    return false;
  }
}

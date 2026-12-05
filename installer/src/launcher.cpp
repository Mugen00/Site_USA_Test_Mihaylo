#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#define WIN32_LEAN_AND_MEAN

#include <windows.h>
#include <shlobj.h>
#include <shellapi.h>
#include <string>
#include <vector>

namespace {

constexpr int IDC_EDIT_INSTALL  = 101;
constexpr int IDC_BTN_BROWSE_IN = 102;
constexpr int IDC_EDIT_UE       = 103;
constexpr int IDC_BTN_BROWSE_UE = 104;
constexpr int IDC_BTN_ALL       = 201;
constexpr int IDC_BTN_DOWNLOAD  = 202;
constexpr int IDC_BTN_SETUP_UE  = 203;
constexpr int IDC_BTN_PACKAGE   = 204;
constexpr int IDC_BTN_LAUNCH    = 205;
constexpr int IDC_LOG_BOX       = 301;
constexpr UINT WM_APP_LOG       = WM_APP + 1;
constexpr UINT WM_APP_DONE      = WM_APP + 2;

HWND g_hwnd = nullptr;
HWND g_editInstall = nullptr;
HWND g_editUE = nullptr;
HWND g_logBox = nullptr;
HWND g_btns[5] = {};
HFONT g_hFont = nullptr;
HFONT g_hBold = nullptr;
volatile LONG g_busy = 0;

bool FileExistsW(const std::wstring& path) {
    DWORD attr = GetFileAttributesW(path.c_str());
    return attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY);
}

std::wstring GetWindowTextWStr(HWND h) {
    int len = GetWindowTextLengthW(h);
    if (len <= 0) return L"";
    std::wstring s(len + 1, L'\0');
    GetWindowTextW(h, s.data(), len + 1);
    s.resize(len);
    return s;
}

void PostLog(const std::wstring& msg) {
    auto* copy = new std::wstring(msg);
    if (!PostMessageW(g_hwnd, WM_APP_LOG, 0, reinterpret_cast<LPARAM>(copy))) {
        delete copy;
    }
}

void AppendLogUI(const std::wstring& line) {
    if (!g_logBox) return;
    int len = GetWindowTextLengthW(g_logBox);
    SendMessageW(g_logBox, EM_SETSEL, static_cast<WPARAM>(len), static_cast<LPARAM>(len));
    std::wstring out = line + L"\r\n";
    SendMessageW(g_logBox, EM_REPLACESEL, FALSE, reinterpret_cast<LPARAM>(out.c_str()));
}

void SetButtonsEnabled(bool enabled) {
    for (HWND b : g_btns) {
        if (b) EnableWindow(b, enabled ? TRUE : FALSE);
    }
}

std::wstring Utf8ToWide(const std::string& utf8) {
    if (utf8.empty()) return L"";
    int n = MultiByteToWideChar(CP_UTF8, 0, utf8.c_str(), static_cast<int>(utf8.size()), nullptr, 0);
    if (n <= 0) {
        n = MultiByteToWideChar(CP_ACP, 0, utf8.c_str(), static_cast<int>(utf8.size()), nullptr, 0);
        if (n <= 0) return L"";
        std::wstring res(n, L'\0');
        MultiByteToWideChar(CP_ACP, 0, utf8.c_str(), static_cast<int>(utf8.size()), res.data(), n);
        return res;
    }
    std::wstring res(n, L'\0');
    MultiByteToWideChar(CP_UTF8, 0, utf8.c_str(), static_cast<int>(utf8.size()), res.data(), n);
    return res;
}

std::wstring ReadRegString(HKEY root, const wchar_t* subkey, const wchar_t* valName) {
    HKEY hKey = nullptr;
    if (RegOpenKeyExW(root, subkey, 0, KEY_READ | KEY_WOW64_64KEY, &hKey) != ERROR_SUCCESS) return L"";
    wchar_t buf[MAX_PATH * 2]{};
    DWORD sz = sizeof(buf);
    DWORD type = 0;
    std::wstring out;
    if (RegQueryValueExW(hKey, valName, nullptr, &type, reinterpret_cast<LPBYTE>(buf), &sz) == ERROR_SUCCESS &&
        (type == REG_SZ || type == REG_EXPAND_SZ)) {
        out = buf;
    }
    RegCloseKey(hKey);
    return out;
}

std::wstring DetectUnrealEngine() {
    const wchar_t* keys[] = {
        L"SOFTWARE\\EpicGames\\Unreal Engine\\5.5",
        L"SOFTWARE\\EpicGames\\Unreal Engine\\5.4",
        L"SOFTWARE\\EpicGames\\Unreal Engine\\5.3",
    };
    for (const wchar_t* k : keys) {
        std::wstring d = ReadRegString(HKEY_LOCAL_MACHINE, k, L"InstalledDirectory");
        if (!d.empty() && FileExistsW(d + L"\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe")) return d;
    }
    const wchar_t* drives[] = { L"C:\\Program Files\\Epic Games", L"D:\\Program Files\\Epic Games", L"D:\\Epic Games", L"E:\\Epic Games", L"C:\\UnrealEngine" };
    const wchar_t* vers[] = { L"UE_5.5", L"UE_5.4", L"UE_5.3" };
    for (const wchar_t* base : drives) {
        for (const wchar_t* v : vers) {
            std::wstring cand = std::wstring(base) + L"\\" + v;
            if (FileExistsW(cand + L"\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe")) return cand;
        }
    }
    return L"C:\\Program Files\\Epic Games\\UE_5.4";
}

std::wstring EscapePsSingleQuotes(const std::wstring& s) {
    std::wstring out;
    out.reserve(s.size() + 8);
    for (wchar_t ch : s) {
        if (ch == L'\'') out += L"''";
        else out.push_back(ch);
    }
    return out;
}

std::wstring EncodeBase64Utf16LE(const std::wstring& s) {
    static constexpr wchar_t kB64[] = L"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::vector<unsigned char> bytes;
    bytes.reserve(s.size() * 2);
    for (wchar_t ch : s) {
        bytes.push_back(static_cast<unsigned char>(ch & 0xFF));
        bytes.push_back(static_cast<unsigned char>((ch >> 8) & 0xFF));
    }
    std::wstring out;
    out.reserve(((bytes.size() + 2) / 3) * 4);
    for (size_t i = 0; i < bytes.size(); i += 3) {
        unsigned int b0 = bytes[i];
        unsigned int b1 = (i + 1 < bytes.size()) ? bytes[i + 1] : 0;
        unsigned int b2 = (i + 2 < bytes.size()) ? bytes[i + 2] : 0;
        unsigned int triple = (b0 << 16) | (b1 << 8) | b2;
        out.push_back(kB64[(triple >> 18) & 0x3F]);
        out.push_back(kB64[(triple >> 12) & 0x3F]);
        out.push_back((i + 1 < bytes.size()) ? kB64[(triple >> 6) & 0x3F] : L'=');
        out.push_back((i + 2 < bytes.size()) ? kB64[triple & 0x3F] : L'=');
    }
    return out;
}

DWORD RunCmdStream(const std::wstring& cmdLine, const std::wstring& workDir, bool wrapWithCmd = true) {
    SECURITY_ATTRIBUTES sa{ sizeof(sa), nullptr, TRUE };
    HANDLE hRead = nullptr, hWrite = nullptr;
    if (!CreatePipe(&hRead, &hWrite, &sa, 0)) return 1;
    SetHandleInformation(hRead, HANDLE_FLAG_INHERIT, 0);

    STARTUPINFOW si{};
    si.cb = sizeof(si);
    si.dwFlags = STARTF_USESTDHANDLES | STARTF_USESHOWWINDOW;
    si.wShowWindow = SW_HIDE;
    si.hStdOutput = hWrite;
    si.hStdError = hWrite;

    PROCESS_INFORMATION pi{};
    std::wstring mutableCmd = wrapWithCmd ? (L"cmd.exe /d /c \"" + cmdLine + L"\"") : cmdLine;
    BOOL ok = CreateProcessW(
        nullptr,
        mutableCmd.data(),
        nullptr, nullptr, TRUE,
        CREATE_NO_WINDOW,
        nullptr,
        workDir.empty() ? nullptr : workDir.c_str(),
        &si, &pi
    );
    CloseHandle(hWrite);
    if (!ok) {
        CloseHandle(hRead);
        PostLog(L"[ERROR] Не удалось запустить процесс.");
        return 1;
    }

    char buf[2048];
    DWORD bytesRead = 0;
    std::string pending;
    while (ReadFile(hRead, buf, sizeof(buf) - 1, &bytesRead, nullptr) && bytesRead > 0) {
        pending.append(buf, bytesRead);
        size_t pos = 0;
        while ((pos = pending.find('\n')) != std::string::npos) {
            std::string line = pending.substr(0, pos);
            if (!line.empty() && line.back() == '\r') line.pop_back();
            if (!line.empty()) PostLog(Utf8ToWide(line));
            pending.erase(0, pos + 1);
        }
    }
    if (!pending.empty()) PostLog(Utf8ToWide(pending));

    WaitForSingleObject(pi.hProcess, INFINITE);
    DWORD exitCode = 1;
    GetExitCodeProcess(pi.hProcess, &exitCode);
    CloseHandle(pi.hProcess);
    CloseHandle(pi.hThread);
    CloseHandle(hRead);
    return exitCode;
}

bool StepDownloadRepo(const std::wstring& installDir) {
    PostLog(L"=== [1/4] Установка / обновление ресурсов из GitHub (Mugen00/Site_USA_Test_Mihaylo) ===");
    std::wstring psScript =
        L"$ErrorActionPreference = 'Stop'; "
        L"[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
        L"$dst = '" + EscapePsSingleQuotes(installDir) + L"'; "
        L"New-Item -ItemType Directory -Force -Path $dst | Out-Null; "
        L"if (Get-Command git -ErrorAction SilentlyContinue) { "
        L"  if (Test-Path (Join-Path $dst '.git')) { "
        L"    git -C $dst pull origin main; "
        L"    if ($LASTEXITCODE -ne 0) { throw 'git pull failed' } "
        L"  } else { "
        L"    $tmp = Join-Path $env:TEMP ('JadeShatter_clone_' + [guid]::NewGuid().ToString('N')); "
        L"    git clone --depth 1 https://github.com/Mugen00/Site_USA_Test_Mihaylo.git $tmp; "
        L"    if ($LASTEXITCODE -ne 0) { throw 'git clone failed' } "
        L"    Get-ChildItem -Force -Path $tmp | ForEach-Object { Copy-Item -Path $_.FullName -Destination $dst -Recurse -Force }; "
        L"    Remove-Item -Recurse -Force $tmp "
        L"  } "
        L"} else { "
        L"  $zip = Join-Path $env:TEMP 'JadeShatter_main.zip'; "
        L"  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; "
        L"  Invoke-WebRequest -Uri 'https://github.com/Mugen00/Site_USA_Test_Mihaylo/archive/refs/heads/main.zip' -OutFile $zip; "
        L"  $ex = Join-Path $env:TEMP ('JadeShatter_ex_' + [guid]::NewGuid().ToString('N')); "
        L"  Expand-Archive -Path $zip -DestinationPath $ex -Force; "
        L"  $inner = Get-ChildItem $ex -Directory | Select-Object -First 1; "
        L"  Get-ChildItem -Force -Path $inner.FullName | ForEach-Object { Copy-Item -Path $_.FullName -Destination $dst -Recurse -Force }; "
        L"  Remove-Item -Force $zip; Remove-Item -Recurse -Force $ex "
        L"}";
    std::wstring cmd = L"powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand " + EncodeBase64Utf16LE(psScript);
    DWORD rc = RunCmdStream(cmd, L"", false);
    if (rc != 0) {
        PostLog(L"[ERROR] Ошибка загрузки ресурсов из GitHub!");
        return false;
    }
    bool hasModel = FileExistsW(installDir + L"\\ue5\\Content\\Characters\\LinXuan\\SK_LinXuan_Tripo.fbx");
    PostLog(hasModel ? L"[OK] Ресурсы установлены (Tripo FBX + 12 анимаций + 4 оружия + C++ UE5)!" : L"[WARN] Папка скачана, проверьте структуру.");
    return true;
}

bool ValidateUE(const std::wstring& ueDir) {
    if (!FileExistsW(ueDir + L"\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe")) {
        PostLog(L"[ERROR] Unreal Engine не найден в: " + ueDir);
        PostLog(L"Укажите папку Unreal Engine 5.4 / 5.5 (где лежит папка Engine).");
        return false;
    }
    return true;
}

bool StepBuildAndSetupUE(const std::wstring& installDir, const std::wstring& ueDir) {
    if (!ValidateUE(ueDir)) return false;
    std::wstring uproject = installDir + L"\\ue5\\JadeShatter.uproject";
    if (!FileExistsW(uproject)) {
        PostLog(L"[ERROR] Не найден JadeShatter.uproject. Сначала скачайте ресурсы!");
        return false;
    }
    PostLog(L"=== [2/4] Компиляция C++ модуля JadeShatterEditor (Win64 Development) ===");
    std::wstring buildCmd = L"\"" + ueDir + L"\\Engine\\Build\\BatchFiles\\Build.bat\" JadeShatterEditor Win64 Development -Project=\"" + uproject + L"\" -WaitMutex -NoHotReload";
    if (RunCmdStream(buildCmd, installDir + L"\\ue5") != 0) {
        PostLog(L"[ERROR] Сборка C++ завершилась с ошибкой (проверьте наличие Visual Studio 2022 + Desktop C++ / Win10-11 SDK).");
        return false;
    }

    PostLog(L"=== [3/4] Импорт Tripo-модели, оружий, 12 анимаций и создание уровня L_RainCourtyard ===");
    std::wstring pyScript = installDir + L"\\ue5\\Scripts\\setup_ue5_project.py";
    std::wstring setupCmd = L"\"" + ueDir + L"\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe\" \"" + uproject + L"\" -ExecutePythonScript=\"" + pyScript + L"\" -nop4 -unattended -nosplash -NullRHI";
    if (RunCmdStream(setupCmd, installDir + L"\\ue5") != 0) {
        PostLog(L"[ERROR] Скрипт автонастройки UE5 завершился с ошибкой!");
        return false;
    }
    PostLog(L"[OK] Сцена L_RainCourtyard, BP_LinXuan и 12 анимаций собраны в UE5!");
    return true;
}

bool StepPackageShippingExe(const std::wstring& installDir, const std::wstring& ueDir) {
    if (!ValidateUE(ueDir)) return false;
    std::wstring uproject = installDir + L"\\ue5\\JadeShatter.uproject";
    std::wstring outDir = installDir + L"\\ue5\\Build";
    PostLog(L"=== [4/4] Упаковка автономного JadeShatter.exe (BuildCookRun Shipping Win64) ===");
    std::wstring cmd =
        L"\"" + ueDir + L"\\Engine\\Build\\BatchFiles\\RunUAT.bat\" BuildCookRun "
        L"-project=\"" + uproject + L"\" -noP4 -platform=Win64 -clientconfig=Shipping "
        L"-cook -allmaps -build -stage -pak -archive -archivedirectory=\"" + outDir + L"\" -utf8output -unattended";
    if (RunCmdStream(cmd, installDir + L"\\ue5") != 0) {
        PostLog(L"[ERROR] Упаковка RunUAT завершилась с ошибкой.");
        return false;
    }
    PostLog(L"[SUCCESS] Готовый .exe игры: " + outDir + L"\\Windows\\JadeShatter.exe");
    return true;
}

void StepLaunchGame(const std::wstring& installDir, const std::wstring& ueDir) {
    std::wstring shippedExe = installDir + L"\\ue5\\Build\\Windows\\JadeShatter.exe";
    if (FileExistsW(shippedExe)) {
        PostLog(L"[LAUNCH] Запуск автономной сборки: " + shippedExe);
        ShellExecuteW(g_hwnd, L"open", shippedExe.c_str(), L"", (installDir + L"\\ue5\\Build\\Windows").c_str(), SW_SHOWNORMAL);
        return;
    }
    std::wstring editorExe = ueDir + L"\\Engine\\Binaries\\Win64\\UnrealEditor.exe";
    std::wstring uproject = installDir + L"\\ue5\\JadeShatter.uproject";
    if (!FileExistsW(editorExe) || !FileExistsW(uproject)) {
        PostLog(L"[ERROR] Не найден UnrealEditor.exe или JadeShatter.uproject. Выполните установку и настройку.");
        return;
    }
    PostLog(L"[LAUNCH] Запуск игровой сцены /Game/Maps/L_RainCourtyard в режиме Standalone UE5...");
    std::wstring args = L"\"" + uproject + L"\" /Game/Maps/L_RainCourtyard -game -ResX=1600 -ResY=900 -windowed";
    ShellExecuteW(g_hwnd, L"open", editorExe.c_str(), args.c_str(), (installDir + L"\\ue5").c_str(), SW_SHOWNORMAL);
}

struct TaskArgs {
    int mode;
    std::wstring installDir;
    std::wstring ueDir;
};

DWORD WINAPI WorkerThread(LPVOID lp) {
    auto* args = static_cast<TaskArgs*>(lp);
    if (args->mode == IDC_BTN_ALL) {
        if (StepDownloadRepo(args->installDir) && StepBuildAndSetupUE(args->installDir, args->ueDir)) {
            StepLaunchGame(args->installDir, args->ueDir);
        }
    } else if (args->mode == IDC_BTN_DOWNLOAD) {
        StepDownloadRepo(args->installDir);
    } else if (args->mode == IDC_BTN_SETUP_UE) {
        StepBuildAndSetupUE(args->installDir, args->ueDir);
    } else if (args->mode == IDC_BTN_PACKAGE) {
        StepPackageShippingExe(args->installDir, args->ueDir);
    }
    delete args;
    PostMessageW(g_hwnd, WM_APP_DONE, 0, 0);
    return 0;
}

std::wstring BrowseFolder(HWND owner, const wchar_t* title) {
    BROWSEINFOW bi{};
    bi.hwndOwner = owner;
    bi.lpszTitle = title;
    bi.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;
    PIDLIST_ABSOLUTE pidl = SHBrowseForFolderW(&bi);
    if (!pidl) return L"";
    wchar_t path[MAX_PATH]{};
    std::wstring out;
    if (SHGetPathFromIDListW(pidl, path)) out = path;
    CoTaskMemFree(pidl);
    return out;
}

LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_CREATE: {
        g_hFont = CreateFontW(16, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE,
            DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH, L"Segoe UI");
        g_hBold = CreateFontW(18, 0, 0, 0, FW_SEMIBOLD, FALSE, FALSE, FALSE,
            DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH, L"Segoe UI");

        auto makeCtrl = [&](const wchar_t* cls, const wchar_t* txt, DWORD style, int x, int y, int w, int h, int id, bool bold = false) {
            HWND c = CreateWindowW(cls, txt, WS_CHILD | WS_VISIBLE | style, x, y, w, h, hwnd, reinterpret_cast<HMENU>(static_cast<INT_PTR>(id)), nullptr, nullptr);
            SendMessageW(c, WM_SETFONT, reinterpret_cast<WPARAM>(bold ? g_hBold : g_hFont), TRUE);
            return c;
        };

        makeCtrl(L"STATIC", L"Нефритовый Раскол (Jade Shatter) — Установщик и Лаунчер UE5", 0, 16, 12, 630, 24, 0, true);
        makeCtrl(L"STATIC", L"Папка установки:", 0, 16, 46, 130, 22, 0);
        g_editInstall = makeCtrl(L"EDIT", L"C:\\Games\\JadeShatter", WS_BORDER | ES_AUTOHSCROLL, 150, 44, 445, 24, IDC_EDIT_INSTALL);
        makeCtrl(L"BUTTON", L"...", BS_PUSHBUTTON, 602, 44, 44, 24, IDC_BTN_BROWSE_IN);

        makeCtrl(L"STATIC", L"Unreal Engine 5:", 0, 16, 78, 130, 22, 0);
        std::wstring detectedUE = DetectUnrealEngine();
        g_editUE = makeCtrl(L"EDIT", detectedUE.c_str(), WS_BORDER | ES_AUTOHSCROLL, 150, 76, 445, 24, IDC_EDIT_UE);
        makeCtrl(L"BUTTON", L"...", BS_PUSHBUTTON, 602, 76, 44, 24, IDC_BTN_BROWSE_UE);

        g_btns[0] = makeCtrl(L"BUTTON", L"1. Полная установка + настройка UE5 + запуск", BS_DEFPUSHBUTTON, 16, 114, 310, 32, IDC_BTN_ALL, true);
        g_btns[1] = makeCtrl(L"BUTTON", L"Запустить сцену UE5", BS_PUSHBUTTON, 336, 114, 310, 32, IDC_BTN_LAUNCH, true);
        g_btns[2] = makeCtrl(L"BUTTON", L"Только скачать из GitHub", BS_PUSHBUTTON, 16, 154, 200, 28, IDC_BTN_DOWNLOAD);
        g_btns[3] = makeCtrl(L"BUTTON", L"Собрать C++ и сцену L_RainCourtyard", BS_PUSHBUTTON, 226, 154, 210, 28, IDC_BTN_SETUP_UE);
        g_btns[4] = makeCtrl(L"BUTTON", L"Упаковать в Shipping .EXE", BS_PUSHBUTTON, 446, 154, 200, 28, IDC_BTN_PACKAGE);

        g_logBox = makeCtrl(L"EDIT", L"", WS_BORDER | WS_VSCROLL | ES_MULTILINE | ES_AUTOVSCROLL | ES_READONLY, 16, 192, 630, 274, IDC_LOG_BOX);
        AppendLogUI(L"Готово к работе. Репозиторий: https://github.com/Mugen00/Site_USA_Test_Mihaylo");
        AppendLogUI(L"Обнаружен UE5: " + detectedUE);
        break;
    }
    case WM_COMMAND: {
        int id = LOWORD(wp);
        if (id == IDC_BTN_BROWSE_IN) {
            std::wstring p = BrowseFolder(hwnd, L"Выберите папку установки Jade Shatter");
            if (!p.empty()) SetWindowTextW(g_editInstall, p.c_str());
        } else if (id == IDC_BTN_BROWSE_UE) {
            std::wstring p = BrowseFolder(hwnd, L"Выберите корневую папку Unreal Engine 5 (UE_5.4 / UE_5.5)");
            if (!p.empty()) SetWindowTextW(g_editUE, p.c_str());
        } else if (id == IDC_BTN_LAUNCH) {
            StepLaunchGame(GetWindowTextWStr(g_editInstall), GetWindowTextWStr(g_editUE));
        } else if (id == IDC_BTN_ALL || id == IDC_BTN_DOWNLOAD || id == IDC_BTN_SETUP_UE || id == IDC_BTN_PACKAGE) {
            if (InterlockedCompareExchange(&g_busy, 1, 0) == 0) {
                SetButtonsEnabled(false);
                auto* args = new TaskArgs{ id, GetWindowTextWStr(g_editInstall), GetWindowTextWStr(g_editUE) };
                HANDLE th = CreateThread(nullptr, 0, WorkerThread, args, 0, nullptr);
                if (th) {
                    CloseHandle(th);
                } else {
                    delete args;
                    InterlockedExchange(&g_busy, 0);
                    SetButtonsEnabled(true);
                    AppendLogUI(L"[ERROR] Не удалось создать рабочий поток.");
                }
            }
        }
        break;
    }
    case WM_APP_LOG: {
        auto* s = reinterpret_cast<std::wstring*>(lp);
        if (s) {
            AppendLogUI(*s);
            delete s;
        }
        break;
    }
    case WM_APP_DONE:
        InterlockedExchange(&g_busy, 0);
        SetButtonsEnabled(true);
        break;
    case WM_DESTROY:
        if (g_hFont) { DeleteObject(g_hFont); g_hFont = nullptr; }
        if (g_hBold) { DeleteObject(g_hBold); g_hBold = nullptr; }
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

} // namespace

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, PWSTR, int nCmdShow) {
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    WNDCLASSW wc{};
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInst;
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.hbrBackground = reinterpret_cast<HBRUSH>(COLOR_WINDOW + 1);
    wc.lpszClassName = L"JadeShatterUE5LauncherWnd";
    RegisterClassW(&wc);

    g_hwnd = CreateWindowExW(
        0, wc.lpszClassName, L"Jade Shatter — UE5 Installer & Launcher (.EXE)",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        CW_USEDEFAULT, CW_USEDEFAULT, 676, 514, nullptr, nullptr, hInst, nullptr
    );
    ShowWindow(g_hwnd, nCmdShow);
    UpdateWindow(g_hwnd);

    MSG m;
    while (GetMessageW(&m, nullptr, 0, 0)) {
        TranslateMessage(&m);
        DispatchMessageW(&m);
    }
    CoUninitialize();
    return 0;
}

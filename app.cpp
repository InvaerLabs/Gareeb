#include <windows.h>
#include <shellapi.h>

LRESULT CALLBACK WindowProc(HWND window, UINT message, WPARAM wParam, LPARAM lParam) {
    if (message == WM_DESTROY) {
        PostQuitMessage(0);
        return 0;
    }

    return DefWindowProcW(window, message, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int showCommand) {
    int argumentCount = 0;
    LPWSTR* arguments = CommandLineToArgvW(GetCommandLineW(), &argumentCount);
    LPCWSTR title = L"Gareeb";

    if (arguments) {
        for (int i = 1; i + 1 < argumentCount; ++i) {
            if (lstrcmpW(arguments[i], L"--title") == 0) {
                title = arguments[i + 1];
                break;
            }
        }
    }

    constexpr wchar_t windowClass[] = L"GareebIdleWindow";
    WNDCLASSW windowDefinition{};
    windowDefinition.lpfnWndProc = WindowProc;
    windowDefinition.hInstance = instance;
    windowDefinition.lpszClassName = windowClass;
    windowDefinition.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    windowDefinition.hbrBackground = GetSysColorBrush(COLOR_WINDOW);

    if (!RegisterClassW(&windowDefinition) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS) {
        return 1;
    }

    HWND window = CreateWindowExW(
        0,
        windowClass,
        title,
        WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT,
        CW_USEDEFAULT,
        480,
        320,
        nullptr,
        nullptr,
        instance,
        nullptr
    );
    if (arguments) LocalFree(arguments);
    if (!window) return 1;

    ShowWindow(window, showCommand);
    UpdateWindow(window);

    MSG message{};
    while (GetMessageW(&message, nullptr, 0, 0) > 0) {
        TranslateMessage(&message);
        DispatchMessageW(&message);
    }

    return static_cast<int>(message.wParam);
}
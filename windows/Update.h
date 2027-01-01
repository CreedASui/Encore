#pragma once
#include <string>
namespace Encore {
    std::wstring ProgramPath();
    std::string HashFile(const std::wstring& path);
    bool CheckForUpgrade();
    int CheckChannel();
    int TestInstall();
    bool Relaunch();
    bool FinishRestart();
}

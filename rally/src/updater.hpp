#pragma once
// Android: asks GitHub whether a newer build of the game has been released, then downloads and installs it
// from inside the game (Android shows its own "Update?" prompt on top).
#include <string>

namespace rally {

class Updater {
public:
    void Start();                       // background check (no-op off Android or for local dev builds)
    bool Available() const;             // a newer release exists
    int LatestBuild() const;
    static int ThisBuild();             // build number baked in by the release workflow (0 = local build)
    enum class Install { Idle = 0, Downloading = 1, Installing = 2, Failed = 3, NeedsPermission = 4 };
    void StartInstall();                // download the latest APK in the background and hand it to Android's installer
    Install State() const;              // polled by the title screen
    float Progress() const;             // download progress 0..1
    std::string Error() const;
};

}  // namespace rally

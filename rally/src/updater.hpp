#pragma once
// Android: asks GitHub whether a newer build of the game has been released, and opens the download.
#include <string>

namespace rally {

class Updater {
public:
    void Start();                       // background check (no-op off Android or for local dev builds)
    bool Available() const;             // a newer release exists
    int LatestBuild() const;
    static int ThisBuild();             // build number baked in by the release workflow (0 = local build)
    static void OpenDownload();         // opens the latest APK in the browser
};

}  // namespace rally

#include <iostream>
#include <thread>
#include <chrono>
#include <iomanip>

int main(int argc, char* argv[]) {
    std::string appName = (argc > 0) ? argv[0] : "Spoofed Game";

    size_t lastSlash = appName.find_last_of("/\\");
    if (lastSlash != std::string::npos) {
        appName = appName.substr(lastSlash + 1);
    }

    std::cout << "=========================================\n";
    std::cout << "      Gareeb | Active Process Runner     \n";
    std::cout << "=========================================\n";
    std::cout << "[+] Process Name : " << appName << "\n";
    std::cout << "[+] Status       : RUNNING (Idle Mode)\n";
    std::cout << "[!] Keep this window open for quest progress.\n";
    std::cout << "[*] Press Ctrl+C or close window to stop.\n\n";

    int seconds = 0;
    while (true) {
        int hrs = seconds / 3600;
        int mins = (seconds % 3600) / 60;
        int secs = seconds % 60;

        std::cout << "\r[Active Time] "
                  << std::setfill('0') << std::setw(2) << hrs << ":"
                  << std::setfill('0') << std::setw(2) << mins << ":"
                  << std::setfill('0') << std::setw(2) << secs << std::flush;

        std::this_thread::sleep_for(std::chrono::seconds(1));
        seconds++;
    }

    return 0;
}
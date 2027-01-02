/*
 * Inkipite - offline worldbuilding codex
 * Copyright (C) 2026 Teodora Stankovic
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import java.io.File;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * What the Inkipite icon of the installed packages (jpackage) runs.
 * It does what inkipite.sh and inkipite.ps1 do for the zip and tar.gz packages:
 * starts the server if it is not running yet, then opens Inkipite in a window of its own.
 * With --stop it asks the server to stop instead ("Ugasi Inkipite").
 *
 * It is a program of its own, next to inkipite.jar and not inside it, so Spring stays as it is.
 * Only the JDK is used, so it is one file without dependencies.
 */
public final class InkipiteLauncher {

    private static final String URL = "http://127.0.0.1:8765";
    /** an ordinary browser tab keeps "localhost", so the language picked in it before stays */
    private static final String TAB_URL = "http://localhost:8765";
    private static final Path HOME = Path.of(System.getProperty("user.home"), "inkipite");
    private static final Path LOGS = HOME.resolve("logs");
    /** the window's own browser profile, the same one the launch scripts use */
    private static final Path WINDOW = HOME.resolve("window");
    private static final boolean WINDOWS = System.getProperty("os.name").startsWith("Windows");
    private static final boolean SERBIAN = Locale.getDefault().getLanguage().matches("sr|hr|bs|sh|me");
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(1))
            .build();

    private InkipiteLauncher() {
    }

    public static void main(String[] args) throws Exception {
        if (List.of(args).contains("--stop")) {
            stop();
            return;
        }
        Files.createDirectories(LOGS);
        // two quick clicks on the icon must not start two servers: the second waits here
        // until the first has finished starting, then finds Inkipite running
        try (FileChannel channel = FileChannel.open(LOGS.resolve("launcher.lock"),
                StandardOpenOption.CREATE, StandardOpenOption.WRITE);
             FileLock ignored = channel.lock()) {
            if (!running()) {
                if (portTaken()) {
                    fail("Port 8765 već koristi neki drugi program.",
                            "Port 8765 is already used by another program.");
                }
                startServer();
            }
        }
        openWindow();
    }

    /** true only if the program answering on the port is really Inkipite */
    private static boolean running() {
        try {
            HttpResponse<String> answer = HTTP.send(
                    HttpRequest.newBuilder(URI.create(URL + "/api/v1/ping")).timeout(Duration.ofSeconds(1)).build(),
                    HttpResponse.BodyHandlers.ofString());
            return answer.statusCode() == 200 && answer.body().contains("inkipite");
        } catch (IOException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private static boolean portTaken() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("127.0.0.1", 8765), 1000);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /**
     * Starts inkipite.jar with the Java that came with the package, as a process of its own,
     * so it keeps running after this launcher has opened the window and finished.
     */
    private static void startServer() throws Exception {
        Path appDir = Path.of(InkipiteLauncher.class.getProtectionDomain().getCodeSource().getLocation().toURI())
                .getParent();
        // javaw on Windows: java.exe would open a black console window next to Inkipite
        Path java = Path.of(System.getProperty("java.home"), "bin", WINDOWS ? "javaw.exe" : "java");
        // the server keeps its own log (inkipite.log); this file only catches what happens before
        // that log starts, and is written anew at every start
        new ProcessBuilder(java.toString(), "-jar", appDir.resolve("inkipite.jar").toString())
                .redirectErrorStream(true)
                .redirectOutput(LOGS.resolve("inkipite-console.log").toFile())
                .start();
        // wait up to 60 seconds; the first start after an update also checks the database
        for (int i = 0; i < 120 && !running(); i++) {
            Thread.sleep(500);
        }
        if (!running()) {
            fail("Nije uspelo pokretanje. Pogledaj inkipite.log i inkipite-console.log u " + LOGS,
                    "Inkipite did not start. See inkipite.log and inkipite-console.log in " + LOGS);
        }
    }

    /**
     * A window without tabs or address bar if a Chrome relative is there, else an ordinary tab.
     * Closing the window stops Inkipite too, the same way the "ugasi Inkipite" button does.
     */
    private static void openWindow() throws IOException, InterruptedException {
        String browser = System.getenv("INKIPITE_BROWSER");
        if (browser == null || browser.isBlank()) {
            browser = findAppBrowser();
        } else if (!new File(browser).getName().toLowerCase(Locale.ROOT).matches(".*(chrom|brave|msedge|microsoft-edge).*")) {
            run(browser, TAB_URL);
            return;
        }
        if (browser != null) {
            writeFirstPreferences();
            if (!profileInUse()) {
                clearCache();
            }
            // --start-maximized: the window opens over the whole screen, with its title bar and close button kept
            List<String> command = new ArrayList<>(List.of(browser, "--app=" + URL, "--user-data-dir=" + WINDOW,
                    "--start-maximized", "--no-first-run", "--no-default-browser-check"));
            if (!WINDOWS) {
                // names the window under X11; on Wayland it is named after the address (see the .desktop file)
                command.add("--class=Inkipite");
            }
            run(command.toArray(String[]::new));
            if (waitForWindowsToClose()) {
                stopServer();
            }
        } else if (WINDOWS) {
            run("rundll32", "url.dll,FileProtocolHandler", TAB_URL);
        } else if (onPath("firefox") != null) {
            run("firefox", TAB_URL);
        } else {
            run("xdg-open", TAB_URL);
        }
    }

    /** Edge on Windows (always there), else Chrome; on Linux the first Chrome relative on PATH */
    private static String findAppBrowser() {
        if (WINDOWS) {
            String x86 = System.getenv("ProgramFiles(x86)");
            String x64 = System.getenv("ProgramFiles");
            String local = System.getenv("LOCALAPPDATA");
            for (String path : new String[] {
                    x86 + "\\Microsoft\\Edge\\Application\\msedge.exe",
                    x64 + "\\Microsoft\\Edge\\Application\\msedge.exe",
                    local + "\\Microsoft\\Edge\\Application\\msedge.exe",
                    x64 + "\\Google\\Chrome\\Application\\chrome.exe",
                    x86 + "\\Google\\Chrome\\Application\\chrome.exe",
                    local + "\\Google\\Chrome\\Application\\chrome.exe"}) {
                if (!path.startsWith("null") && new File(path).isFile()) {
                    return path;
                }
            }
            return null;
        }
        for (String name : new String[] {"chromium-browser", "chromium", "google-chrome-stable", "google-chrome",
                "brave-browser", "microsoft-edge-stable"}) {
            String found = onPath(name);
            if (found != null) {
                return found;
            }
        }
        return null;
    }

    private static String onPath(String name) {
        String path = System.getenv("PATH");
        if (path == null) {
            return null;
        }
        for (String dir : path.split(File.pathSeparator)) {
            File file = new File(dir, name);
            if (file.isFile() && file.canExecute()) {
                return file.getPath();
            }
        }
        return null;
    }

    /**
     * A new profile starts with the system title bar and without the translation offer (the browser
     * takes the Serbian pages for a foreign language); "Local State" stops it from staying in the
     * background once the window is closed. Each file is written only once, never overwritten.
     */
    private static void writeFirstPreferences() throws IOException {
        Path prefs = WINDOW.resolve("Default").resolve("Preferences");
        Files.createDirectories(prefs.getParent());
        if (Files.notExists(prefs)) {
            Files.writeString(prefs, "{\"translate\":{\"enabled\":false},\"browser\":{\"custom_chrome_frame\":false}}\n");
        }
        Path state = WINDOW.resolve("Local State");
        if (Files.notExists(state)) {
            Files.writeString(state, "{\"background_mode\":{\"enabled\":false}}\n");
        }
    }

    /**
     * Pages kept from an older version would show it again after an update. The window needs no
     * cache between runs, so it starts without one; called only while no Inkipite window is open.
     */
    private static void clearCache() throws IOException {
        for (String dir : new String[] {"Cache", "Code Cache"}) {
            Path cache = WINDOW.resolve("Default").resolve(dir);
            if (Files.isDirectory(cache)) {
                try (var paths = Files.walk(cache)) {
                    paths.sorted(java.util.Comparator.reverseOrder()).forEach(path -> path.toFile().delete());
                }
            }
        }
    }

    /**
     * Waits until every window of the profile is closed. The lock on the profile says that, not the
     * process started above: Edge can end it at once and go on in a process of its own, and a second
     * click only hands its window to the browser that is already open. False if the lock never shows
     * up (a browser that keeps none): then the server is left running rather than stopped too early.
     */
    private static boolean waitForWindowsToClose() throws InterruptedException {
        long deadline = System.nanoTime() + Duration.ofSeconds(30).toNanos();
        while (!profileInUse()) {
            if (System.nanoTime() > deadline) {
                return false;
            }
            Thread.sleep(250);
        }
        while (profileInUse()) {
            Thread.sleep(1000);
        }
        return true;
    }

    /**
     * True while a browser still runs with the window's profile: it holds SingletonLock (Linux)
     * or keeps "lockfile" open (Windows).
     */
    private static boolean profileInUse() {
        if (!WINDOWS) {
            return Files.isSymbolicLink(WINDOW.resolve("SingletonLock"));
        }
        Path lock = WINDOW.resolve("lockfile");
        if (Files.notExists(lock)) {
            return false;
        }
        try (FileChannel ignored = FileChannel.open(lock, StandardOpenOption.WRITE)) {
            return false;
        } catch (IOException e) {
            return true;
        }
    }

    private static Process run(String... command) throws IOException {
        return new ProcessBuilder(command)
                .redirectErrorStream(true)
                .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .start();
    }

    /** "Ugasi Inkipite": the server closes itself and the database properly (POST /api/v1/shutdown) */
    private static void stop() throws InterruptedException {
        boolean wasRunning = running();
        if (wasRunning) {
            stopServer();
            for (int i = 0; i < 30 && running(); i++) {
                Thread.sleep(500);
            }
            if (running()) {
                fail("Inkipite nije uspeo da se ugasi.", "Inkipite did not stop.");
            }
        }
        say(wasRunning ? "Inkipite je ugašen." : "Inkipite nije bio pokrenut.",
                wasRunning ? "Inkipite has stopped." : "Inkipite was not running.");
        // the message box leaves Swing's threads behind, which would keep this program alive
        System.exit(0);
    }

    /** asks the server to close itself and the database properly (POST /api/v1/shutdown) */
    private static void stopServer() throws InterruptedException {
        try {
            HTTP.send(HttpRequest.newBuilder(URI.create(URL + "/api/v1/shutdown"))
                    .timeout(Duration.ofSeconds(3))
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build(), HttpResponse.BodyHandlers.discarding());
        } catch (IOException e) {
            // already stopped, e.g. with the "ugasi Inkipite" button
        }
    }

    private static void fail(String serbian, String english) {
        say(serbian, english);
        System.exit(1);
    }

    /** a small message box; only the console when there is no screen (a test run) */
    private static void say(String serbian, String english) {
        String text = SERBIAN ? serbian : english;
        System.err.println(text);
        if (java.awt.GraphicsEnvironment.isHeadless()) {
            return;
        }
        try {
            javax.swing.UIManager.setLookAndFeel(javax.swing.UIManager.getSystemLookAndFeelClassName());
        } catch (Exception e) {
            // the plain look is fine too
        }
        javax.swing.JOptionPane.showMessageDialog(null, text, "Inkipite", javax.swing.JOptionPane.PLAIN_MESSAGE);
    }
}

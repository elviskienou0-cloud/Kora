package online.koratalent.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * Mises à jour de la partie web de l'app sans réinstaller l'APK.
 * Les versions sont publiées, signées, dans la release GitHub « app-bundle ».
 */
@CapacitorPlugin(name = "KoraUpdater")
public class KoraUpdaterPlugin extends Plugin {

    /**
     * Niveau de la partie native. À augmenter à chaque changement qui exige un
     * nouvel APK (plugin, permission, version de Capacitor ou d'Android). La CI
     * le lit ici pour empêcher l'envoi d'une version web à un APK trop ancien.
     * 2 : stockage natif de la session (@capacitor/preferences).
     */
    static final int NATIVE_LEVEL = 2;

    private static final String MANIFEST_BASE = "https://github.com/elviskienou0-cloud/Kora/releases/download/app-bundle/";
    private static final long MAX_MANIFEST_BYTES = 16 * 1024;
    private static final long MAX_BUNDLE_BYTES = 40L * 1024 * 1024;

    private volatile boolean checking = false;

    @PluginMethod
    public void getState(PluginCall call) {
        Context context = getContext();
        SharedPreferences p = KoraBundleStore.prefs(context);
        JSObject result = new JSObject();
        result.put("nativeLevel", NATIVE_LEVEL);
        result.put("channel", KoraBundleStore.channel(context));
        result.put("builtinVersion", KoraBundleStore.builtinVersion(context));
        result.put("currentVersion", KoraBundleStore.currentVersion(context));
        result.put("pendingVersion", p.getLong("pending_version", 0));
        call.resolve(result);
    }

    /** Appelée par l'app une fois l'interface affichée : confirme la version en essai. */
    @PluginMethod
    public void notifyReady(PluginCall call) {
        long version = call.getLong("version", 0L);
        JSObject result = new JSObject();
        result.put("confirmed", KoraBundleStore.confirm(getContext(), version));
        call.resolve(result);
    }

    @PluginMethod
    public void check(PluginCall call) {
        if (checking) {
            call.resolve(status("busy"));
            return;
        }
        checking = true;
        getBridge().execute(() -> {
            try {
                call.resolve(runCheck());
            } catch (Exception error) {
                JSObject result = status("error");
                result.put("message", error.getMessage());
                call.resolve(result);
            } finally {
                checking = false;
            }
        });
    }

    /** Charge tout de suite la version téléchargée (après accord de l'utilisateur). */
    @PluginMethod
    public void applyNow(PluginCall call) {
        Context context = getContext();
        SharedPreferences p = KoraBundleStore.prefs(context);
        long pending = p.getLong("pending_version", 0);
        File dir = KoraBundleStore.bundleDir(context, pending);
        if (pending == 0 || !dir.isDirectory()) {
            call.resolve(status("nothing"));
            return;
        }
        p.edit().putLong("trial_version", pending).putInt("trial_boots", 1).remove("pending_version").commit();
        context.getSharedPreferences("CapWebViewSettings", Context.MODE_PRIVATE)
            .edit().putString("serverBasePath", dir.getAbsolutePath()).commit();
        call.resolve(status("applied"));
        getActivity().runOnUiThread(() -> getBridge().setServerBasePath(dir.getAbsolutePath()));
    }

    private JSObject status(String value) {
        JSObject result = new JSObject();
        result.put("status", value);
        return result;
    }

    private JSObject runCheck() throws Exception {
        Context context = getContext();
        SharedPreferences p = KoraBundleStore.prefs(context);
        String channel = KoraBundleStore.channel(context);

        JSONObject manifest = new JSONObject(new String(download(MANIFEST_BASE + "manifest-" + channel + ".json", MAX_MANIFEST_BYTES), StandardCharsets.UTF_8));
        long version = manifest.getLong("version");
        int minNative = manifest.getInt("min_native");
        String sha256 = manifest.getString("sha256").toLowerCase();
        long size = manifest.getLong("size");
        String url = manifest.getString("url");
        String signature = manifest.getString("sig");

        String message = UpdateVerifier.canonical(channel, version, minNative, sha256, size);
        if (!UpdateVerifier.verifySignature(message, signature, UpdateVerifier.PUBLIC_KEY_B64)) {
            return status("invalid_signature");
        }

        long current = KoraBundleStore.currentVersion(context);
        long pending = p.getLong("pending_version", 0);
        if (version <= Math.max(current, pending)) {
            JSObject result = status(pending > 0 && version == pending ? "ready" : "up_to_date");
            result.put("version", Math.max(current, pending));
            return result;
        }
        if (version == p.getLong("bad_version", 0)) return status("skipped");
        if (minNative > NATIVE_LEVEL) {
            JSObject result = status("native_required");
            result.put("version", version);
            return result;
        }
        if (!url.startsWith("https://") || size <= 0 || size > MAX_BUNDLE_BYTES) return status("invalid_manifest");

        File zip = new File(context.getCacheDir(), "kora-bundle-" + version + ".zip");
        File staging = new File(KoraBundleStore.bundlesDir(context), version + ".tmp");
        File target = KoraBundleStore.bundleDir(context, version);
        try {
            downloadToFile(url, zip, size);
            if (zip.length() != size || !UpdateVerifier.sha256Hex(zip).equals(sha256)) return status("invalid_bundle");
            UpdateVerifier.deleteRecursive(staging);
            UpdateVerifier.deleteRecursive(target);
            UpdateVerifier.unzip(zip, staging);
            if (!staging.renameTo(target)) throw new IOException("Installation impossible");
        } finally {
            //noinspection ResultOfMethodCallIgnored
            zip.delete();
            UpdateVerifier.deleteRecursive(staging);
        }

        p.edit().putLong("pending_version", version).commit();
        KoraBundleStore.cleanup(context);
        JSObject result = status("ready");
        result.put("version", version);
        return result;
    }

    private static HttpURLConnection open(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(30000);
        connection.setInstanceFollowRedirects(true);
        connection.setRequestProperty("Cache-Control", "no-cache");
        int code = connection.getResponseCode();
        if (code != 200) {
            connection.disconnect();
            throw new IOException("HTTP " + code);
        }
        return connection;
    }

    private static byte[] download(String address, long maxBytes) throws IOException {
        HttpURLConnection connection = open(address);
        try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            long total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > maxBytes) throw new IOException("Réponse trop volumineuse");
                output.write(buffer, 0, read);
            }
            return output.toByteArray();
        } finally {
            connection.disconnect();
        }
    }

    private static void downloadToFile(String address, File file, long expectedSize) throws IOException {
        HttpURLConnection connection = open(address);
        try (InputStream input = connection.getInputStream(); OutputStream output = new FileOutputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            long total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > expectedSize) throw new IOException("Archive plus grande que prévu");
                output.write(buffer, 0, read);
            }
        } finally {
            connection.disconnect();
        }
    }
}

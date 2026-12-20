package online.koratalent.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import androidx.core.content.pm.PackageInfoCompat;
import java.io.File;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * État des versions web téléchargées et choix de celle à charger au démarrage.
 *
 * Cycle d'une mise à jour : téléchargée (pending) -> en essai (trial) au démarrage
 * suivant -> confirmée (stable) quand l'app a bien démarré. Une version en essai
 * qui n'est pas confirmée après deux démarrages est abandonnée.
 */
final class KoraBundleStore {

    private static final String PREFS = "KoraUpdater";
    private static final String CAP_PREFS = "CapWebViewSettings";
    private static final String CAP_SERVER_PATH = "serverBasePath";
    static final int MAX_TRIAL_BOOTS = 2;

    private KoraBundleStore() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static File bundlesDir(Context context) {
        return new File(context.getFilesDir(), "kora-bundles");
    }

    static File bundleDir(Context context, long version) {
        return new File(bundlesDir(context), Long.toString(version));
    }

    /** Version et canal de la version web livrée dans l'APK (assets/public/kora-bundle.json). */
    static JSONObject builtinInfo(Context context) {
        try (InputStream input = context.getAssets().open("public/kora-bundle.json")) {
            byte[] bytes = new byte[input.available()];
            int read = input.read(bytes);
            return new JSONObject(new String(bytes, 0, Math.max(read, 0), StandardCharsets.UTF_8));
        } catch (Exception error) {
            return new JSONObject();
        }
    }

    static long builtinVersion(Context context) {
        return builtinInfo(context).optLong("version", 0);
    }

    static String channel(Context context) {
        String channel = builtinInfo(context).optString("channel", "direct");
        return "play".equals(channel) ? "play" : "direct";
    }

    /** Version web réellement chargée au prochain affichage. */
    static long currentVersion(Context context) {
        SharedPreferences p = prefs(context);
        long trial = p.getLong("trial_version", 0);
        if (trial > 0 && bundleDir(context, trial).isDirectory()) return trial;
        long stable = p.getLong("stable_version", 0);
        if (stable > 0 && bundleDir(context, stable).isDirectory()) return stable;
        return builtinVersion(context);
    }

    private static String binaryStamp(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return PackageInfoCompat.getLongVersionCode(info) + "/" + info.versionName;
        } catch (Exception error) {
            return "";
        }
    }

    private static void setServerPath(Context context, String path) {
        context.getSharedPreferences(CAP_PREFS, Context.MODE_PRIVATE).edit().putString(CAP_SERVER_PATH, path).commit();
    }

    /** À appeler dans MainActivity avant super.onCreate(), donc avant que Capacitor charge la page. */
    static void prepare(Context context) {
        try {
            SharedPreferences p = prefs(context);
            SharedPreferences.Editor editor = p.edit();

            // Nouvel APK installé : Capacitor repart sur la version livrée, on oublie tout.
            String stamp = binaryStamp(context);
            if (!stamp.equals(p.getString("binary_stamp", null))) {
                UpdateVerifier.deleteRecursive(bundlesDir(context));
                editor.clear().putString("binary_stamp", stamp).commit();
                setServerPath(context, "");
                return;
            }

            long pending = p.getLong("pending_version", 0);
            if (pending > 0 && bundleDir(context, pending).isDirectory()) {
                editor.putLong("trial_version", pending).putInt("trial_boots", 0).remove("pending_version");
            }
            editor.commit();

            long trial = p.getLong("trial_version", 0);
            if (trial > 0) {
                int boots = p.getInt("trial_boots", 0);
                if (boots >= MAX_TRIAL_BOOTS || !bundleDir(context, trial).isDirectory()) {
                    rollback(context, trial);
                    return;
                }
                p.edit().putInt("trial_boots", boots + 1).commit();
                setServerPath(context, bundleDir(context, trial).getAbsolutePath());
                return;
            }

            long stable = p.getLong("stable_version", 0);
            if (stable > 0 && bundleDir(context, stable).isDirectory()) {
                setServerPath(context, bundleDir(context, stable).getAbsolutePath());
            } else {
                setServerPath(context, "");
            }
        } catch (Exception error) {
            // En cas de doute, on charge la version livrée dans l'APK.
            setServerPath(context, "");
        }
    }

    static void rollback(Context context, long badVersion) {
        SharedPreferences p = prefs(context);
        p.edit().remove("trial_version").remove("trial_boots").putLong("bad_version", badVersion).commit();
        UpdateVerifier.deleteRecursive(bundleDir(context, badVersion));
        long stable = p.getLong("stable_version", 0);
        setServerPath(context, stable > 0 && bundleDir(context, stable).isDirectory() ? bundleDir(context, stable).getAbsolutePath() : "");
    }

    /** L'app a démarré avec la version en essai : elle devient la version stable. */
    static boolean confirm(Context context, long runningVersion) {
        SharedPreferences p = prefs(context);
        long trial = p.getLong("trial_version", 0);
        if (trial == 0 || trial != runningVersion) return false;
        p.edit().putLong("stable_version", trial).remove("trial_version").remove("trial_boots").commit();
        cleanup(context);
        return true;
    }

    /** Supprime les dossiers qui ne servent plus. */
    static void cleanup(Context context) {
        SharedPreferences p = prefs(context);
        long keepStable = p.getLong("stable_version", 0);
        long keepTrial = p.getLong("trial_version", 0);
        long keepPending = p.getLong("pending_version", 0);
        File[] dirs = bundlesDir(context).listFiles();
        if (dirs == null) return;
        for (File dir : dirs) {
            String name = dir.getName();
            if (name.equals(Long.toString(keepStable)) || name.equals(Long.toString(keepTrial)) || name.equals(Long.toString(keepPending))) continue;
            UpdateVerifier.deleteRecursive(dir);
        }
    }
}

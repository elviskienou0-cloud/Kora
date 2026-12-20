package online.koratalent.app;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Vérifications des mises à jour de l'app, sans dépendance Android
 * (testable avec un simple JDK).
 */
final class UpdateVerifier {

    /** Clé publique ECDSA P-256 ; la clé privée correspondante n'existe que dans les secrets GitHub. */
    static final String PUBLIC_KEY_B64 =
        "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEd9+X7Odd3vMTX+WHFQW2AvvA0sx/MLDRZVxLaoSgp4yo3dtEL6H8C2JP1eiJwPXZXFuK3kUcz1fSI0QZVcbsRg==";

    static final long MAX_UNZIPPED_BYTES = 120L * 1024 * 1024;
    static final int MAX_ENTRIES = 5000;

    private UpdateVerifier() {}

    /** Texte signé par la CI : toute modification d'un champ invalide la signature. */
    static String canonical(String channel, long version, int minNative, String sha256, long size) {
        return "kora-bundle|" + channel + "|" + version + "|" + minNative + "|" + sha256.toLowerCase() + "|" + size;
    }

    static boolean verifySignature(String message, String signatureB64, String publicKeyB64) {
        try {
            byte[] keyBytes = Base64.getDecoder().decode(publicKeyB64);
            PublicKey key = KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(keyBytes));
            Signature verifier = Signature.getInstance("SHA256withECDSA");
            verifier.initVerify(key);
            verifier.update(message.getBytes(StandardCharsets.UTF_8));
            return verifier.verify(Base64.getDecoder().decode(signatureB64.trim()));
        } catch (Exception error) {
            return false;
        }
    }

    static String sha256Hex(File file) throws IOException {
        try (InputStream input = new BufferedInputStream(new FileInputStream(file))) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = input.read(buffer)) != -1) digest.update(buffer, 0, read);
            StringBuilder hex = new StringBuilder();
            for (byte b : digest.digest()) hex.append(String.format("%02x", b));
            return hex.toString();
        } catch (java.security.NoSuchAlgorithmException error) {
            throw new IOException(error);
        }
    }

    /** Décompresse en refusant tout chemin qui sortirait du dossier cible. */
    static void unzip(File zip, File target) throws IOException {
        if (!target.mkdirs() && !target.isDirectory()) throw new IOException("Dossier impossible à créer");
        String root = target.getCanonicalPath() + File.separator;
        long total = 0;
        int entries = 0;
        try (ZipInputStream input = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)))) {
            ZipEntry entry;
            byte[] buffer = new byte[64 * 1024];
            while ((entry = input.getNextEntry()) != null) {
                if (++entries > MAX_ENTRIES) throw new IOException("Trop de fichiers");
                File out = new File(target, entry.getName());
                if (!out.getCanonicalPath().startsWith(root)) throw new IOException("Chemin interdit : " + entry.getName());
                if (entry.isDirectory()) {
                    if (!out.mkdirs() && !out.isDirectory()) throw new IOException("Dossier impossible à créer");
                    continue;
                }
                File parent = out.getParentFile();
                if (parent != null && !parent.mkdirs() && !parent.isDirectory()) throw new IOException("Dossier impossible à créer");
                try (OutputStream output = new FileOutputStream(out)) {
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        total += read;
                        if (total > MAX_UNZIPPED_BYTES) throw new IOException("Archive trop volumineuse");
                        output.write(buffer, 0, read);
                    }
                }
            }
        }
        if (!new File(target, "index.html").isFile()) throw new IOException("index.html absent");
    }

    static void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) for (File child : children) deleteRecursive(child);
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}

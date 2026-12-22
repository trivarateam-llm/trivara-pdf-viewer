package com.trivara.pdfviewer;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.security.MessageDigest;

/**
 * Keeps opened PDFs in private storage at files/pdfs/{sha256}/{name}.pdf and serves them to the
 * viewer in small pieces. Android only lends access to a picked file for a short time, so a saved
 * copy is what makes the recent list work later.
 */
@CapacitorPlugin(name = "PdfFiles")
public class PdfFilesPlugin extends Plugin {

    private static final int MAX_RANGE = 16 * 1024 * 1024;

    @PluginMethod
    public void importPdf(PluginCall call) {
        String value = call.getString("uri", "");
        Uri uri = Uri.parse(value);
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            call.reject("Only content:// addresses can be opened");
            return;
        }

        File temp = null;
        try {
            temp = File.createTempFile("import", ".pdf", getContext().getCacheDir());
            String id = copyAndHash(uri, temp);
            File stored = find(id);
            if (stored == null) {
                File folder = new File(root(), id);
                if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Cannot create folder");
                stored = new File(folder, displayName(uri));
                if (!temp.renameTo(stored)) throw new IOException("Cannot save the file");
            }
            JSObject result = new JSObject();
            result.put("id", id);
            result.put("name", stored.getName());
            result.put("size", stored.length());
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Could not open the file", e);
        } finally {
            if (temp != null) temp.delete();
        }
    }

    @PluginMethod
    public void readRange(PluginCall call) {
        long begin = call.getData().optLong("begin", -1);
        long end = call.getData().optLong("end", -1);
        if (begin < 0 || end < begin || end - begin > MAX_RANGE) {
            call.reject("Invalid range");
            return;
        }
        try (RandomAccessFile file = new RandomAccessFile(require(call), "r")) {
            byte[] bytes = new byte[(int) (Math.min(end, file.length()) - begin)];
            file.seek(begin);
            file.readFully(bytes);
            JSObject result = new JSObject();
            result.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Could not read the file", e);
        }
    }

    @PluginMethod
    public void getUri(PluginCall call) {
        try {
            JSObject result = new JSObject();
            result.put("uri", Uri.fromFile(require(call)).toString());
            call.resolve(result);
        } catch (Exception e) {
            call.reject("File not found", e);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        File file = find(call.getString("id", ""));
        if (file != null) {
            file.delete();
            file.getParentFile().delete();
        }
        call.resolve();
    }

    private File root() {
        return new File(getContext().getFilesDir(), "pdfs");
    }

    private File require(PluginCall call) throws FileNotFoundException {
        File file = find(call.getString("id", ""));
        if (file == null) throw new FileNotFoundException();
        return file;
    }

    private File find(String id) {
        if (id == null || !id.matches("[0-9a-f]{64}")) return null;
        File[] files = new File(root(), id).listFiles();
        return files == null || files.length == 0 ? null : files[0];
    }

    private String copyAndHash(Uri uri, File target) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (
            InputStream in = getContext().getContentResolver().openInputStream(uri);
            OutputStream out = new FileOutputStream(target)
        ) {
            if (in == null) throw new FileNotFoundException();
            byte[] buffer = new byte[1 << 16];
            int count;
            while ((count = in.read(buffer)) != -1) {
                digest.update(buffer, 0, count);
                out.write(buffer, 0, count);
            }
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format(java.util.Locale.ROOT, "%02x", b));
        return hex.toString();
    }

    private String displayName(Uri uri) {
        String name = null;
        String[] columns = { OpenableColumns.DISPLAY_NAME };
        try (Cursor cursor = getContext().getContentResolver().query(uri, columns, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) name = cursor.getString(0);
        } catch (Exception ignored) {
            // Some apps don't provide a name.
        }
        if (name == null) name = "Document";
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) name = name.substring(0, name.length() - 4);
        // Android limits file names to 255 bytes, and Tamil letters take three bytes each.
        while (name.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 240) {
            name = name.substring(0, name.offsetByCodePoints(name.length(), -1));
        }
        return (name.isEmpty() ? "Document" : name) + ".pdf";
    }
}

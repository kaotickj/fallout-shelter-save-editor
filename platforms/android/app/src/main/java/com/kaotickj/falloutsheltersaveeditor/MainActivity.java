package com.kaotickj.falloutsheltersaveeditor;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final int OPEN_FILE = 410, EXPORT_FILE = 411;
    private static final int MAX_TEXT = 45_000_000;
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/index.html";
    private static final String RADIO_GOODNEIGHBOR = "https://goodneighborblues.com/radio-stream";
    private static final String RADIO_PLAGUE = "https://metalfixradio.com/radio-stream";
    private static final String CSP = "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' " + RADIO_GOODNEIGHBOR + " " + RADIO_PLAGUE + "; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private final ExportBridge bridge = new ExportBridge();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xff040904);
        web.setFitsSystemWindows(true);
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        // Content URIs returned explicitly by the native document picker are needed for file inputs.
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        web.addJavascriptInterface(bridge, "AndroidVaultExport");
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (local(uri) && "GET".equals(request.getMethod())) {
                    WebResourceResponse response = loader.shouldInterceptRequest(uri);
                    if (response != null) {
                        Map<String,String> headers = new HashMap<>();
                        if (response.getResponseHeaders() != null) headers.putAll(response.getResponseHeaders());
                        headers.put("Content-Security-Policy", CSP);
                        headers.put("X-Content-Type-Options", "nosniff");
                        response.setResponseHeaders(headers);
                        return response;
                    }
                }
                // These are the only remote resource exceptions. CSP permits
                // them only as media, not as scripts, images, frames or fetches.
                if (!request.isForMainFrame() && "GET".equals(request.getMethod())
                        && (RADIO_GOODNEIGHBOR.equals(uri.toString())
                            || RADIO_PLAGUE.equals(uri.toString()))) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                    new HashMap<>(), new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (request.isForMainFrame() && local(uri)) return false;
                if (request.isForMainFrame() && request.hasGesture() && "https".equals(uri.getScheme()) && ("github.com".equals(uri.getHost()) || ("robot9706.github.io".equals(uri.getHost()) && uri.getPath()!=null && uri.getPath().startsWith("/FSSE/"))) && uri.getUserInfo()==null && uri.getPort()==-1) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,uri)); } catch (Exception ex) { notifyUser("No external browser available."); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser=callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*"); // .sav and .dat files often have no registered MIME type.
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(intent, OPEN_FILE); }
                catch (Exception ex) { chooser.onReceiveValue(null); chooser=null; notifyUser("No document picker available."); }
                return true;
            }
        });
        web.loadUrl(HOME);
    }

    private static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) &&
            uri.getPort()==-1 && uri.getUserInfo()==null && uri.getPath()!=null && uri.getPath().startsWith("/assets/");
    }

    private void notifyUser(String message) {
        runOnUiThread(() -> Toast.makeText(this,message,Toast.LENGTH_LONG).show());
    }

    // The bridge is accessible only in the bundled local page: remote loads and
    // navigation are blocked, CSP disables subframes, and the only remote
    // exceptions are the two HTTPS radio streams as media subresources.
    // Chunked UTF-16 transport avoids a single oversized WebView IPC message.
    public final class ExportBridge {
        private String name, mime;
        private StringBuilder payload;
        private boolean pending;
        @JavascriptInterface public synchronized boolean begin(String filename, String type) {
            if (pending || payload!=null || filename==null || !filename.matches("(?i).{1,200}\\.(sav|dat|json|csv)")) return false;
            name=filename.replaceAll("[/\\\\\\p{Cntrl}]", "_");
            String lower=name.toLowerCase(java.util.Locale.ROOT);
            mime=lower.endsWith(".json")?"application/json":lower.endsWith(".csv")?"text/csv":"application/octet-stream";
            payload=new StringBuilder();
            return true;
        }
        @JavascriptInterface public synchronized boolean append(String chunk) {
            if (pending || payload==null || chunk==null || chunk.length()>65536 || payload.length()+chunk.length()>MAX_TEXT) {
                if (!pending) payload=null;
                return false;
            }
            payload.append(chunk); return true;
        }
        @JavascriptInterface public synchronized void abort() { if(!pending)payload=null; }
        @JavascriptInterface public synchronized boolean finish() {
            if (pending || payload==null) return false;
            pending=true;
            runOnUiThread(() -> {
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(mime);
                intent.putExtra(Intent.EXTRA_TITLE,name);
                intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                try { startActivityForResult(intent,EXPORT_FILE); }
                catch(Exception ex){ clear();notifyUser("Unable to open the export picker."); }
            });
            return true;
        }
        synchronized String take() { return pending && payload!=null ? payload.toString() : null; }
        synchronized void clear() { payload=null;pending=false;name=null;mime=null; }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(request==OPEN_FILE) {
            ValueCallback<Uri[]> callback=chooser;chooser=null;
            if(callback!=null)callback.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);
        } else if(request==EXPORT_FILE) {
            if(uri==null||!"content".equals(uri.getScheme())){bridge.clear();notifyUser("Export cancelled.");return;}
            String content=bridge.take();
            if(content==null){bridge.clear();notifyUser("Export was lost. Please retry.");return;}
            new Thread(() -> {
                try(OutputStream output=getContentResolver().openOutputStream(uri,"wt")){
                    if(output==null)throw new IllegalStateException("No output stream");
                    output.write(content.getBytes(StandardCharsets.UTF_8));
                    notifyUser("Vault file saved.");
                } catch(Exception ex){notifyUser("Export failed. Your loaded vault is unchanged.");}
                finally{bridge.clear();}
            },"vault-export").start();
        }
    }

    @Override public void onBackPressed() {
        new android.app.AlertDialog.Builder(this).setTitle("Close terminal?")
            .setMessage("Unsaved vault changes will be lost. Export your save first.")
            .setNegativeButton("Stay",null).setPositiveButton("Close",(dialog,which)->finish()).show();
    }
    @Override protected void onDestroy() {
        if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}
        bridge.clear();
        if(web!=null){web.removeJavascriptInterface("AndroidVaultExport");web.destroy();}
        super.onDestroy();
    }
}

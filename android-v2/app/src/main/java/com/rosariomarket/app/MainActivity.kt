package com.rosariomarket.app

import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.UpdateAvailability
import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.graphics.Color
import android.view.Gravity
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebResourceRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.google.firebase.messaging.FirebaseMessaging
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var rootView: FrameLayout
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pageLoaded = false

    private var geoRequest: Pair<String, GeolocationPermissions.Callback>? = null
    private val webLocation = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        geoRequest?.let { (origin, callback) -> callback.invoke(origin, result.values.any { it }, false) }
        geoRequest = null
    }

    private val foregroundPermission =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            if (result[Manifest.permission.ACCESS_FINE_LOCATION] == true) {
                continuePermissionFlow()
            }
        }

    private val backgroundPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) {
            updateNearby()
            if (it) {
                GeofenceManager.scheduleRefresh(this)
                GeofenceManager.refresh(this)
            }
        }

    private fun reportPushPermission() {
        if (!::webView.isInitialized || isDestroyed) return
        val granted = androidx.core.app.NotificationManagerCompat.from(this).areNotificationsEnabled()
        webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('rm-push-permission',{detail:$granted}))", null)
    }

    private val productNotifications =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { reportPushPermission() }

    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) {
            if (it) continuePermissionFlow()
        }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback ?: return@registerForActivityResult
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            callback.onReceiveValue(uris)
            filePathCallback = null
        }

    private var pendingReceipt: ByteArray? = null
    private val saveReceipt = registerForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { uri ->
        val bytes = pendingReceipt
        pendingReceipt = null
        if (uri != null && bytes == null) MarketAlerts.notice(rootView,"Volvé a descargar el comprobante")
        if (uri != null && bytes != null) Thread {
            runCatching { requireNotNull(contentResolver.openOutputStream(uri)).use { it.write(bytes) } }
                .onSuccess { runOnUiThread { MarketAlerts.notice(rootView,"Comprobante PDF guardado") } }
                .onFailure { runOnUiThread { MarketAlerts.notice(rootView,"No se pudo guardar el comprobante") } }
        }.start()
    }

    // Icon aliases only affect the launcher. FCM service and deep-link activity keep their names.
    private inner class AndroidAppearanceBridge {
        private val icons = listOf("clasico", "oceano", "grafito", "cobre", "marfil")
        private fun component(icon: String) = android.content.ComponentName(packageName, "$packageName.Launcher_$icon")
        @JavascriptInterface
        fun getIcon(): String = icons.firstOrNull {
            packageManager.getComponentEnabledSetting(component(it)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
        } ?: "clasico"
        @JavascriptInterface
        fun setIcon(icon: String) {
            if (icon !in icons) return
            runOnUiThread {
                val page = Uri.parse(webView.url ?: return@runOnUiThread)
                if (page.scheme != "https" || page.host !in setOf("www.rosariomarket.com.ar","rosariomarket.com.ar") || page.path?.trimEnd('/') != "/apariencia") return@runOnUiThread
                if (icon == getIcon()) return@runOnUiThread
                runCatching {
                    // Enable the replacement before removing the previous shortcut.
                    packageManager.setComponentEnabledSetting(component(icon), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
                    icons.filter { it != icon }.forEach {
                        packageManager.setComponentEnabledSetting(component(it), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
                    }
                    MarketAlerts.notice(rootView, "Icono actualizado. El inicio puede demorar en mostrarlo.")
                }.onFailure {
                    MarketAlerts.notice(rootView, "No se pudo cambiar el icono en este dispositivo.")
                }
            }
        }
    }

    private inner class AndroidShareBridge {
        @JavascriptInterface
        fun receipt(encoded: String, share: Boolean) {
            if (encoded.length !in 100..2500000 || !encoded.startsWith("JVBERi0")) return
            val bytes = runCatching { android.util.Base64.decode(encoded, android.util.Base64.DEFAULT) }.getOrNull() ?: return
            runOnUiThread {
                val page = Uri.parse(webView.url ?: return@runOnUiThread)
                if (page.scheme != "https" || page.host !in setOf("www.rosariomarket.com.ar","rosariomarket.com.ar") || page.path?.trimEnd('/') !in setOf("/ordenes","/panel")) return@runOnUiThread
                runCatching {
                    if (!share && pendingReceipt != null) {
                        MarketAlerts.notice(rootView,"Elegí dónde guardar el comprobante")
                    } else if (!share) {
                        pendingReceipt = bytes
                        saveReceipt.launch("Rosario-Market-${System.currentTimeMillis()}.pdf")
                    } else if (share) {
                        val dir = java.io.File(cacheDir,"store-shares").apply { mkdirs() }
                        dir.listFiles()?.filter { it.lastModified() < System.currentTimeMillis()-86400000L }?.forEach { it.delete() }
                        val file = java.io.File.createTempFile("comprobante-", ".pdf",dir)
                        file.writeBytes(bytes)
                        val uri = androidx.core.content.FileProvider.getUriForFile(this@MainActivity, packageName+".storeImages",file)
                        val send = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        send.clipData = android.content.ClipData.newUri(contentResolver, "Comprobante", uri)
                        send.putExtra(Intent.EXTRA_SUBJECT, "Comprobante de Rosario Market")
                        startActivity(Intent.createChooser(send,"Compartir comprobante").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
                    }
                }.onFailure { pendingReceipt=null; MarketAlerts.notice(rootView,"No se pudo abrir el comprobante") }
            }
        }

        @JavascriptInterface
        fun shareStore(name: String, link: String, jpeg: String) {
            if (!Regex("https://www[.]rosariomarket[.]com[.]ar/negocio/[a-fA-F0-9]{24}").matches(link)) return
            val label = name.replace(Regex("[\\r\\n]+"), " ").trim().take(120)
            val image = runCatching {
                require(jpeg.length in 100..950000)
                val bytes = android.util.Base64.decode(jpeg, android.util.Base64.DEFAULT)
                val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                require(bounds.outMimeType == "image/jpeg" && bounds.outWidth in 1..1024 && bounds.outHeight in 1..1024)
                val dir = java.io.File(cacheDir, "store-shares")
                dir.mkdirs()
                dir.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000L }?.forEach { it.delete() }
                val file = java.io.File.createTempFile("rosario-market-", ".jpg", dir)
                file.writeBytes(bytes)
                androidx.core.content.FileProvider.getUriForFile(this@MainActivity, packageName + ".storeImages", file)
            }.getOrNull()
            runOnUiThread {
                val page = Uri.parse(webView.url ?: return@runOnUiThread)
                if (page.scheme != "https" || page.host !in setOf("www.rosariomarket.com.ar","rosariomarket.com.ar") || page.path?.trimEnd('/') != Uri.parse(link).path) return@runOnUiThread
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = if (image == null) "text/plain" else "image/jpeg"
                    putExtra(Intent.EXTRA_SUBJECT, label)
                    putExtra(Intent.EXTRA_TEXT, "$label · Rosario Market\n$link")
                    if (image != null) {
                        putExtra(Intent.EXTRA_STREAM, image)
                        clipData = android.content.ClipData.newUri(contentResolver, label, image)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                }
                startActivity(Intent.createChooser(send, "Compartir tienda"))
            }
        }

        @JavascriptInterface
        fun share(title: String, text: String, url: String) {
            runOnUiThread {
                val message = buildString {
                    if (text.isNotBlank()) append(text.trim())
                    if (url.isNotBlank()) {
                        if (isNotEmpty()) append("\n")
                        append(url.trim())
                    }
                }

                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, title)
                    putExtra(Intent.EXTRA_TEXT, message)
                }

                startActivity(Intent.createChooser(shareIntent, "Compartir producto"))
            }
        }
    }

    private fun updateNearby() {
        if (::webView.isInitialized) webView.evaluateJavascript("window.dispatchEvent(new Event('rm-nearby'))", null)
    }

    private inner class AndroidPermissionBridge {
        @JavascriptInterface
        fun requestPushOnly() {
            runOnUiThread {
                val uri = Uri.parse(webView.url ?: return@runOnUiThread)
                if (uri.scheme != "https" || uri.host !in setOf("www.rosariomarket.com.ar","rosariomarket.com.ar")) return@runOnUiThread
                if (Build.VERSION.SDK_INT >= 33 &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    productNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else reportPushPermission()
            }
        }

        @JavascriptInterface
        fun nearbyState(): String = when {
            GeofenceManager.session(this@MainActivity) == null -> "off"
            allRequiredPermissionsGranted() -> "on"
            else -> "pending"
        }

        @JavascriptInterface
        fun configureNearby() {
            runOnUiThread {
                val uri = Uri.parse(webView.url ?: return@runOnUiThread)
                if (uri.scheme != "https" || uri.host !in setOf("www.rosariomarket.com.ar","rosariomarket.com.ar") || uri.path?.trimEnd('/') != "/profile") return@runOnUiThread
                android.app.AlertDialog.Builder(this@MainActivity)
                    .setCustomTitle(MarketAlerts.title(this@MainActivity,"Avisos de tiendas que seguís"))
                    .setMessage("Rosario Market recopila y usa tu ubicación precisa incluso cuando la app está cerrada o no está en uso para avisarte cuando entrás en un radio aproximado de 300 metros de una tienda que seguís. Android detecta la entrada en el dispositivo. Consultamos tus suscripciones por Internet antes de avisarte.\n\nEs opcional. Podés seguir usando la app sin estos avisos y desactivarlos desde tu perfil. Para activarlos, permití las notificaciones y la ubicación precisa. Si Android abre Ajustes, elegí Ubicación y Permitir todo el tiempo.")
                    .setNegativeButton("Ahora no", null)
                    .setPositiveButton("Aceptar y continuar") { _, _ ->
                        if (GeofenceManager.enable(this@MainActivity)) {
                            updateNearby()
                            continuePermissionFlow()
                        } else MarketAlerts.notice(rootView,"Esperá a que se sincronice tu sesión y volvé a intentar.")
                    }.show().also { MarketAlerts.style(it) }
            }
        }

        @JavascriptInterface
        fun stopNearby() {
            runOnUiThread {
                GeofenceManager.disable(this@MainActivity)
                updateNearby()
            }
        }
    }

    private inner class AndroidPushBridge {
        @JavascriptInterface
        fun registerAuthToken(authToken: String) {
            if (authToken.isBlank()) return
            val prefs = getSharedPreferences("rm_push", MODE_PRIVATE)
            val previous = prefs.getString("auth","").orEmpty()
            val oldAccount = ChatDelivery.accountId(previous)
            val account = ChatDelivery.accountId(authToken)
            if (account.isBlank()) return
            val changed = previous != authToken
            if (oldAccount.isNotBlank() && oldAccount != account) {
                NativeRevocationWorker.enqueue(this@MainActivity,oldAccount,NativeDeviceAccess.key(this@MainActivity,oldAccount))
                NotificationHelper.clearAll(this@MainActivity)
                GeofenceManager.disable(this@MainActivity)
                prefs.edit().remove("recovery_key").remove("recovery_account").remove("registered_recovery_key").commit()
            }
            prefs.edit().putString("auth",authToken).commit()
            if (changed) {
                FcmRegistration.renewNow(this@MainActivity)
                ChatRecoveryWorker.schedule(this@MainActivity)
                ChatRecoveryWorker.enqueue(this@MainActivity)
            }
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token ->
                    if (getSharedPreferences("rm_push", MODE_PRIVATE).getString("auth", null) == authToken)
                        FcmRegistration.send(this@MainActivity, authToken, token)
                }
                .addOnFailureListener {
                    // The page retries registration periodically.
                }
        }

        @JavascriptInterface
        fun clearNotifications() {
            // Legacy bridge: schedule reconciliation, without dismissing general alerts.
            ChatRecoveryWorker.enqueue(this@MainActivity)
        }

        @JavascriptInterface
        fun clearChatMessages(rawIds: String) {
            val ids=runCatching { org.json.JSONArray(rawIds) }.getOrNull() ?: return
            if(ids.length()>100)return
            NotificationHelper.clearMessages(this@MainActivity,(0 until ids.length()).map { ids.optString(it) }.toSet())
            ChatRecoveryWorker.enqueue(this@MainActivity)
        }

        @JavascriptInterface
        fun logout() {
            NotificationHelper.clearAll(this@MainActivity)
            GeofenceManager.disable(this@MainActivity)
            val prefs = getSharedPreferences("rm_push", MODE_PRIVATE)
            val auth = prefs.getString("auth","").orEmpty()
            val token = prefs.getString("fcm_token","").orEmpty()
            val account=ChatDelivery.accountId(auth)
            val key=NativeDeviceAccess.key(this@MainActivity,account)
            NativeRevocationWorker.enqueue(this@MainActivity,account,key)
            prefs.edit().remove("auth").remove("registered_auth").remove("recovery_key").remove("recovery_account").remove("registered_recovery_key").commit()
            ChatRecoveryWorker.cancel(this@MainActivity)
            if (key.isBlank() && auth.isNotBlank() && token.isNotBlank()) Thread {
                runCatching {
                    val json=org.json.JSONObject().put("token",token).toString()
                    val body=json.toRequestBody("application/json".toMediaType())
                    val request=okhttp3.Request.Builder().url("https://new-backend-lovat.vercel.app/api/push/fcm/unregister")
                        .header("Authorization","Bearer $auth").delete(body).build()
                    if(prefs.getString("auth","").isNullOrBlank()) okhttp3.OkHttpClient().newCall(request).execute().close()
                }
            }.start()
        }
    }

    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        NotificationHelper.createChannel(this)
        PushHealth.configure(this)
        PlayUpdateWorker.schedule(this)
        if (intent.getBooleanExtra("rm_check_update", false)) getSharedPreferences("rm_updates", MODE_PRIVATE).edit().remove("shown").apply()
        FcmRegistration.schedule(this)
        FcmRegistration.renewNow(this)
        ChatRecoveryWorker.enqueue(this)
        ChatDelivery.acknowledgeOpened(this,intent)
        NotificationHelper.opened(this, intent)

        webView = WebView(this)
        rootView = FrameLayout(this)
        rootView.addView(webView, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ))
        setContentView(rootView)
        showBrandedIntro()
        if (intent.getBooleanExtra(PushHealth.EXTRA,false)) rootView.postDelayed({ if(!isFinishing && !isDestroyed) PushHealth.show(this) },1200L)

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.setGeolocationEnabled(true)
        webView.settings.allowFileAccess = true
        webView.settings.allowContentAccess = true

        val appVersion =
            packageManager.getPackageInfo(packageName, 0).versionName ?: "0.0.0"
        webView.settings.userAgentString =
            webView.settings.userAgentString + " RosarioMarketAndroid/$appVersion"

        webView.addJavascriptInterface(AndroidShareBridge(), "RosarioMarketAndroid")
        webView.addJavascriptInterface(AndroidAppearanceBridge(), "RosarioMarketAppearance")
        webView.addJavascriptInterface(AndroidPermissionBridge(), "RosarioMarketPermissions")
        webView.addJavascriptInterface(AndroidPushBridge(), "RosarioMarketPush")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean = request?.url?.let(::openExternalUrlIfNeeded) ?: false

            @Suppress("DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean =
                url?.let { openExternalUrlIfNeeded(Uri.parse(it)) } ?: false

            override fun onReceivedHttpError(
                view: WebView, request: WebResourceRequest, response: android.webkit.WebResourceResponse
            ) {
                if (request.isForMainFrame && response.statusCode in listOf(429, 503) &&
                    request.url.host in setOf("rosariomarket.com.ar", "www.rosariomarket.com.ar")) {
                    val seconds = response.responseHeaders?.entries
                        ?.firstOrNull { it.key.equals("Retry-After", ignoreCase = true) }
                        ?.value?.toLongOrNull()?.coerceIn(1L, 120L) ?: 10L
                    retryAfterTime = android.os.SystemClock.elapsedRealtime() + seconds * 1000L
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val loaded = Uri.parse(url.orEmpty())
                val videoPage = loaded.scheme == "https" && loaded.host in setOf("www.rosariomarket.com.ar", "rosariomarket.com.ar") && loaded.path?.trimEnd('/') == "/videos"
                view?.settings?.mediaPlaybackRequiresUserGesture = !videoPage
                pageLoaded = true

                view?.evaluateJavascript(
                    """
                    (function(){
                      if (!window.RosarioMarketAndroid) return;
                      navigator.share = function(data) {
                        data = data || {};
                        window.RosarioMarketAndroid.share(
                          String(data.title || ''),
                          String(data.text || ''),
                          String(data.url || '')
                        );
                        return Promise.resolve();
                      };
                    })();
                    """.trimIndent(),
                    null
                )
                view?.evaluateJavascript(
                    """
                    (function(){
                      if(window.__rmPushSyncStarted) return;
                      window.__rmPushSyncStarted=true;
                      function syncPush(){
                        var t=localStorage.getItem('marketplace_token')||'';
                        if(t && window.RosarioMarketPush){
                          window.RosarioMarketPush.registerAuthToken(t);
                        }
                      }
                      syncPush();
                      setInterval(syncPush,30000);
                      window.addEventListener('focus', syncPush);
                      document.addEventListener('visibilitychange', function(){
                        if(document.visibilityState==='visible') syncPush();
                      });
                    })();
                    """.trimIndent(),
                    null
                )

            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                if (callback == null || origin == null) return
                if (origin.trimEnd('/') !in setOf("https://www.rosariomarket.com.ar","https://rosariomarket.com.ar") || geoRequest != null) {
                    callback.invoke(origin, false, false)
                    return
                }
                val app = this@MainActivity
                val prefs = app.getSharedPreferences("rm_permission_choices", MODE_PRIVATE)
                if (ContextCompat.checkSelfPermission(app, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false)
                    return
                }
                if (prefs.getBoolean("locationAsked", false)) {
                    callback.invoke(origin, false, false)
                    return
                }
                prefs.edit().putBoolean("locationAsked", true).apply()
                geoRequest = origin to callback
                webLocation.launch(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION))
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback

                val pickingVideo = fileChooserParams?.acceptTypes?.any { it.startsWith("video/") } == true
                val chooserIntent = if (pickingVideo) {
                    Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "video/*"
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                } else try {
                    fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                    }
                } catch (_: Exception) {
                    Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                    }
                }

                return try {
                    fileChooserLauncher.launch(chooserIntent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        webView.loadUrl(appLink(intent) ?: NotificationHelper.normalizeTargetUrl(intent.getStringExtra("url")))

        GeofenceManager.scheduleRefresh(this)
        // Re-register native geofences on app start as a fallback; ENTER alerts
        // themselves are delivered by Android even when the WebView is closed.
        GeofenceManager.refresh(this)
    }

    private var lastDestination: String? = null
    private var lastNavigationAt = 0L
    private var retryAfterTime = 0L

    private fun appLink(source: Intent): String? {
        if (source.action != Intent.ACTION_VIEW) return null
        val uri = source.data ?: return null
        if (uri.scheme !in setOf("http","https") || uri.userInfo != null || uri.port != -1) return null
        val host = uri.host?.lowercase() ?: return null
        val path = uri.encodedPath.orEmpty()
        if (path.contains('\\') || path.startsWith("//") || path.startsWith("/api/") || path.startsWith("/_next/")) return null
        if (host == "new-backend-lovat.vercel.app") {
            if (!Regex("/p/[A-Fa-f0-9]{24}/?").matches(path)) return null
            return uri.buildUpon().scheme("https").authority(host).build().toString()
        }
        if (host !in setOf("www.rosariomarket.com.ar","rosariomarket.com.ar")) return null
        return uri.buildUpon().scheme("https").authority("www.rosariomarket.com.ar").build().toString()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra(PushHealth.EXTRA,false)) {
            PushHealth.show(this)
            return
        }
        val target = appLink(intent) ?: intent.getStringExtra("url")?.let { NotificationHelper.normalizeTargetUrl(it) }
        if (intent.getBooleanExtra("rm_check_update",false)) {
            lastCheck = -1L
            getSharedPreferences("rm_updates", MODE_PRIVATE).edit().remove("shown").apply()
            if (::webView.isInitialized) { webView.removeCallbacks(updateCheck); webView.post(updateCheck) }
        }
        val now = android.os.SystemClock.elapsedRealtime()
        if (!target.isNullOrBlank()) {
            if (now < retryAfterTime) {
                MarketAlerts.notice(rootView,"Esperá unos segundos antes de volver a intentar.")
                return
            }
            if (target == lastDestination && now - lastNavigationAt < 2000L) return
            lastDestination = target
            lastNavigationAt = now
        }
        ChatDelivery.acknowledgeOpened(this,intent)
        NotificationHelper.opened(this, intent)
        if (::webView.isInitialized && !target.isNullOrBlank()) {
            webView.loadUrl(target)
        }
    }

    private fun showBrandedIntro() {
        val overlay = FrameLayout(this).apply {
            setBackgroundColor(Color.WHITE)
            elevation = 100f
        }
        val size = (190 * resources.displayMetrics.density).toInt()
        val logo = ImageView(this).apply {
            setImageResource(R.drawable.app_icon)
            scaleType = ImageView.ScaleType.FIT_CENTER
            alpha = 0f
            scaleX = 0.72f
            scaleY = 0.72f
        }
        overlay.addView(logo, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
        rootView.addView(overlay, FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ))
        logo.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(550).start()
        overlay.postDelayed({
            overlay.animate().alpha(0f).setDuration(350).withEndAction {
                rootView.removeView(overlay)
            }.start()
        }, 1450)
    }

    /**
     * WebView cannot open Android app schemes such as whatsapp:// and otherwise
     * replaces Rosario Market with ERR_UNKNOWN_URL_SCHEME. Keep our website in
     * the WebView and hand WhatsApp (plus any other external scheme) to Android.
     */
    private fun openExternalUrlIfNeeded(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return false
        val host = uri.host?.lowercase().orEmpty()
        val isWhatsAppWebLink = scheme in setOf("http", "https") &&
            (host == "wa.me" || host == "api.whatsapp.com" || host.endsWith(".whatsapp.com"))
        val isExternalScheme = scheme !in setOf("http", "https", "about", "data", "javascript")

        if (!isWhatsAppWebLink && !isExternalScheme && host != "play.google.com") return false

        val externalIntent = Intent(Intent.ACTION_VIEW, uri).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
        }

        return try {
            startActivity(externalIntent)
            true
        } catch (_: Exception) {
            if (scheme == "whatsapp") {
                val phone = uri.getQueryParameter("phone").orEmpty()
                val text = uri.getQueryParameter("text").orEmpty()
                val fallback = Uri.parse(
                    "https://wa.me/$phone?text=${Uri.encode(text)}"
                )
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, fallback))
                } catch (_: Exception) {
                    // No compatible app/browser: consume the link so WebView
                    // never navigates to its built-in error page.
                }
            }
            true
        }
    }

    private fun continuePermissionFlow() {
        if (
            Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            return
        }
        if (
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            getSharedPreferences("rm_permission_choices", MODE_PRIVATE).edit().putBoolean("locationAsked", true).apply()
            foregroundPermission.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
            return
        }

        requestBackgroundLocation()
    }

    private fun requestBackgroundLocation() {
        if (Build.VERSION.SDK_INT < 29) { GeofenceManager.scheduleRefresh(this); GeofenceManager.refresh(this); updateNearby(); return }
        if (
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_BACKGROUND_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
        ) {
            GeofenceManager.scheduleRefresh(this)
            GeofenceManager.refresh(this)
            updateNearby()
            return
        }

        if (Build.VERSION.SDK_INT >= 30) {
            openAppLocationSettings()
        } else {
            backgroundPermission.launch(Manifest.permission.ACCESS_BACKGROUND_LOCATION)
        }
    }

    private fun allRequiredPermissionsGranted(): Boolean {
        val foregroundGranted = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val backgroundGranted = Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_BACKGROUND_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val notificationsGranted = Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
        return foregroundGranted && backgroundGranted && notificationsGranted
    }

    private fun openAppLocationSettings() {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:$packageName")
        )
        startActivity(intent)
    }



    private val updateCheck = object : Runnable {
        override fun run() {
            if (isFinishing || isDestroyed) return
            if (hasWindowFocus()) {
                checkPlayUpdate()
                webView.postDelayed(this, 900000L)
            } else {
                webView.postDelayed(this, 1500L)
            }
        }
    }

    override fun onPause() {
        if (::webView.isInitialized) webView.removeCallbacks(updateCheck)
        if (::webView.isInitialized) {
            webView.onPause()
        }
        super.onPause()
    }

    override fun onDestroy() {
        pageLoaded = false
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        if (::webView.isInitialized) {
            rootView.removeView(webView)
            webView.stopLoading()
            webView.webChromeClient = null
            webView.webViewClient = WebViewClient()
            webView.destroy()
        }
        super.onDestroy()
    }

    private val playUpdates by lazy { AppUpdateManagerFactory.create(this) }
    private val updateLauncher = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { result ->
        if (result.resultCode != RESULT_OK && result.resultCode != RESULT_CANCELED) openPlayListing()
    }
    private var checkingUpdate = false
    private var lastCheck = -1L
    private var updateNotice: android.app.AlertDialog? = null

    private fun openPlayListing() {
        val link = Uri.parse("https://play.google.com/store/apps/details?id=" + packageName)
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, link).setPackage("com.android.vending")) }
            .recoverCatching { startActivity(Intent(Intent.ACTION_VIEW, link)) }
            .onFailure { MarketAlerts.notice(rootView,"Buscá Rosario Market en Google Play") }
    }

    private fun checkPlayUpdate() {
        val now = android.os.SystemClock.elapsedRealtime()
        if (!hasWindowFocus() || checkingUpdate || updateNotice?.isShowing == true || (lastCheck >= 0 && now-lastCheck < 30000L)) return
        checkingUpdate = true
        lastCheck = now
        runCatching {
            playUpdates.appUpdateInfo.addOnCompleteListener { task ->
                checkingUpdate = false
                if (!task.isSuccessful || isFinishing || isDestroyed || !lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED)) return@addOnCompleteListener
                val info = task.result
                fun launchUpdate() {
                    val started = runCatching {
                        info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE) && playUpdates.startUpdateFlowForResult(
                            info, updateLauncher, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build()
                        )
                    }.getOrDefault(false)
                    if (!started) openPlayListing()
                }
                if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                    launchUpdate()
                    return@addOnCompleteListener
                }
                if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) return@addOnCompleteListener
                if (!hasWindowFocus()) { lastCheck = -1L; return@addOnCompleteListener }
                webView.evaluateJavascript("window.dispatchEvent(new Event('rm-play-update'))",null)
                val prefs = getSharedPreferences("rm_updates", MODE_PRIVATE)
                val time = System.currentTimeMillis()
                if (prefs.getInt("version", -1) == info.availableVersionCode() &&
                    time - prefs.getLong("shown", 0) in 0L..86399999L) return@addOnCompleteListener
                updateNotice = android.app.AlertDialog.Builder(this)
                    .setCustomTitle(MarketAlerts.title(this@MainActivity,"Nueva versión de Rosario Market"))
                    .setMessage("Hay una actualización disponible en Google Play. ¿Querés actualizar ahora?")
                    .setNegativeButton("Más tarde", null)
                    .setPositiveButton("Actualizar") { _, _ -> launchUpdate() }
                    .setOnDismissListener { updateNotice = null }
                    .show().also { MarketAlerts.style(it) }
                prefs.edit().putInt("version", info.availableVersionCode()).putLong("shown", time).apply()
            }
        }.onFailure { checkingUpdate = false }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && ::webView.isInitialized) {
            webView.removeCallbacks(updateCheck)
            webView.postDelayed(updateCheck, 500L)
        }
    }

    override fun onResume() {
        super.onResume()
        FcmRegistration.renewNow(this)
        ChatRecoveryWorker.enqueue(this)
        lastCheck = -1L
        if (Build.VERSION.SDK_INT >= 28 && getSystemService(android.app.ActivityManager::class.java).isBackgroundRestricted &&
            !getSharedPreferences("rm_push",MODE_PRIVATE).getBoolean("restrictedShown",false)) {
            getSharedPreferences("rm_push",MODE_PRIVATE).edit().putBoolean("restrictedShown",true).apply()
            android.app.AlertDialog.Builder(this)
                .setCustomTitle(MarketAlerts.title(this@MainActivity,"Android limita los avisos"))
                .setMessage("Para recibir mensajes al cerrar Rosario Market, revisá Batería y permití el uso en segundo plano. Si tu teléfono ofrece Inicio automático, habilitalo para esta app.")
                .setNegativeButton("Después",null)
                .setPositiveButton("Diagnóstico") { _, _ -> PushHealth.show(this) }.show().also { MarketAlerts.style(it) }
        }
        if (::webView.isInitialized) {
            webView.onResume()
            webView.removeCallbacks(updateCheck)
            webView.postDelayed(updateCheck,1800L)
        }
        if (allRequiredPermissionsGranted()) {
            GeofenceManager.scheduleRefresh(this)
            GeofenceManager.refresh(this)
        }
        updateNearby()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}


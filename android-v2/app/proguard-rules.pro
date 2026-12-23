# WebView resolves these method names from JavaScript.
-keepattributes RuntimeVisibleAnnotations
-keepclassmembers class com.rosariomarket.app.** {
    @android.webkit.JavascriptInterface <methods>;
}

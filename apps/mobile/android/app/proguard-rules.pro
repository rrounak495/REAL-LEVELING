# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Keep all app native modules, packages, receivers, and resources
-keep class com.realleveling.app.** { *; }
-keepclassmembers class * extends com.facebook.react.bridge.ReactContextBaseJavaModule {
    @com.facebook.react.bridge.ReactMethod <methods>;
}
-keep class * implements com.facebook.react.ReactPackage { *; }
-keep class * extends android.content.BroadcastReceiver { *; }

# Hermes, JNI, Nitro, MMKV, Sentry
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }
-keep class com.margelo.nitro.** { *; }
-keep class com.tencent.mmkv.** { *; }
-keep class io.sentry.** { *; }

# Google Mobile Ads (AdMob), UMP Consent, Play Core In-App Updates
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }
-keep class com.google.android.play.core.** { *; }
-keep class io.invertase.googlemobileads.** { *; }

# Preserve reflection metadata & readable stack traces
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-dontwarn com.google.android.play.core.**

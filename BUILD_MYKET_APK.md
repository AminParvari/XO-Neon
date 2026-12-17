# راهنمای ساخت فایل APK امضاشده و انتشار در مایکت

پوسته اندروید (`android/`) و تنظیمات ساخت خودکار ابری (`.github/workflows/build-apk.yml`) در پروژه آماده شده است. بدون نیاز به نصب Android Studio می‌توانید با این ۴ مرحله فایل `.apk` آماده آپلود در مایکت را بگیرید:

---

## مرحله ۱: ساخت کلید امضای APK (فقط یک بار)

در PowerShell (داخل یک پوشه امن مثل Desktop یا Documents) این دستور را اجرا کنید:

```powershell
keytool -genkey -v -keystore xo-neon-release.keystore -alias xoneon -keyalg RSA -keysize 2048 -validity 10000
```

* یک رمز عبور قوی انتخاب کنید و **حتماً فایل `xo-neon-release.keystore` و رمزها را در جای امن نگه دارید**؛ مایکت برای آپلود نسخه‌های بعدی بازی، همین امضا را می‌خواهد.
* سپس متن Base64 این فایل را برای مرحله بعد کپی کنید:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("xo-neon-release.keystore")) | Set-Clipboard
```

*(متن داخل کلیپ‌بورد کپی می‌شود.)*

---

## مرحله ۲: قرار دادن پروژه در GitHub و ثبت کلیدها

1. در GitHub یک مخزن (Repository) جدید بسازید (می‌تواند **Private** باشد تا کدها و بازی شما خصوصی بمانند).
2. کل فایل‌های پوشه `D:\Python Codes\Tic Tac Toe` را داخل آن پوش کنید یا آپلود کنید.
3. در صفحه مخزن GitHub به مسیر زیر بروید:
   **Settings ← Secrets and variables ← Actions ← New repository secret**
4. این ۴ Secret را اضافه کنید:
   * `KEYSTORE_BASE64`: متنی که در مرحله ۱ کپی کردید
   * `KEYSTORE_PASSWORD`: رمز keystore
   * `KEY_ALIAS`: `xoneon`
   * `KEY_PASSWORD`: رمز کلید (اگر همان رمز قبلی را زدید، همان را وارد کنید)

*(نکته: اگر فعلاً فقط می‌خواهید یک APK آزمایشی روی گوشی خودتان نصب کنید و هنوز Secretها را نساخته‌اید، خودکار نسخه `debug` ساخته می‌شود؛ ولی برای مایکت حتماً نسخه `release` امضاشده لازم است.)*

---

## مرحله ۳: دانلود فایل APK از GitHub Actions

1. در GitHub وارد تب **Actions** شوید.
2. روی **Build Android APK** کلیک کنید (خودکار بعد از هر push اجرا می‌شود، یا با **Run workflow** دستی اجرایش کنید).
3. پس از پایان (حدود ۳ تا ۵ دقیقه)، پایین صفحه در بخش **Artifacts** فایل **`xo-neon-release-apk`** را دانلود کنید و از حالت ZIP خارج کنید؛ فایل `app-release.apk` آماده است!

---

## مرحله ۴: اطلاعات ثبت در پنل توسعه‌دهندگان مایکت

* **نام برنامه:** ایکس‌او نئون (XO Neon)
* **نام بسته (Package Name):** `ir.amin.xoneon`
* **نسخه:** `1.0.0` (کد نسخه `1`)
* **آیکون ۵۱۲×۵۱۲ آماده:** فایل `android/myket-icon-512.png` از قبل آماده شده است.
* **قابلیت‌های ویژه داخل APK:** تمام‌صفحه، قفل عمودی، پخش خودکار موسیقی آرام از صفحه لودینگ، قطع خودکار صدا در پس‌زمینه، و پشتیبانی کامل از دکمه Back گوشی.

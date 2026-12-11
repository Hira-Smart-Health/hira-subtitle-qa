# Hira Subtitle QA · v0.1.0

[اجرای آنلاین / Try the demo](https://hira-smart-health.github.io/hira-subtitle-qa/) · [نسخهٔ انتشار / Release](https://github.com/Hira-Smart-Health/hira-subtitle-qa/releases/tag/v0.1.0)

## فارسی

هیرا به تولیدکنندهٔ محتوای فارسی کمک می‌کند زمان‌بندی و خوانایی زیرنویس را پیش از انتشار ویدیو بررسی کند. یک فایل `SRT` را انتخاب کنید یا روی «باز کردن نمونهٔ ساختگی» بزنید. هر کپشن با شماره، زمان‌بندی اصلی، متن اصلی و پیش‌نمایش راست‌به‌چپ نمایش داده می‌شود. در نمونه، کپشن‌های ۲ و ۳ هم‌پوشانی دارند و کپشن ۲ حاوی عدد، پرانتز و URL است.

### شروع سریع، بدون نصب

1. [دموی آنلاین](https://hira-smart-health.github.io/hira-subtitle-qa/) را باز کنید. برای دیدن یک گزارش آماده، «باز کردن نمونهٔ ساختگی» را بزنید. برای بررسی زیرنویس خودتان، «انتخاب فایل» را بزنید یا یک فایل SRT با کدگذاری UTF-8 روی کادر رها کنید.
2. از **خطاها** شروع کنید. در نمونه، کپشن‌های ۲ و ۳ هم‌پوشانی دارند. شماره و زمانِ هر کپشن را با فایل خودتان در ویرایشگر مقایسه کنید.
3. **هشدارها** و پیش‌نمایش راست‌به‌چپ را برای خوانایی مرور کنید. ترکیب فارسی و انگلیسی یا نیم‌فاصله به‌تنهایی خطا نیست.
4. اصلاح را در ویرایشگر زیرنویس خودتان انجام دهید و فایل را دوباره بررسی کنید. «پاک کردن گزارش» فقط نتیجه را از تب پاک می‌کند، نه فایل اصلی را.

فایل در همان تب بررسی می‌شود. نیازی به ثبت‌نام یا ارسال فایل به سرور نیست.

### اجرا و آزمون روی دستگاه خودتان

از Node.js نسخهٔ ۲۲٫۱۸ یا جدیدتر استفاده کنید.

```sh
npm ci
npm run dev
```

نشانی محلی را از خروجی ترمینال باز کنید. برای ساخت و اجرای نسخهٔ آمادهٔ انتشار و آزمون‌ها از دستورهای زیر استفاده کنید.

```sh
npm run build
npm run preview
npx playwright install chromium
npm test
```

`npm run test:unit` آزمون‌های پارسر را جداگانه اجرا می‌کند. برای استفاده از Chromium نصب‌شده، متغیر `PLAYWRIGHT_CHROMIUM_EXECUTABLE` را روی مسیر فایل اجرایی آن تنظیم کنید.

### موارد بازبینی و محدودیت‌ها

- **خطا** برای زمان‌بندی نامعتبر، پایان برابر با یا پیش از آغاز، و هم‌پوشانی دو کپشن. اگر پایان یک کپشن دقیقاً با آغاز کپشن بعدی برابر باشد، هم‌پوشانی ثبت نمی‌شود. گزارش برای هر کپشن درگیر، یک کپشن هم‌پوشان را نشان می‌دهد.
- **هشدار** برای خطی با بیش از ۴۲ نویسهٔ قابل‌شمارش یا وجود کنترل‌های نامرئی جهت متن. شمارش بر پایهٔ خوشه‌های نویسه‌ای یونیکد است و کنترل‌های جهت در آن شمرده نمی‌شوند.
- **نکتهٔ بازبینی** برای کنار هم آمدن خط فارسی یا عربی و لاتین، وجود «ي» یا «ك» عربی، و وجود نیم‌فاصله. این موارد می‌توانند عمدی باشند.
- ورودی یک فایل `.srt` با کدگذاری UTF-8، با یا بدون BOM است. سطرهای LF و CRLF و کپشن چندسطری پشتیبانی می‌شوند. یک سطر خالی یا شامل فقط فاصله و تب دو کپشن را جدا می‌کند. زمان‌ها باید در قالب `HH:MM:SS,mmm --> HH:MM:SS,mmm` باشند.
- متن و زمان‌بندیِ خوانده‌شده از هر کپشن به‌شکل اصلی نمایش داده می‌شود. HTML یا تگ‌های قالب‌بندی به‌شکل متن نمایش داده می‌شوند. پیش‌نمایش، URLهای رایج HTTP و HTTPS را چپ‌به‌راست و بدون پیوند نمایش می‌دهد. ترتیب بصری و شکست سطرها می‌تواند با پخش‌کنندهٔ مقصد متفاوت باشد.
- فایل و گزارش فقط در حافظهٔ تب قرار می‌گیرند. پاک کردن گزارش یا بارگذاری دوبارهٔ صفحه آن را حذف می‌کند. برنامه فایل ورودی را تغییر نمی‌دهد و حساب کاربری، سرور پردازش، تحلیل‌گر و درخواست به سرویس خارجی ندارد. فونت همراه برنامه است.
- دامنهٔ نسخهٔ ۰٫۱ به بازبینی زیرنویس محدود است. اصلاح خودکار، WebVTT، پخش ویدیو، رونویسی، ترجمه، و چسباندن زیرنویس روی ویدیو در این نسخه ارائه نمی‌شوند.

### تنظیمات Pages

فرمان ساخت `npm run build` و پوشهٔ خروجی `dist/` است. مسیرهای نسبی Vite برای میزبانی در زیرمسیر یک پروژه هم کار می‌کنند. فایل `.nojekyll` در خروجی قرار می‌گیرد تا GitHub Pages آن را مستقیم سرو کند. گردش GitHub Actions خروجی را از شاخهٔ main منتشر می‌کند.

## English

Hira checks Persian subtitles for timing and readability before video release. Open one `SRT` file or load the built-in synthetic demo. The report shows each cue number, literal time range, original text, and an RTL preview. In the demo, cues 2 and 3 overlap, and cue 2 contains digits, parentheses, and a URL.

### Quick start, no installation

1. Open the [live demo](https://hira-smart-health.github.io/hira-subtitle-qa/) and load the built-in sample, or choose or drop one UTF-8 SRT file.
2. Review errors first. In the sample, cues 2 and 3 overlap. Match the cue numbers and time ranges against your editor.
3. Review warnings and the RTL preview for readability. Mixed scripts and Persian half-spaces are review notes, not automatic errors.
4. Make any edits in your own subtitle editor and reopen the file to check again. Clearing the report does not change the source file.

### Run and test locally

Use Node.js 22.18 or newer.

```sh
npm ci
npm run dev
```

Open the local address printed in the terminal. Build and preview the release bundle and run the checks with these commands.

```sh
npm run build
npm run preview
npx playwright install chromium
npm test
```

Use `npm run test:unit` to run the parser checks on their own. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to the executable path to use an existing Chromium installation.

### Checks and limitations

- **Error** covers malformed timestamps, ends at or before the start, and overlaps. Touching endpoints are allowed. The report lists one overlapping cue as an example for each affected cue.
- **Warning** covers lines over 42 grapheme clusters and invisible bidirectional control characters. Directional controls are excluded from the line length.
- **Review note** covers mixed Arabic-script and Latin text, Arabic yeh or kaf (`ي`, `ك`), and ZWNJ. These can be intentional.
- Accepts one UTF-8 `.srt` with optional BOM, LF or CRLF line endings, and multiline cues. Blank or space-and-tab-only lines separate cues. Timing lines use `HH:MM:SS,mmm --> HH:MM:SS,mmm`.
- The app displays the original cue text and time range. Markup is shown literally. The RTL preview isolates common HTTP(S) URLs as left-to-right text and leaves them unlinked. Visual order and wrapping can vary by player.
- The app keeps the file and report in tab memory. Clearing the report or reloading the page discards it. The source file is untouched. There are no accounts, processing servers, analytics, or external runtime assets. The font is bundled, and the release bundle blocks network connections with Content Security Policy.
- Version 0.1 is a review tool. Autofix, WebVTT, playback, transcription, translation, and video burn-in are outside its scope.

### Pages build settings

Use `npm run build` as the build command and `dist/` as the output directory. Vite's relative asset paths support project subpaths, and `dist/.nojekyll` supports serving the bundle directly on GitHub Pages. The GitHub Actions workflow deploys dist/ from main.

The bundled Vazirmatn font is licensed under the SIL Open Font License. See [the bundled license](public/licenses/vazirmatn.txt).

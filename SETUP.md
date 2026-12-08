# تشغيل نسخة العائلات

بدون إعداد، التطبيق يشتغل في **الوضع التجريبي**:
- البيانات تنحفظ في المتصفح بس.
- الأسئلة أمثلة ثابتة.

عشان يشتغل فعلياً نحتاج خدمتين.

## ١. Supabase (الحسابات وقاعدة البيانات والصور) — مجاني للبداية
1. افتح حساب في https://supabase.com ← **New project**.
   - اسم المشروع: `family-review`.
   - المنطقة: أقرب منطقة، مثلاً Frankfurt أو Mumbai.
2. افتح **SQL Editor** ← **New query**، والصق محتوى `supabase/schema.sql` كامل ← **Run**.
3. افتح **Authentication ← URL Configuration**، وحط رابط الموقع في **Site URL**، مثلاً `https://a1993azez-max.github.io/family-review/`.
4. افتح **Project Settings ← API**، وانسخ **Project URL** و **anon public key** إلى `config.js`. هذا المفتاح آمن للنشر.

## ٢. Claude API (قراءة الصور وكتابة الأسئلة) — حسب الاستخدام
1. افتح حساب في https://platform.claude.com، وأضف رصيد، مثلاً ١٠ دولار.
2. سوّ **API key**. لا ترسله لأحد ولا تحطه في الموقع.
3. في Supabase افتح **Edge Functions ← Secrets**، وأضف سر جديد:
   - الاسم: `ANTHROPIC_API_KEY`
   - القيمة: المفتاح اللي سويته.
4. افتح **Edge Functions ← Deploy a new function ← Via Editor**:
   - سمّ الدالة `generate`.
   - الصق محتوى `supabase/functions/generate/index.ts`.
   - اضغط **Deploy**.

## ٣. النشر
- نرفع المجلد كله على GitHub Pages، مثل موقع عمر وريم.
- الملف `index.html` ينبني من مجلد `src/` بأمر: `python3 build.py`

## حدود التكلفة
- كل عائلة لها حد **٢٠ درس في اليوم**. تقدر تغيّره من `DAILY_LIMIT` في `supabase/functions/generate/index.ts`.

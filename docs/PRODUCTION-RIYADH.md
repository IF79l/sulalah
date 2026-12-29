# التشغيل داخل المملكة (سيرفر الرياض)

قرار فيصل (22 ديسمبر 2026): كل ما يخص التشغيل الحقيقي يكون داخل السعودية. Vercel و Supabase الحاليان يبقون للتطوير والتجربة فقط.

## من وين يشتغل كل شيء

| الجزء                                    | التطوير والتجربة               | التشغيل الحقيقي                                                                      |
| ---------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------ |
| الموقع (Next.js)                         | Vercel: معاينة لكل فرع و PR    | سيرفر الرياض، حاوية `web`                                                            |
| قاعدة البيانات والحسابات والدخول         | Supabase (تجربة، خارج المملكة) | سيرفر الرياض: Postgres و Auth و PostgREST و Storage من Supabase نفسه، مستضافة ذاتيًا |
| ملفات الأشجار المشفرة                    | Supabase Storage               | قرص السيرفر (`data/storage`)                                                         |
| مفاتيح الأشجار                           | قاعدة التجربة                  | قاعدة السيرفر، ومفتاح التغليف في إعدادات السيرفر (بعد دمج PR #10)                    |
| المهام اليومية (التجديد، تنبيهات واتساب) | Vercel Cron                    | حاوية `jobs` على السيرفر                                                             |
| النسخ الاحتياطي                          | لا يوجد                        | كل ليلة، مشفّر، على السيرفر وفي Object Storage بالرياض                               |
| الكود                                    | GitHub                         | GitHub (كود فقط، بلا أي بيانات ناس)                                                  |

ما يطلع من المملكة في التشغيل: الكود على GitHub (بلا بيانات)، ورسالة رمز الدخول والتنبيهات نفسها عبر واتساب (Meta) لأنها خدمة التوصيل. ميسّر ويونيفونك سعوديتان.

الحزمة كلها في `deploy/riyadh/` وما تعتمد على Oracle تحديدًا: تشتغل على أي سيرفر Linux فيه Docker داخل المملكة (Oracle الرياض أو جدة، STC Cloud، Google الدمام). Oracle الرياض هو الخيار الأول لأنه مجاني في حدوده.

## اللي يسويه فيصل (مرة وحدة)

### 1. حساب Oracle Cloud بالرياض

1. سجّل في [oracle.com/cloud/free](https://www.oracle.com/cloud/free/).
2. **Home Region** = **Saudi Arabia Central (Riyadh)** `me-riyadh-1`. هذا الاختيار ما يتغير بعدين، والمجاني يشتغل في منطقة البيت فقط. إذا الرياض ما ظهرت في القائمة، وقّف وكلمني قبل ما تكمل.
3. بعد التفعيل: **Billing > Upgrade to Pay As You Go**. يبقى مجانيًا ما دمنا داخل حدود المجاني، لكنه يمنع Oracle من سحب السيرفر لو كان هاديًا أسبوعًا، ويحل مشكلة "Out of capacity" غالبًا.

### 2. السيرفر

1. **Compute > Instances > Create instance**.
2. Image: **Ubuntu 24.04**. Shape: **Ampere A1 Flex**، 2 OCPU و 12 GB (حد المجاني).
3. Boot volume: 100 GB، وأضف Block Volume بـ 100 GB للبيانات (المجموع 200 GB المجانية).
4. ارفع مفتاح SSH العام من جهازك (أو خل Oracle يولّده ونزّل المفتاح الخاص واحفظه).
5. **Networking > Reserved public IP**: احجز عنوانًا ثابتًا واربطه بالسيرفر، عشان ما يتغير الدومين لو أعيد تشغيله.
6. في **Virtual Cloud Network > Security List** افتح منافذ 80 و 443 (TCP) و 443 (UDP) من أي مكان. منفذ 22 خلّه، ويفضّل تقصره على عنوانك لاحقًا.

### 3. الدومين

عند مزود الدومين، سجلات A كلها على عنوان السيرفر الثابت:

| الاسم                             | يشير إلى      |
| --------------------------------- | ------------- |
| `sulalah.sa` (أو الدومين المختار) | عنوان السيرفر |
| `www`                             | عنوان السيرفر |
| `api`                             | عنوان السيرفر |

الشهادات (HTTPS) يطلعها Caddy لحاله من Let's Encrypt أول ما يشتغل.

### 4. تجهيز السيرفر (أنا أقدر أمشيك فيها خطوة خطوة)

بعد الدخول بـ SSH:

```bash
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

# صور Ubuntu في Oracle تقفل كل المنافذ في الجدار الناري الداخلي غير 22
sudo iptables -I INPUT 6 -p tcp -m multiport --dports 80,443 -j ACCEPT
sudo iptables -I INPUT 6 -p udp --dport 443 -j ACCEPT
sudo netfilter-persistent save

# الكود: مفتاح نشر للقراءة فقط (GitHub > Settings > Deploy keys)
ssh-keygen -t ed25519 -f ~/.ssh/github -N ''   # انسخ ~/.ssh/github.pub إلى Deploy keys
printf 'Host github.com\n  IdentityFile ~/.ssh/github\n' >> ~/.ssh/config
git clone git@github.com:IF79l/sulalah.git ~/sulalah

# الإعداد والتشغيل
cd ~/sulalah/deploy/riyadh
./scripts/setup.sh        # يسأل عن الدومين والإيميل ويولّد كل الأسرار في .env
nano .env.app             # مفاتيح ميسّر وواتساب ويونيفونك
./scripts/deploy.sh       # يبني ويشغّل ويطبّق تغييرات قاعدة البيانات
```

اربط Block Volume على مجلد `deploy/riyadh/data` قبل أول تشغيل (Oracle يعطيك أوامر الربط في صفحة الـ volume > Attached instances).

**احفظ نسخة من `.env` و `.env.app` في مدير كلمات المرور.** بدونها ما تفتح النسخ الاحتياطية للحسابات ولا يقدر أحد يعيد السيرفر.

### 5. النسخ الاحتياطي

1. على جهازك (مو السيرفر): ثبّت [age](https://github.com/FiloSottile/age/releases) وشغّل `age-keygen -o sulalah-backup-key.txt`. الملف هذا هو المفتاح الخاص: احفظه في مكانين آمنين خارج السيرفر. السطر `Public key: age1...` حطه في `.env` على السيرفر في `BACKUP_AGE_RECIPIENT`.
2. في Oracle: **Storage > Buckets > Create bucket** باسم `sulalah-backups` في الرياض، وفعّل **Retention rule** (مثلًا 30 يومًا).
3. **Profile > Customer secret keys > Generate**: يعطيك Access key و Secret. حطهم في `.env`:
   - `BACKUP_REMOTE=sulalah-backups`
   - `BACKUP_S3_ENDPOINT=https://<namespace>.compat.objectstorage.me-riyadh-1.oraclecloud.com` (الـ namespace في صفحة Tenancy)
   - `BACKUP_S3_ACCESS_KEY` و `BACKUP_S3_SECRET_KEY`
4. `docker compose up -d jobs` ثم جرّب: `docker compose exec jobs backup.sh`.

النسخة كل ليلة الساعة 2:30 بتوقيت الرياض: قاعدة البيانات كاملة وملفات الأشجار، مشفرة بمفتاحك العام. السيرفر نفسه ما يقدر يفتحها. تبقى 14 يومًا على السيرفر، والـ bucket حسب قاعدته.

**جرّب الاسترجاع مرة في الشهر:** انسخ ملف المفتاح للسيرفر مؤقتًا، ثم
`docker compose exec jobs restore-check.sh /backups/<التاريخ> /path/key.txt` (يفتح النسخة في قاعدة مؤقتة ويعدّ الحسابات والأشجار، بدون ما يلمس الحقيقية)، ثم احذف المفتاح من السيرفر.

**لو راح السيرفر:** سيرفر جديد بنفس الخطوات وبنفس `.env` القديم، ثم `./scripts/deploy.sh`، ثم
`./scripts/restore.sh backups/<التاريخ> /path/key.txt`. السكربت يرفض يشتغل على قاعدة فيها حسابات، فما يمسح بيانات حية بالغلط.

### 6. النشر من GitHub

التحديثات تنزل بضغطة زر وبموافقتك:

1. على السيرفر: `ssh-keygen -t ed25519 -f ~/deploy_key -N ''` وأضف `~/deploy_key.pub` إلى `~/.ssh/authorized_keys`.
2. في GitHub > Settings > Environments > `production` (مع **Required reviewers** = فيصل)، أضف secrets:
   `PROD_SSH_HOST` (عنوان السيرفر)، `PROD_SSH_USER` (`ubuntu`)، `PROD_SSH_KEY` (محتوى `~/deploy_key`، ثم احذفه من السيرفر)، `PROD_SSH_KNOWN_HOSTS` (ناتج `ssh-keyscan <عنوان السيرفر>` من جهازك).
3. Repository variable: `PRODUCTION_API_URL` = `https://api.<الدومين>` (يمنع زرع العائلة التجريبية في الإنتاج).
4. **Actions > Deploy production > Run workflow**. يبني على السيرفر، يطبّق تغييرات قاعدة البيانات، ويحتفظ بالنسخة السابقة. لو طلع خطأ: نفس الزر مع خيار **rollback**.

تغييرات قاعدة البيانات تروح للتجربة تلقائيًا عند الدمج (workflow `Database`)، وللإنتاج مع النشر فقط.

## يوم الإطلاق

- [ ] فرّغ `SMS_TEST_OTP` في `.env` (أرقام التجربة ما تشتغل في الإنتاج).
- [ ] `.env.app`: مفاتيح ميسّر الحية (`sk_live_`)، واتساب، يونيفونك.
- [ ] Webhook ميسّر: `https://<الدومين>/api/webhooks/payments`. Webhook واتساب: `https://<الدومين>/api/webhooks/whatsapp`.
- [ ] Vercel: احذف الدومين الرسمي من مشروع Vercel (لو كان مربوطًا) وخل `NEXT_PUBLIC_APP_ENV` على Preview فقط كما هو. Vercel يبقى للمعاينات.
- [ ] نسخة احتياطية أولى، واسترجاع تجريبي ناجح.
- [ ] مراقبة بسيطة: خدمة uptime مجانية تراقب `https://<الدومين>` و `https://api.<الدومين>/auth/v1/health` (يرجع 401 بدون مفتاح، وهذا يعني إنه شغال).

## حدود هذا الإعداد (بصراحة)

- **سيرفر واحد**: لو طاح، يطيح الموقع حتى يرجع. النسخ الاحتياطي يحمي البيانات، مو التوفر. لما يكبر العدد: سيرفر ثاني وقاعدة منفصلة.
- **المجاني بدون ضمان (SLA)**: Oracle تقدر توقف موارد المجاني. الحل الجاهز: نفس الحزمة على سيرفر مدفوع في Oracle الرياض أو جدة، مع الاسترجاع من النسخة.
- **مفتاح تغليف المفاتيح** (بعد PR #10): يبدأ `TREE_KEYS_PROVIDER=local` بمفتاح في `.env.app`، خارج قاعدة البيانات وخارج النسخ الاحتياطية. الخطوة الأقوى لاحقًا: خدمة OCI Vault في الرياض (تحتاج إضافة صغيرة في `packages/keys`).
- **لوحة Supabase (Studio)** مو مضمّنة: أوامر SQL على الإنتاج تكون بـ `docker compose exec db psql -U postgres`، أو نفتح لها نفقًا مؤقتًا عند الحاجة.

## الملفات

| الملف                                     | وظيفته                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| `deploy/riyadh/compose.yml`               | كل الخدمات وإعداداتها                                                       |
| `deploy/riyadh/Caddyfile`                 | HTTPS، وتوجيه `api.` لخدمات Supabase مع فحص مفتاح المشروع و CORS للموقع فقط |
| `deploy/riyadh/scripts/setup.sh`          | يولّد `.env` بأسرار جديدة، مرة وحدة                                         |
| `deploy/riyadh/scripts/deploy.sh`         | يبني ويشغّل ويطبّق التغييرات، و `rollback`                                  |
| `deploy/riyadh/scripts/migrate.sh`        | يطبّق `supabase/migrations` الجديدة ويسجلها مثل Supabase CLI                |
| `deploy/riyadh/scripts/restore.sh`        | الاسترجاع الكامل على سيرفر جديد                                             |
| `deploy/riyadh/jobs/`                     | المهام اليومية والنسخ الاحتياطي                                             |
| `apps/web/Dockerfile`                     | بناء الموقع للسيرفر (`NEXT_OUTPUT=standalone`)                              |
| `.github/workflows/deploy-production.yml` | زر النشر بموافقة فيصل                                                       |

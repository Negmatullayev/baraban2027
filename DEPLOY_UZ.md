# Omadli Baraban (Omad Shou) — Ishga tushirish va Deploy qo'llanmasi

## 1. Muhim: `@baraban_2027_bot` ni ikkala kanalda Admin qilish
Telegram `getChatMember` orqali foydalanuvchi a'zoligini tekshirishi uchun bot **ikkala kanalda ham Administrator** bo'lishi shart:

1. **@Parfumera_Rasmiy** kanalini oching → *Kanal sozlamalari* → *Administratorlar* → *Admin qo'shish*.
2. `@baraban_2027_bot` ni qidirib qo'shing (kamida *Xabarlarni boshqarish* yoki oddiy Admin huquqi yetarli).
3. **@Parfumeralar_uz** kanalini oching → xuddi shu tartibda `@baraban_2027_bot` ni Administrator qiling.
4. Tekshirish:
   ```bash
   curl "https://api.telegram.org/bot<BOT_TOKEN>/getChatMember?chat_id=@Parfumera_Rasmiy&user_id=<BOT_ID>"
   curl "https://api.telegram.org/bot<BOT_TOKEN>/getChatMember?chat_id=@Parfumeralar_uz&user_id=<BOT_ID>"
   ```
   Javobda `"status": "administrator"` bo'lishi kerak.

## 2. `.env` faylini sozlash
`.env.example` dan `.env` nusxa oling va qiymatlarni to'ldiring:
```env
APP_URL="https://sizning-domeningiz.uz"
BOT_TOKEN="123456:ABC..."
BOT_USERNAME="baraban_2027_bot"
WEBHOOK_SECRET="uzun-tasodifiy-maxfiy-kalit"
REQUIRED_CHANNELS="@Parfumera_Rasmiy,@Parfumeralar_uz"
ADMIN_TELEGRAM_IDS="123456789"
DATABASE_URL="sqlite:./data/omadli_baraban.db"
NODE_ENV="production"
ALLOW_MOCK_AUTH="false"
```

## 3. Docker bilan deploy (HTTPS majburiy)
Telegram Mini App faqat **HTTPS** manzilida ishlaydi.
```bash
docker compose up -d --build
```
Nginx yoki Caddy orqali `https://sizning-domeningiz.uz` → `http://127.0.0.1:3000` ga yo'naltiring.

## 4. BotFather va Webhook sozlash
1. `@BotFather` → `/setmenubutton` → `@baraban_2027_bot` → `https://sizning-domeningiz.uz`
2. Webhook ulash:
   ```bash
   curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
     -d "url=https://sizning-domeningiz.uz/api/telegram/webhook" \
     -d "secret_token=<WEBHOOK_SECRET>"
   ```
3. Yoki webhook o'rniga `USE_BOT_POLLING="true"` qilib long-polling ishlatishingiz mumkin.

## 5. PostgreSQL sxemasi
Agar SQLite o'rniga PostgreSQL ishlatmoqchi bo'lsangiz, `database/schema.postgres.sql` faylini ishga tushiring:
```bash
psql "$DATABASE_URL" -f database/schema.postgres.sql
```

# Her Şey Bir Şeyle Başlar

Türkçe yazım pratik oyunu. 100 yanlış cümleyi düzeltirsin: yaz, kelimeleri diz, doğru mu diye karar ver, hatayı bul, boşluğu doldur ve doğru cümleyi seç.

## Oyun

- 100 cümle, 10 ders (her derste 10 cümle).
- Ders içinde karışık etkinlik türleri: doğrusunu yaz, kelimeleri diz, doğru mu?, hatayı bul ve düzelt, boşluğu doldur, doğru cümleyi seç.
- Her 5 cümlede bir ara oyun (hızlı seç, hatayı yakala, boşluğu doldur) ve bonus XP.
- 5 can, günlük seri, toplam XP, ders yolu ve cihazda ilerleme kaydı.
- Yanlış yapılan cümle dersin sonunda tekrar sorulur.

## Kayıt ve lig

Ortak kayıt ve lig, sitenin kendi sunucusunda (Cloudflare Worker + D1) çalışır. Ayrı bir hesap veya API anahtarı gerekmez.

- Kullanıcı adı ve şifreyle kayıt, giriş, çıkış.
- Lig tablosu tüm kayıtlı oyuncuları toplam XP'ye göre sıralar. Bot veya sahte kullanıcı yoktur.

API uçları (sitedeki Worker): `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/me`, `POST /api/xp`, `GET /api/leaderboard`.

## Adresler

- Canlı site: https://her-sey-bir-seyle-baslar-57htd7.freebuff.site
- GitHub Pages: https://kemal2passa.github.io/Her-Sey-Bir-Seyle-Baslar/

GitHub Pages statik olduğu için kayıt ve lig isteklerini canlı sitedeki API'ye gönderir.

## Dosyalar

- `index.html` — sayfa yapısı
- `styles.css` — tasarım
- `script.js` — oyun, kayıt ve lig arayüzü
- `sentences.js` — 100 cümle ve kuralları
- `favicon.svg` — site simgesi
- `worker.js` — (canlı sitede) statik dosyalar ve kayıt/lig API'si

# Her Şey Bir Şeyle Başlar

Türkçe yazım pratiği oyunu. 100 yanlış cümleyi düzeltirsin: yaz, kelimeleri diz, doğru mu diye karar ver, hatayı bul, boşluğu doldur ve doğru cümleyi seç.

## Oyun

- 100 cümle, 10 ders (her derste 10 cümle).
- Ders içinde karışık etkinlik türleri: doğrusunu yaz, kelimeleri diz, doğru mu?, hatayı bul ve düzelt, boşluğu doldur, doğru cümleyi seç.
- Her 5 cümlede bir ara oyun (hızlı seç, hatayı yakala, boşluğu doldur) ve bonus XP.
- Kayıt olmadan "Misafir olarak oyna" ile tüm yol oynanır; ilerleme cihazda saklanır.
- 5 can, günlük seri, toplam XP, altın, kıvrımlı ders yolu.
- Yanlış yapılan cümle dersin sonunda tekrar sorulur.
- Koyu tema: siyah zemin (#000000), koyu yeşil kartlar, kırmızı yok; yanlış durumu kehribar.

## Altın ve mağaza

- Ders bitince 15 altın, tekrar oynanan derslerde 10 altın kazanılır. Altın üst çubukta görünür.
- Mağaza: Can Doldurma 40, Seri Kalkanı 80 (en fazla 5), Çift XP 70 (bir sonraki ders için), Maskot Şapkası 100 (kalıcı, sadece görünüm).
- Yetersiz altında buton pasiftir.

## Kayıt ve lig

Ortak kayıt ve lig, sitenin kendi sunucusunda (Cloudflare Worker + D1) çalışır. Ayrı bir hesap veya API anahtarı gerekmez.

- Kullanıcı adı ve şifreyle kayıt, giriş, çıkış.
- Lig tablosu toplam kayıtlı oyuncuları toplam XP'ye göre sıralar. Bot veya sahte kullanıcı yoktur.
- Sunucuya ulaşılamazsa ligde "Sunucu bağlanmadı, kayıt şu an kapalı" notu gösterilir; oyun misafir olarak oynanmaya devam eder.

API uçları (sitedeki Worker): `GET /api/health`, `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/me`, `POST /api/xp`, `GET /api/leaderboard`.

## Adresler

- Canlı site: https://her-sey-bir-seyle-baslar-57htd7.freebuff.site
- GitHub Pages: https://kemal2passa.github.io/Her-Sey-Bir-Seyle-Baslar/

GitHub Pages statik olduğu için kayıt ve lig isteklerini canlı sitedeki API'ye gönderir.

## Dosyalar

- `index.html` — sayfa yapısı (üst çubuk ve alt sekme çubuğu)
- `styles.css` — siyah zemin, Nunito yazı tipi, 3B butonlar, kıvrımlı yol, mağaza
- `script.js` — oyun, altın/mağaza, misafir akışı, kayıt ve lig arayüzü
- `sentences.js` — 100 cümle ve kuralları
- `favicon.svg` — site simgesi
- `worker.js` — (canlı sitede) statik dosyalar ve kayıt/lig API'si

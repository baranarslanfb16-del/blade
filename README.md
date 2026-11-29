# BLADE.IO — Starter

İlk sürüm: oyuncu adı alanı, Play butonu ve Updates paneli.

## Yerelde çalıştırma

`index.html` dosyasını tarayıcıda açabilirsin. İstersen VS Code Live Server ile de çalıştırabilirsin.

## Vercel'e yükleme

1. Bu klasörü bir GitHub reposuna yükle.
2. Vercel'de **Add New → Project** seç.
3. GitHub reposunu içe aktar.
4. Framework Preset: **Other** seç. Build Command ve Output Directory alanları boş kalabilir.
5. Deploy'a bas.

Bu ilk sürüm statik ana menüdür. Gerçek zamanlı çevrim içi oyun, oyuncu hareketi ve sunucu sistemi henüz ekli değildir; bunlar sonraki aşamada ayrı bir multiplayer sunucu altyapısıyla bağlanacak.

## Düzenlenecek temel yerler

- Oyun adı ve başlık: `index.html`
- Renkler ve görünüm: `style.css` içindeki `:root`
- İsim kutusu ve Play davranışı: `script.js`
- Updates: `index.html` içindeki `.update-card` bölümleri

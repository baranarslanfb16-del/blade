# BLADE.IO — Test Arena

Bu sürümde sade ana menü, PvP isimli test sunucusu ve tarayıcıda oynanabilen ilk arena prototipi bulunur.

## Şu an çalışanlar

- Oyuncu adı girme ve tarayıcıda saklama
- PvP test sunucusu seçimi
- WASD veya ok tuşlarıyla hareket
- Fareye tıklayarak veya Space tuşuna basarak tahta kılıçla saldırma
- Oyuncuyu takip eden canavarlar
- Can, hasar alma, canavar öldürme, XP ve seviye atlama
- Ölüm ekranı, tekrar deneme ve ana menüye dönme

## Yerelde çalıştırma

`index.html` dosyasını tarayıcıda açabilir veya VS Code Live Server kullanabilirsin.

## Vercel'e yükleme

1. `blade-io-starter` klasöründeki dosyaları GitHub reposuna yükle (mevcut dosyaların üzerine yaz).
2. Vercel'de bu GitHub projesini aç.
3. Yeni commit'i gönderdiğinde Vercel otomatik deploy eder. Otomatik deploy kapalıysa **Redeploy** seç.
4. Deploy tamamlandıktan sonra siteyi yenile. Eski sürüm görünürse Ctrl + F5 yap.

Framework ayarı gerekmez; proje statik HTML/CSS/JavaScript'tir.

## Önemli: çevrim içi çok oyunculu durumu

Menüdeki sunucu şu an kullanıcı isteğine uygun olarak **PvP** diye adlandırılmıştır; ancak bu sürüm gerçek internet çok oyunculusu değildir. Oyun tek tarayıcıda çalışan test prototipidir ve canavarlarla savaşma sistemini denemek içindir. Farklı oyuncuların aynı arenada görünmesi için ayrıca gerçek zamanlı bir sunucu ve oyuncu senkronizasyonu (ör. WebSocket tabanlı backend) kurulmalıdır. Vercel'e yalnızca bu statik dosyaları koymak tek başına multiplayer sağlamaz.

## Dosyalar

- `index.html`: menü, Updates paneli ve oyun arayüzü
- `style.css`: tasarım ve responsive görünüm
- `script.js`: oyun döngüsü, hareket, saldırı, canavar yapay zekâsı ve XP sistemi
- `vercel.json`: Vercel yönlendirme ayarı

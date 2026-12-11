# FitTakip 💪

Kişisel fitness takip uygulaması: antrenman programı ve kayıtları, kilo takibi, kalori hedefi ve haftalık beslenme programı.

- React + Vite, veriler tarayıcıda (localStorage) saklanır.
- `main` dalına her push'ta GitHub Actions ile GitHub Pages'e otomatik yayınlanır.
- İnternet yokken de açılır: `public/sw.js` uygulama dosyalarını önbellekte tutar (yalnızca derlenmiş sürümde, `npm run dev`'de kapalı).
- Günlük beslenmede işaretlenen yiyecekler, işaretlendiği andaki değerleriyle saklanır (`src/nutrition.js`); haftalık program sonradan değişse de geçmiş günlerin toplamı değişmez.

## Tasarım
- Telefon öncelikli, tek sütun. Alt menü: Bugün · Antrenman · Beslenme · Kilo (Ayarlar, Bugün ekranının sağ üstünde).
- Bilgisayarda (900px ve üstü) menü sola geçer (Ayarlar dahil), kartlar iki sütuna yayılır: `.split > .col` telefonda tek sütun olarak sırayla akar, `.m-first` telefonda en üste alınır, `.card-grid` antrenman kartlarını ızgaraya dizer.
- Stil tek dosyada: `src/index.css`. Simgeler `src/components/Icon.jsx`, grafikler kendi SVG bileşenimiz (`src/components/LineChart.jsx`, geometri `src/chart.js`); dışarıdan yazı tipi ya da grafik kütüphanesi yüklenmez.
- Antrenman setleri: kg, tekrar ve isteğe bağlı **RIR** (setin sonunda daha kaç tekrar yapılabilirdi). Tahmini 1RM, RIR girilen setlerde tekrar + RIR ile hesaplanır.
- Yazılmakta olan antrenman bu cihazda taslak olarak saklanır; sekme değiştirmek girilenleri silmez.
- `recharts` artık kullanılmıyor (derlemeye girmiyor). `package.json`'dan kaldırmak için: `npm uninstall recharts` (kilit dosyası da güncellenir).

## Yerel çalıştırma
```bash
npm install
npm run dev
```

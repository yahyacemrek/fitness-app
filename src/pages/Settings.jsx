import { useRef, useState, useEffect } from 'react';
import { useStore, defaultData } from '../store';
import { Page } from '../components/ui';
import Icon from '../components/Icon';
import { today, fmt, num } from '../utils';

const KG_STEPS = [1, 1.25, 2, 2.5, 5];

export default function Settings() {
  const { data, update, replaceAll } = useStore();
  const fileRef = useRef(null);

  const [isPersisted, setIsPersisted] = useState(null);
  const [usage, setUsage] = useState(null);
  const supported = typeof navigator !== 'undefined' && !!navigator.storage?.persist;

  // Tarayıcı verileri kalıcı olarak mı saklıyor, ne kadar yer kullanılıyor
  const checkStorage = async () => {
    if (!supported) return;
    try {
      setIsPersisted(await navigator.storage.persisted());
      if (navigator.storage.estimate) setUsage(await navigator.storage.estimate());
    } catch (err) {
      console.error('Depolama kontrolü hatası:', err);
    }
  };

  useEffect(() => {
    checkStorage();
  }, []);

  const requestPersistence = async () => {
    try {
      const granted = await navigator.storage.persist();
      await checkStorage();
      if (!granted) {
        alert('Tarayıcı izni şimdilik vermedi. Uygulamayı ana ekrana ekleyip düzenli kullandığında genelde kendiliğinden verilir.');
      }
    } catch (err) {
      alert('İzin istenirken hata oluştu: ' + err.message);
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fittakip-yedek-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (typeof parsed !== 'object' || !parsed.program) throw new Error('Geçersiz dosya');
        if (confirm('Mevcut tüm verilerin yedekteki verilerle değiştirilecek. Devam edilsin mi?')) {
          replaceAll(parsed);
          alert('Veriler yüklendi.');
        }
      } catch (err) {
        alert('Dosya okunamadı: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const reset = () => {
    if (confirm('TÜM veriler silinecek (antrenmanlar, kilolar, programlar). Emin misin?') && confirm('Bu işlem geri alınamaz. Son kez onaylıyor musun?')) {
      replaceAll(defaultData());
    }
  };

  return (
    <Page title="Ayarlar" back="/">
      <div className="split">
        <div className="col">
        <div className="grid3">
          <div className="stat">
            <div className="label">Antrenman</div>
            <div className="value">{data.workouts.length}</div>
          </div>
          <div className="stat">
            <div className="label">Kilo kaydı</div>
            <div className="value">{data.weights.length}</div>
          </div>
          <div className="stat">
            <div className="label">Beslenme günü</div>
            <div className="value">{Object.keys(data.dailyLogs).length}</div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Antrenman</span>
          </div>
          <p className="small muted">Hızlı girişte (set numarasına dokununca açılan şerit) kg kaç kaç artsın?</p>
          <div className="chips-row mt">
            {KG_STEPS.map((v) => (
              <button
                key={v}
                type="button"
                className={'btn sm' + (num(data.settings?.kgStep) === v ? ' soft' : '')}
                onClick={() => update((d) => ({ settings: { ...d.settings, kgStep: v } }))}
              >
                {fmt(v, 2)} kg
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Yedekleme</span>
          </div>
          <p className="small muted">Verilerin yalnızca bu cihazda, bu tarayıcıda duruyor. Ara sıra yedek al; telefon değiştirirken de bu dosyayla taşırsın.</p>
          <div className="row mt">
            <button className="btn primary grow" onClick={exportData}>
              <Icon name="download" />
              Yedek indir
            </button>
            <button className="btn grow" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" />
              Yedekten yükle
            </button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importData} />
        </div>

        </div>

        <div className="col">
        <div className="card">
          <div className="card-title">
            <span>Kalıcı depolama</span>
            {supported && isPersisted !== null && (
              <span className={'chip' + (isPersisted ? ' green' : ' orange')}>{isPersisted ? 'Korunuyor' : 'Geçici'}</span>
            )}
          </div>
          {!supported ? (
            <p className="small muted">Bu tarayıcı kalıcı depolama iznini desteklemiyor. Düzenli yedek almak en güvenli yol.</p>
          ) : (
            <>
              <p className="small muted">
                {isPersisted
                  ? 'Tarayıcı verilerini korumaya aldı; disk dolsa bile otomatik silinmez.'
                  : 'Tarayıcı yer açmak için verileri silebilir. İzin iste; uygulamayı ana ekrana eklemek de yardımcı olur.'}
              </p>
              {!isPersisted && (
                <button className="btn soft block mt" onClick={requestPersistence}>
                  <Icon name="shield" />
                  Kalıcı depolama izni iste
                </button>
              )}
              {usage && <div className="footnote">Kullanılan alan: {fmt(usage.usage / 1024 / 1024, 2)} MB</div>}
            </>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>Tüm verileri sil</span>
          </div>
          <p className="small muted">Antrenmanlar, kilolar ve programlar silinir. Geri alınamaz; önce yedek al.</p>
          <button className="btn danger block mt" onClick={reset}>
            <Icon name="trash" />
            Verileri sıfırla
          </button>
        </div>
        </div>
      </div>
    </Page>
  );
}

// Şablondan proje (F10-T01). Var olan bir proje şablon olarak kullanılır: seçilen parçaları
// (tahtalar, kararlar, promptlar, yöntemler, görevler, notlar, dosyalar) yeni kimliklerle yeni projeye
// kopyalanır. Yeni proje kaynağa hiçbir kimlikle bağlı kalmaz; biri değişince öteki değişmez.
// Çöpteki kayıtlar, sürümler ve işlem geçmişi kopyalanmaz. Ayrı şablon deposu yoktur:
// "şablon" etiketli projeler seçicide önce gösterilir.
import { listele, oku, sonSurumler, topluEkle, type YeniKayit } from './komutlar';
import { DepoHatasi } from './hatalar';
import type { Dosya, Gorev, Karar, Not, Pano, Prompt, Proje, Yontem } from './sema';
import { notBaglariniYenile } from '../tahta/liste';
import { kucult } from '../projeler/liste';

export type SablonParcasi = 'panolar' | 'kararlar' | 'promptlar' | 'yontemler' | 'gorevler' | 'notlar' | 'dosyalar';

export const SABLON_PARCALARI: { tur: SablonParcasi; ad: string; ne: string }[] = [
  { tur: 'panolar', ad: 'Tahtalar', ne: 'çizimleriyle' },
  { tur: 'kararlar', ad: 'Kararlar', ne: 'durumlarıyla, K-1’den yeniden numaralı' },
  { tur: 'promptlar', ad: 'Promptlar', ne: 'yalnız son sürüm, v1 olarak' },
  { tur: 'yontemler', ad: 'Yöntemler', ne: 'yalnız son sürüm, v1 olarak' },
  { tur: 'gorevler', ad: 'Görevler', ne: 'hepsi Yapılacak; kanıt ve bitiş boş' },
  { tur: 'notlar', ad: 'Notlar ve fikirler', ne: '' },
  { tur: 'dosyalar', ad: 'Dosyalar', ne: 'içerik bir kez saklanır' },
];

/** Varsayılan seçim: yapı kopyalanır, içerik (not, dosya) kopyalanmaz. */
export const VARSAYILAN_PARCALAR: SablonParcasi[] = ['panolar', 'kararlar', 'promptlar', 'yontemler', 'gorevler'];

export const SABLON_ETIKETI = 'şablon';
export const sablonMu = (p: Pick<Proje, 'etiketler'>) => p.etiketler.some((e) => kucult(e) === kucult(SABLON_ETIKETI));

/** Seçicideki sıra: "şablon" etiketliler önce, sonra ada göre; arşivdekiler de seçilebilir. */
export function sablonAdaylari(projeler: Proje[]): Proje[] {
  return [...projeler].sort((a, b) => Number(sablonMu(b)) - Number(sablonMu(a)) || a.ad.localeCompare(b.ad, 'tr'));
}

export type SablonKaynagi = {
  panolar: Pano[];
  kararlar: Karar[];
  promptlar: Prompt[];
  /** Eski çağrılar için isteğe bağlı; yoksa yöntem kopyalanmaz. */
  yontemler?: Yontem[];
  gorevler: Gorev[];
  notlar: Not[];
  dosyalar: Dosya[];
};

type ProjeAlanlari = Pick<Proje, 'ad' | 'aciklama' | 'etiketler'>;

/**
 * Yeni projenin kayıtlarını hazırlar (yazmaz). Her kayıt yeni kimlik alır; iç bağlar
 * (tahtadaki not bağı) yeni kimliklere çevrilir, kopyalanmayan nota bağ kaldırılır.
 * Tahta kopyalanmazsa ya da kaynakta yoksa boş "Tahta" açılır (tahtasız proje olmaz).
 */
export function sablonKayitlari(
  kaynak: SablonKaynagi,
  alanlar: ProjeAlanlari,
  parcalar: Iterable<SablonParcasi>,
  yeniId: () => string = () => crypto.randomUUID()
): YeniKayit[] {
  const secili = new Set(parcalar);
  const etkin = <T extends { copte?: boolean }>(l: T[]) => l.filter((x) => !x.copte);
  const projeId = yeniId();
  const harita = new Map<string, string>();
  const yeni = (eski: string) => {
    const id = yeniId();
    harita.set(eski, id);
    return id;
  };
  const kayitlar: YeniKayit[] = [{ tur: 'projeler', id: projeId, alanlar: { ...alanlar, durum: 'aktif' } }];

  const notlar = secili.has('notlar') ? etkin(kaynak.notlar) : [];
  for (const n of notlar) {
    kayitlar.push({ tur: 'notlar', id: yeni(n.id), alanlar: { projeId, tur: n.tur, baslik: n.baslik, govde: n.govde, etiketler: n.etiketler } });
  }

  const panolar = secili.has('panolar') ? etkin(kaynak.panolar).sort((a, b) => a.olusturma.localeCompare(b.olusturma)) : [];
  for (const p of panolar) {
    kayitlar.push({ tur: 'panolar', id: yeniId(), alanlar: { projeId, ad: p.ad, motor: p.motor, icerik: notBaglariniYenile(p.icerik, harita, true) } });
  }
  if (!panolar.length) {
    kayitlar.push({ tur: 'panolar', id: yeniId(), alanlar: { projeId, ad: 'Tahta', motor: 'drawnix', icerik: { children: [] } } });
  }

  if (secili.has('kararlar')) {
    etkin(kaynak.kararlar)
      .sort((a, b) => a.no - b.no)
      .forEach((k, i) =>
        kayitlar.push({
          tur: 'kararlar',
          id: yeniId(),
          alanlar: { projeId, no: i + 1, baslik: k.baslik, baglam: k.baglam, karar: k.karar, etkiler: k.etkiler, durum: k.durum },
        })
      );
  }

  if (secili.has('promptlar')) {
    for (const p of sonSurumler(kaynak.promptlar).filter((x) => !x.copte)) {
      kayitlar.push({ tur: 'promptlar', id: yeniId(), alanlar: { projeId, baslik: p.baslik, govde: p.govde, notlar: p.notlar, surumNo: 1, oncekiId: null } });
    }
  }

  if (secili.has('yontemler')) {
    for (const y of sonSurumler(kaynak.yontemler ?? []).filter((x) => !x.copte)) {
      kayitlar.push({
        tur: 'yontemler',
        id: yeniId(),
        alanlar: { projeId, baslik: y.baslik, adimlar: y.adimlar, kaynak: y.kaynak, notlar: y.notlar, etiketler: y.etiketler, surumNo: 1, oncekiId: null },
      });
    }
  }

  if (secili.has('gorevler')) {
    for (const g of etkin(kaynak.gorevler).sort((a, b) => a.olusturma.localeCompare(b.olusturma))) {
      kayitlar.push({
        tur: 'gorevler',
        id: yeniId(),
        alanlar: { projeId, baslik: g.baslik, aciklama: g.aciklama, durum: 'yapilacak', asama: g.asama, kanit: '', dosyaIdler: [], bitis: null },
      });
    }
  }

  if (secili.has('dosyalar')) {
    for (const d of etkin(kaynak.dosyalar)) {
      kayitlar.push({ tur: 'dosyalar', id: yeniId(), alanlar: { projeId, ad: d.ad, mime: d.mime, boyut: d.boyut, sha256: d.sha256 } });
    }
  }
  return kayitlar;
}

/** Şablon projeden yeni proje oluşturur; hepsi tek işlemde yazılır ya da hiçbiri yazılmaz. Döner: yeni proje. */
export async function sablondanProje(kaynakId: string, alanlar: ProjeAlanlari, parcalar: Iterable<SablonParcasi>): Promise<Proje> {
  if (!(await oku('projeler', kaynakId))) throw new DepoHatasi('bulunamadi', 'Şablon proje bulunamadı; silinmiş olabilir.');
  const [panolar, kararlar, promptlar, yontemler, gorevler, notlar, dosyalar] = await Promise.all([
    listele('panolar', kaynakId),
    listele('kararlar', kaynakId),
    listele('promptlar', kaynakId),
    listele('yontemler', kaynakId),
    listele('gorevler', kaynakId),
    listele('notlar', kaynakId),
    listele('dosyalar', kaynakId),
  ]);
  const [proje] = await topluEkle(sablonKayitlari({ panolar, kararlar, promptlar, yontemler, gorevler, notlar, dosyalar }, alanlar, parcalar));
  return proje as Proje;
}

// Sürüm listesinin saf yardımcıları (birim testli).
import { kucult } from '../projeler/liste';
import type { Surum, SurumDurumu } from '../cekirdek/sema';

export type SurumFiltresi = 'tumu' | SurumDurumu | 'cop';

export const DURUM_ADI: Record<SurumDurumu, string> = {
  plan: 'Plan',
  gelistirme: 'Geliştirmede',
  yayinda: 'Yayında',
  'geri-cekildi': 'Geri çekildi',
};

/** Karşılaştırma için sürüm metni: baştaki "v" ve boşluklar atılır, küçük harf. */
export const surumAnahtari = (s: string) => kucult(s.trim().replace(/^v(?=\d)/i, ''));

/** "1.10.0" > "1.9.2": sayı parçaları sayı olarak, kalanlar metin olarak karşılaştırılır. */
export function surumKarsilastir(a: string, b: string): number {
  const pa = surumAnahtari(a).split(/[.\-+_ ]/);
  const pb = surumAnahtari(b).split(/[.\-+_ ]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i];
    const y = pb[i];
    if (x === undefined) return y !== undefined && /^\d+$/.test(y) ? -1 : 1;
    if (y === undefined) return /^\d+$/.test(x) ? 1 : -1;
    const sx = /^\d+$/.test(x);
    const sy = /^\d+$/.test(y);
    if (sx && sy) {
      const f = Number(x) - Number(y);
      if (f) return f;
    } else if (sx !== sy) {
      return sx ? 1 : -1;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

/** Aynı projede aynı sürüm (çöptekiler dahil, "v" öneki yok sayılır) var mı? */
export function ayniSurum(hepsi: Surum[], surum: string, haricId?: string): Surum | undefined {
  const k = surumAnahtari(surum);
  return hepsi.find((s) => s.id !== haricId && surumAnahtari(s.surum) === k);
}

/** Sürüm, özet ve commit/etikette arar; en yüksek sürüm başta. */
export function surumSuz(hepsi: Surum[], arama: string, filtre: SurumFiltresi): Surum[] {
  const kelimeler = kucult(arama).split(/\s+/).filter(Boolean);
  return hepsi
    .filter((s) => (filtre === 'cop' ? s.copte === true : s.copte !== true))
    .filter((s) => (filtre === 'tumu' || filtre === 'cop' ? true : s.durum === filtre))
    .filter((s) => {
      if (!kelimeler.length) return true;
      const metin = kucult([s.surum, s.ozet, s.commit].join(' '));
      return kelimeler.every((k) => metin.includes(k));
    })
    .sort((a, b) => surumKarsilastir(b.surum, a.surum) || b.olusturma.localeCompare(a.olusturma));
}

export function surumSayilari(hepsi: Surum[]): Record<SurumFiltresi, number> {
  const s: Record<SurumFiltresi, number> = { tumu: 0, plan: 0, gelistirme: 0, yayinda: 0, 'geri-cekildi': 0, cop: 0 };
  for (const k of hepsi) {
    if (k.copte) s.cop++;
    else {
      s.tumu++;
      s[k.durum]++;
    }
  }
  return s;
}

/** Yayındaki en yüksek sürüm (çöptekiler hariç). */
export function sonYayin(hepsi: Surum[]): Surum | undefined {
  return surumSuz(hepsi, '', 'yayinda')[0];
}

/** "Kullanıcı adı/parola yok, https" kuralı şemada; burada yalnız gösterim için ayrıştırılır. */
function guvenliAdres(repo: string | undefined): URL | null {
  if (!repo) return null;
  try {
    const u = new URL(repo);
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch {
    return null;
  }
}

/**
 * Commit ya da etiket için GitHub bağlantısı. Yalnız github.com depolarında ve
 * güvenli karakterli referansta üretilir; uygulama bu adrese kendiliğinden gitmez (K-007).
 */
export function referansBaglantisi(repo: string | undefined, ref: string): string | null {
  const u = guvenliAdres(repo);
  const r = ref.trim();
  if (!u || u.hostname !== 'github.com' || !/^[\w.\-/]{1,200}$/.test(r) || r.includes('..')) return null;
  const yol = u.pathname.replace(/\.git$/, '').replace(/\/+$/, '');
  if (!/^\/[\w.-]+\/[\w.-]+$/.test(yol)) return null;
  const tur = /^[0-9a-f]{7,40}$/i.test(r) ? 'commit' : 'tree';
  return `https://github.com${yol}/${tur}/${r.split('/').map(encodeURIComponent).join('/')}`;
}

/** Depo adresinin ekranda kısa gösterimi: "github.com/sahip/depo". */
export function depoKisaAd(repo: string | undefined): string | null {
  const u = guvenliAdres(repo);
  return u ? `${u.hostname}${u.pathname.replace(/\.git$/, '').replace(/\/+$/, '')}` : null;
}

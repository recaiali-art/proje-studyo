// Tarih biçimleri (tr-TR). Intl.DateTimeFormat bir kez kurulur: her kartta toLocaleString
// çağırmak biçimleyiciyi yeniden kurar ve büyük listelerde ekranı yavaşlatır (F12-T05).
const gun = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const gunSaat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const tam = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** "6 Aralık 2026" */
export const gunYaz = (iso: string) => gun.format(new Date(iso));
/** "6 Aralık 20:31" */
export const gunSaatYaz = (iso: string) => gunSaat.format(new Date(iso));
/** "6 Aralık 2026 20:31" */
export const tarihSaatYaz = (iso: string) => tam.format(new Date(iso));

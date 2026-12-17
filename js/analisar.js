// Abre o pacote e decide se é Android ou iOS.

import { abrirZip } from './zip.js';
import { analisarAndroid } from './android.js';
import { analisarIos } from './ios.js';

export const EXTENSOES = /\.(apk|aab|ipa|xapk|apks)$/i;

export async function analisarPacote(arquivo, avisar) {
  const zip = await abrirZip(arquivo);
  if (zip.porNome.has('AndroidManifest.xml') || zip.porNome.has('base/manifest/AndroidManifest.xml')) {
    return analisarAndroid(zip, arquivo, avisar);
  }
  if (zip.entradas.some((e) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(e.nome))) {
    return analisarIos(zip, arquivo, avisar);
  }
  // Pacote dividido (.xapk/.apks): analisa o APK base de dentro.
  const base = zip.entradas.find((e) => /(^|\/)base\.apk$/.test(e.nome)) || zip.entradas.find((e) => /\.apk$/.test(e.nome) && !/config\./.test(e.nome));
  if (base) {
    const bytes = await zip.ler(base);
    const interno = new File([bytes], arquivo.name, { type: 'application/zip' });
    return analisarAndroid(await abrirZip(interno), interno, avisar);
  }
  throw new Error('nao-e-app');
}

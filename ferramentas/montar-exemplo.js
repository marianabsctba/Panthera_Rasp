// Gera js/exemplo.js com o APK do banco fictício em base64.
import { writeFile } from 'node:fs/promises';
import { apkExemplo } from './fabrica.js';

const b64 = Buffer.from(apkExemplo()).toString('base64');
const destino = new URL('../js/exemplo.js', import.meta.url);
await writeFile(destino, `// Gerado por ferramentas/montar-exemplo.js: APK de um banco fictício, com os problemas mais comuns.\nexport const EXEMPLO_APK = '${b64}';\n`);
console.log(`js/exemplo.js: ${b64.length} caracteres`);

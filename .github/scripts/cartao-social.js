// Gera o cartão de compartilhamento (1200x627, formato do LinkedIn) de cada post:
// foto da capa escurecida + frase de destaque + título + marca.
// Uso no gerador: await gerarCartao({ fotoUrl, destaque, titulo, saida })
// Uso manual:     node cartao-social.js <fotoUrl> "<destaque>" "<título>" <saida.jpg>
const https = require('https');
const fs = require('fs');
const path = require('path');

const L = 1200, A = 627;
// Marca padrão (Benesse Gestão Esportiva). Outros blogs passam { marca, cores } em gerarCartao.
const MARCA_PADRAO = 'Benesse Gestão Esportiva';
const CORES_PADRAO = { destaque: '#FF9500', faixa: ['#4A90B5', '#FF9500', '#2ECC71'], fundo: '#0d1b2a' };

function baixar(url, voltas = 0) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'benesse-blog/1.0' }, timeout: 30000 }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && voltas < 5) {
        res.resume();
        return resolve(baixar(new URL(res.headers.location, url).href, voltas + 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`foto HTTP ${res.statusCode}`)); }
      const partes = [];
      res.on('data', (c) => partes.push(c));
      res.on('end', () => resolve(Buffer.concat(partes)));
    }).on('timeout', function () { this.destroy(new Error('timeout ao baixar a foto')); }).on('error', reject);
  });
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Quebra o texto em linhas de no máximo `max` caracteres (aproximação da largura da fonte)
function quebrar(texto, max, maxLinhas) {
  const palavras = String(texto).replace(/\s+/g, ' ').trim().split(' ');
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length > max && atual) { linhas.push(atual); atual = p; }
    else atual = (atual + ' ' + p).trim();
  }
  if (atual) linhas.push(atual);
  if (linhas.length > maxLinhas) {
    const corte = linhas.slice(0, maxLinhas);
    corte[maxLinhas - 1] = corte[maxLinhas - 1].replace(/[\s,.;:!?-]*$/, '') + '…';
    return corte;
  }
  return linhas;
}

function svgTexto(destaque, titulo, marca = MARCA_PADRAO, cores = CORES_PADRAO) {
  const COR = cores;
  const tituloLinhas = quebrar(titulo, 30, 3);
  const tamTitulo = tituloLinhas.length >= 3 ? 50 : 58;
  const destaqueLinhas = destaque ? quebrar(destaque, 52, 2) : [];
  const fonte = "font-family=\"'DejaVu Sans','Liberation Sans',Arial,Helvetica,sans-serif\"";
  let y = 120;
  const partes = [];
  partes.push(`<rect x="64" y="${y - 34}" width="10" height="${destaqueLinhas.length ? destaqueLinhas.length * 36 + 6 : 0}" fill="${COR.destaque}"/>`);
  for (const l of destaqueLinhas) {
    partes.push(`<text x="92" y="${y}" ${fonte} font-size="30" font-weight="bold" fill="${COR.destaque}">${esc(l)}</text>`);
    y += 36;
  }
  y += destaqueLinhas.length ? 46 : 20;
  for (const l of tituloLinhas) {
    y += tamTitulo + 6;
    partes.push(`<text x="64" y="${y}" ${fonte} font-size="${tamTitulo}" font-weight="bold" fill="#ffffff">${esc(l)}</text>`);
  }
  return `<svg width="${L}" height="${A}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${COR.fundo}" stop-opacity="0.92"/>
      <stop offset="0.62" stop-color="${COR.fundo}" stop-opacity="0.72"/>
      <stop offset="1" stop-color="${COR.fundo}" stop-opacity="0.25"/>
    </linearGradient>
  </defs>
  <rect width="${L}" height="${A}" fill="url(#g)"/>
  ${partes.join('\n  ')}
  <rect x="0" y="${A - 84}" width="${L}" height="84" fill="${COR.fundo}" fill-opacity="0.85"/>
  ${COR.faixa.map((c, i, a) => `<rect x="${Math.round(i * L / a.length)}" y="${A - 84}" width="${Math.ceil(L / a.length)}" height="6" fill="${c}"/>`).join('\n  ')}
  <text x="64" y="${A - 32}" ${fonte} font-size="28" font-weight="bold" fill="#ffffff">${esc(marca)}</text>
  <text x="${L - 64}" y="${A - 32}" ${fonte} font-size="24" fill="#cfd8e3" text-anchor="end">Leia no blog →</text>
</svg>`;
}

async function gerarCartao({ fotoUrl, destaque, titulo, saida, marca, cores }) {
  const sharp = require('sharp');
  const foto = await baixar(fotoUrl);
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  await sharp(foto)
    .resize(L, A, { fit: 'cover', position: 'attention' })
    .composite([{ input: Buffer.from(svgTexto(destaque, titulo, marca || MARCA_PADRAO, { ...CORES_PADRAO, ...(cores || {}) })), top: 0, left: 0 }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(saida);
  return saida;
}

module.exports = { gerarCartao };

if (require.main === module) {
  const [fotoUrl, destaque, titulo, saida] = process.argv.slice(2);
  gerarCartao({ fotoUrl, destaque, titulo, saida })
    .then((s) => console.log('Cartão salvo:', s))
    .catch((e) => { console.error(e); process.exit(1); });
}

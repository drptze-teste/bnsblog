// Rotina diária: confere se os 4 blogs publicaram e se há comentários esperando aprovação.
// Avisa no WhatsApp (CallMeBot) só quando há algo para fazer — ou sempre, com FORCAR_AVISO=1.
// Env: WHATSAPP_PHONE, CALLMEBOT_APIKEY, FORCAR_AVISO (opcional)
const https = require('https');

const BLOGS = [
  { nome: 'Benesse Gestão Esportiva', sitemap: 'https://blog.benessegestaoesportiva.com.br/sitemap.xml', re: /blog\.benessegestaoesportiva\.com\.br\/blog\/(\d{4})\/(\d{2})\/(\d{2})\//, dia: 'segunda' },
  { nome: 'Benesse Pilates', sitemap: 'https://sanopilates.com.br/sitemap.xml', re: /sanopilates\.com\.br\/blog\/(\d{4})\/(\d{2})\/(\d{2})\//, dia: 'segunda' },
  { nome: 'Benesse Estética', sitemap: 'https://sanopilates.com.br/sitemap.xml', re: /sanopilates\.com\.br\/estetica-e-bem-estar\/blog\/(\d{4})\/(\d{2})\/(\d{2})\//, dia: 'quinta' },
  { nome: 'Do Right', sitemap: 'https://doright.fit/sitemap.xml', re: /doright\.fit\/blog\/(\d{4})\/(\d{2})\/(\d{2})\//, dia: 'quarta' },
];
const LIMITE_DIAS = 8; // posts são semanais: mais de 8 dias sem post = automação parada
const CONTADOR = 'https://firestore.googleapis.com/v1/projects/comentarios-benesse/databases/(default)/documents/contadores/pendentes?key=AIzaSyAaHg1aBXVKqdpXjOnmp5MiyMMvDlVcvzs';
const MODERAR = 'https://comentarios-benesse.web.app/moderar/';
const NOME_SITE = { bnsblog: 'Benesse Gestão Esportiva', sanopilates: 'Pilates/Estética', doright: 'Do Right' };

function get(url, metodo = 'GET') {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: metodo, headers: { 'User-Agent': 'benesse-verificador/1.0' }, timeout: 30000 }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume(); return resolve(get(new URL(res.headers.location, url).href, metodo));
      }
      let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, corpo: d }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout'))).on('error', reject);
    req.end();
  });
}

// hoje em Brasília, só a data
function hojeBR() {
  const s = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return new Date(s + 'T00:00:00Z');
}

async function main() {
  const problemas = [];
  const linhasOk = [];
  const cacheSitemap = {};

  for (const b of BLOGS) {
    try {
      cacheSitemap[b.sitemap] ||= await get(b.sitemap);
      const { status, corpo } = cacheSitemap[b.sitemap];
      if (status !== 200) { problemas.push(`❌ ${b.nome}: sitemap fora do ar (HTTP ${status})`); continue; }
      const urls = [...corpo.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => b.re.test(u));
      if (!urls.length) { problemas.push(`❌ ${b.nome}: nenhum post encontrado no sitemap`); continue; }
      const datas = urls.map((u) => { const [, a, m, d] = u.match(b.re); return { u, data: new Date(`${a}-${m}-${d}T00:00:00Z`) }; });
      datas.sort((x, y) => y.data - x.data);
      const ultimo = datas[0];
      const dias = Math.round((hojeBR() - ultimo.data) / 86400000);
      const pagina = await get(ultimo.u, 'HEAD').catch(() => ({ status: 0 }));
      if (pagina.status !== 200) problemas.push(`❌ ${b.nome}: último post não abre (HTTP ${pagina.status}) ${ultimo.u}`);
      else if (dias > LIMITE_DIAS) problemas.push(`⚠️ ${b.nome}: sem post novo há ${dias} dias (sai toda ${b.dia}). Ver GitHub Actions.`);
      else linhasOk.push(`✅ ${b.nome}: último post há ${dias} dia(s)`);
    } catch (e) {
      problemas.push(`❌ ${b.nome}: erro ao verificar (${e.message})`);
    }
  }

  let pendentes = {};
  try {
    const r = await get(CONTADOR);
    if (r.status === 200) {
      const f = JSON.parse(r.corpo).fields || {};
      pendentes = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v.integerValue || 0)]).filter(([, n]) => n > 0));
    } else if (r.status !== 404) problemas.push(`❌ Comentários: não consegui ler o contador (HTTP ${r.status})`);
  } catch (e) {
    problemas.push(`❌ Comentários: erro ao ler o contador (${e.message})`);
  }
  const totalPend = Object.values(pendentes).reduce((a, b) => a + b, 0);

  const partes = [];
  if (totalPend) {
    partes.push(`💬 ${totalPend} comentário(s) esperando aprovação: ` +
      Object.entries(pendentes).map(([s, n]) => `${NOME_SITE[s] || s} (${n})`).join(', ') + `\n👉 ${MODERAR}`);
  }
  if (problemas.length) partes.push(problemas.join('\n'));
  const forcar = process.env.FORCAR_AVISO === '1' || process.env.FORCAR_AVISO === 'true';
  if (forcar && !partes.length) partes.push('Tudo certo nos blogs, nenhum comentário pendente.');
  if (forcar) partes.push(linhasOk.join('\n'));

  console.log(linhasOk.join('\n'));
  console.log(problemas.join('\n') || 'Sem problemas nos blogs.');
  console.log(`Comentários pendentes: ${totalPend}`);

  if (!partes.length) { console.log('Nada a avisar hoje.'); return; }
  const msg = `🔎 Blogs Benesse — verificação diária\n\n${partes.filter(Boolean).join('\n\n')}`;
  const { WHATSAPP_PHONE: phone, CALLMEBOT_APIKEY: apikey } = process.env;
  if (!phone || !apikey) { console.log('Sem WHATSAPP_PHONE/CALLMEBOT_APIKEY — mensagem seria:\n' + msg); return; }
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(msg)}&apikey=${encodeURIComponent(apikey)}`;
  const r = await get(url);
  console.log(`CallMeBot: HTTP ${r.status}`);
  if (r.status !== 200) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });

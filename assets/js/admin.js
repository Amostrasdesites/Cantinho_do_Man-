import {categories, element, matchesProduct, money, standardTags} from './catalog.js?v=manutencao-1';
import {configured, demo, listProducts, login, logout} from './repository.js?v=manutencao-1';
import {createProductEditor} from './product-editor.js?v=manutencao-1';

const $ = selector => document.querySelector(selector);
const status = $('#status');
const loginForm = $('#login');
let products = [];
let category = '';

const productEditor = createProductEditor({
  getCategory: () => category,
  getNextPosition: () => (products.at(-1)?.position ?? 0) + 1,
  async onChange(message) {
    status.textContent = message;
    try {
      await refresh();
    } catch {
      status.textContent += ' Atualize a página para recarregar a lista.';
    }
  }
});

function render() {
  const query = $('#search').value;
  const tag = $('#tag').value;
  const visibility = $('#visibility').value;
  const filtered = products.filter(product =>
    (!category || product.category === category) &&
    (!tag || product.tags.includes(tag)) &&
    (!visibility || product.active === (visibility === 'active')) &&
    matchesProduct(product, query));
  $('#result').textContent = filtered.length ? filtered.length + ' produto(s) encontrado(s)' : 'Nenhum produto encontrado.';
  $('#rows').replaceChildren(...filtered.map(product => {
    const row = element('tr');
    const info = element('td');
    info.append(element('strong', product.name), element('span', categories[product.category], 'product-meta'));
    for (const label of product.tags) info.append(element('span', label, 'chip'));
    const open = element('button', 'Editar', 'order');
    open.setAttribute('aria-label', 'Editar ' + product.name + ' em ' + categories[product.category]);
    open.addEventListener('click', () => productEditor.open(product));
    const action = element('td');
    action.append(open);
    row.append(info, element('td', money(product.price_cents)),
      element('td', product.cost_cents == null ? '—' : money(product.cost_cents)),
      element('td', product.active ? 'Na vitrine' : 'Oculto'), action);
    return row;
  }));
}

async function refresh() {
  products = await listProducts(true);
  const previousTag = $('#tag').value;
  const tags = [...new Set([...standardTags, ...products.flatMap(product => product.tags)])].sort((a,b) => a.localeCompare(b, 'pt-BR'));
  $('#tag').replaceChildren(new Option('Todas', ''), ...tags.map(tag => new Option(tag, tag)));
  $('#tag').value = tags.includes(previousTag) ? previousTag : '';
  const active = products.filter(product => product.active).length;
  $('#summary').replaceChildren(...[[products.length, 'Produtos'], [active, 'Na vitrine'], [products.length - active, 'Ocultos']].map(([count, name]) => {
    const stat = element('div', null, 'stat');
    stat.append(element('strong', count), element('span', name));
    return stat;
  }));
  render();
}

for (const [value, title] of [['', 'Todos'], ...Object.entries(categories)]) {
  const tab = element('button', title);
  tab.type = 'button';
  tab.setAttribute('aria-pressed', String(!value));
  tab.addEventListener('click', () => {
    category = value;
    for (const button of $('#categories').children) button.setAttribute('aria-pressed', String(button === tab));
    render();
  });
  $('#categories').append(tab);
}
$('#search').addEventListener('input', render);
$('#tag').addEventListener('change', render);
$('#visibility').addEventListener('change', render);
$('#new').addEventListener('click', () => productEditor.open(null));
async function showCatalog() {
  await refresh();
  loginForm.hidden = true;
  $('#catalog').hidden = false;
  $('#new').hidden = false;
  $('#logout').hidden = false;
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  event.submitter.disabled = true;
  status.textContent = '';
  try {
    if (demo) {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(loginForm.elements.password.value));
      const hash = [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
      if (loginForm.elements.email.value.trim().toLowerCase() !== 'mana' || hash !== '5abf18406310f612fcc9a66677aeb5a264cd9a34df3d3498a39d052b58f7663b') {
        throw new Error('Usuário ou senha incorretos.');
      }
    } else {
      await login(loginForm.elements.email.value, loginForm.elements.password.value);
    }
    loginForm.reset();
    await showCatalog();
  } catch (error) { status.textContent = error.message; }
  finally { event.submitter.disabled = false; }
});
$('#logout').addEventListener('click', async () => {
  $('#catalog').hidden = $('#new').hidden = $('#logout').hidden = true;
  products = [];
  $('#rows').replaceChildren();
  loginForm.hidden = false;
  try { await logout(); status.textContent = 'Sessão encerrada.'; }
  catch { status.textContent = 'Sessão encerrada neste navegador.'; }
});
if (demo) {
  $('#demo').hidden = false;
  $('#login-demo-note').hidden = false;
  loginForm.hidden = false;
} else if (configured) {
  const identity = loginForm.elements.email;
  identity.type = 'email';
  identity.parentElement.firstChild.textContent = 'E-mail ';
  loginForm.hidden = false;
}
else $('#configuration-needed').hidden = false;

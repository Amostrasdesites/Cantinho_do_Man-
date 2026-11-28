import {categories, element, imageSource, normalize, standardTags} from './catalog.js?v=manutencao-1';
import {deleteProduct, saveProduct, uploadPhoto} from './repository.js?v=manutencao-1';

export function createProductEditor({getCategory, getNextPosition, onChange}) {
  const $ = selector => document.querySelector(selector);
  const form = $('#product-form');
  const editor = $('#editor');
  const field = name => form.elements.namedItem(name);
  const siteRoot = new URL('../../', import.meta.url);
  let current = null;
  let previewUrl = '';

  for (const [value, title] of Object.entries(categories)) {
    field('category').add(new Option(title, value));
  }

  function open(product) {
    current = product;
    form.reset();
    $('#form-error').textContent = '';
    $('#editor-title').textContent = product ? product.name : 'Novo produto';
    $('#delete').hidden = !product;
    field('name').value = product?.name ?? '';
    field('category').value = product?.category ?? (getCategory() || 'marmitas');
    field('description').value = product?.description ?? '';
    field('price').value = product ? (product.price_cents / 100).toFixed(2).replace('.', ',') : '';
    field('cost').value = product?.cost_cents != null ? (product.cost_cents / 100).toFixed(2).replace('.', ',') : '';
    $('#remove-photo').hidden = !product?.image;
    updatePhotoPreview();
    field('active').checked = product?.active ?? true;
    field('starting').checked = product?.starting ?? false;
    field('extra').value = (product?.tags ?? []).filter(tag => !standardTags.includes(tag)).join(', ');
    for (const checkbox of $('#labels').querySelectorAll('input')) checkbox.checked = product?.tags.includes(checkbox.value) ?? false;
    editor.showModal();
  }

  function updatePhotoPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const file = field('image').files[0];
    previewUrl = file ? URL.createObjectURL(file) : '';
    const existing = !field('removePhoto').checked && imageSource(current?.image ?? '', siteRoot);
    const src = previewUrl || existing;
    const preview = $('#photo-preview');
    preview.hidden = !src;
    if (src) preview.src = src;
    else preview.removeAttribute('src');
    $('#photo-status').textContent = file?.name || 'Escolha uma foto JPG, PNG ou WebP de até 3 MB.';
  }
  field('image').addEventListener('change', updatePhotoPreview);
  field('removePhoto').addEventListener('change', updatePhotoPreview);
  editor.addEventListener('close', () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
  });

  function parseCents(value, label) {
    const raw = value.trim();
    if (!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(raw)) throw new Error('Informe um valor válido para ' + label + ', como 20,00.');
    const [whole, fraction = ''] = raw.split(/[,.]/);
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }

  function readProduct() {
    const name = field('name').value.trim();
    const image = field('removePhoto').checked ? '' : current?.image ?? '';
    if (!name) throw new Error('Informe o nome do produto.');
    const labels = [...$('#labels').querySelectorAll('input:checked')].map(input => input.value);
    const tags = [...new Map([...labels, ...field('extra').value.split(',').map(tag => tag.trim()).filter(Boolean)]
      .map(tag => [normalize(tag), standardTags.find(label => normalize(label) === normalize(tag)) ?? tag])).values()];
    if (tags.length > 15 || tags.some(tag => tag.length > 35)) throw new Error('Use até 15 etiquetas de até 35 caracteres.');
    return {
      id: current?.id ?? crypto.randomUUID(),
      category: field('category').value,
      name,
      description: field('description').value.trim(),
      price_cents: parseCents(field('price').value, 'preço de venda'),
      cost_cents: field('cost').value.trim() ? parseCents(field('cost').value, 'preço de custo') : null,
      image, tags, active: field('active').checked, starting: field('starting').checked,
      position: current?.position ?? getNextPosition()
    };
  }

  async function mutate(button, operation, message) {
    const buttons = [...form.querySelectorAll('button')];
    for (const control of buttons) control.disabled = true;
    editor.dataset.busy = 'true';
    $('#form-error').textContent = '';
    try {
      await operation();
      editor.close();
      await onChange(message);
    } catch (error) {
      $('#form-error').textContent = error.message;
    } finally {
      delete editor.dataset.busy;
      for (const control of buttons) control.disabled = false;
      if (editor.open) button?.focus();
    }
  }

  for (const tag of standardTags) {
    const label = element('label');
    const input = element('input');
    input.type = 'checkbox';
    input.value = tag;
    label.append(input, document.createTextNode(tag));
    $('#labels').append(label);
  }
  $('#close').addEventListener('click', () => editor.close());
  editor.addEventListener('cancel', event => {
    if (editor.dataset.busy) event.preventDefault();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    mutate(event.submitter, async () => {
      const product = readProduct();
      const file = field('image').files[0];
      if (file) product.image = await uploadPhoto(file);
      await saveProduct(product, Boolean(current));
    }, 'Produto salvo.');
  });
  $('#delete').addEventListener('click', event => {
    if (current && confirm('Excluir “' + current.name + '” do catálogo?')) {
      mutate(event.currentTarget, () => deleteProduct(current.id), 'Produto excluído.');
    }
  });

  return {open};
}

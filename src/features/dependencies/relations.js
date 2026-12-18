import { el } from './view.js';
import { searchKey } from './search.js';

const choices = [
  ['decomposition', 'Містить складову', 'Є складовою дії'],
  ['sequence', 'Передує дії', 'Йде після дії'],
  ['blocking', 'Блокує дію', 'Заблокована дією'],
];

const messages = {
  dependency_cycle: 'Цей зв’язок створить цикл залежностей.',
  different_parents:
    'Послідовність можлива лише між складовими однієї дії або між двома кореневими діями. Перевірте наявну послідовність.',
  multiple_parents: 'Дія вже входить до складу іншої дії.',
  duplicate_relation: 'Між цими діями вже є зв’язок у цьому напрямі.',
  multiple_successors: 'У цієї дії вже є наступна дія.',
  multiple_predecessors: 'У цієї дії вже є попередня дія.',
};

export function relationError(error) {
  return (
    messages[error.payload?.code] ??
    error.payload?.detail ??
    'Не вдалося змінити зв’язок. Перевірте з’єднання і оновіть карту.'
  );
}

export function createRelationEditor({ model, node, change, open, busy }) {
  const panel = el('details');
  panel.className = 'relations';
  panel.open = open;
  const summary = el('summary', 'Керувати зв’язками · ' + node.relations.length);
  panel.append(summary);
  const form = el('form');
  const label = (name, control) => {
    const field = el('label', name);
    field.append(control);
    form.append(field);
  };
  const kind = el('select');
  for (const [type, direct, inverse] of choices) {
    kind.add(new Option(direct, type));
    kind.add(new Option(inverse, 'reverse:' + type));
  }
  label('Вибрана дія', kind);
  const filter = el('input');
  filter.type = 'search';
  filter.placeholder = 'Пошук за назвою';
  filter.autocomplete = 'off';
  filter.setAttribute('aria-label', 'Пошук іншої дії');
  const target = el('select');
  target.required = true;
  const submit = el('button', 'Додати зв’язок');
  submit.type = 'submit';
  const name = (id) => model.nodes.get(id).action.title;
  const alert = el('div');
  alert.setAttribute('role', 'alert');
  alert.hidden = true;

  function populate() {
    const needle = searchKey(filter.value);
    const ids = model.order.filter((id) => id !== node.id && searchKey(name(id)).includes(needle));
    target.replaceChildren(new Option(ids.length ? 'Оберіть дію' : 'Немає відповідних дій', ''));
    for (const id of ids) {
      const path = model.ancestors(id).map(name).join(' › ');
      target.add(new Option(path ? name(id) + ' · ' + path : name(id), id));
    }
    submit.disabled = true;
  }
  filter.oninput = populate;
  target.onchange = () => {
    submit.disabled = !target.value;
  };
  if (model.order.length > 10) form.append(filter);
  label('Інша дія', target);
  // Avoid constructing every option and breadcrumb on each map click.
  if (open) populate();
  panel.ontoggle = () => {
    if (panel.open && !target.options.length) populate();
  };
  form.append(submit);
  panel.append(form, alert);

  function setBusy(value) {
    panel.setAttribute('aria-busy', String(value));
    for (const input of panel.querySelectorAll('input, select, button')) input.disabled = value;
    submit.disabled = value || !target.value;
  }
  async function save(command) {
    alert.hidden = true;
    setBusy(true);
    try {
      await change(command);
    } catch (error) {
      alert.textContent = relationError(error);
      alert.hidden = false;
    } finally {
      setBusy(false);
    }
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!target.value || submit.disabled) return;
    const reverse = kind.value.startsWith('reverse:');
    void save({
      kind: kind.value.split(':').at(-1),
      sourceId: reverse ? target.value : node.id,
      targetId: reverse ? node.id : target.value,
    });
  };

  const list = el('ul');
  for (const edge of node.relations) {
    const item = el('li');
    const direct = edge.from === node.id;
    const title = name(direct ? edge.to : edge.from);
    const text = el('span', title);
    const description = choices.find(([type]) => type === edge.type);
    text.prepend(el('small', description[direct ? 1 : 2]));
    const remove = el('button', 'Від’єднати');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Від’єднати: ' + title);
    remove.onclick = () => {
      const confirm = el('button', 'Видалити зв’язок');
      const cancel = el('button', 'Скасувати');
      confirm.onclick = () => void save({ deleteId: edge.id });
      cancel.onclick = () => {
        item.replaceChildren(text, remove);
        remove.focus();
      };
      item.replaceChildren(text, confirm, cancel);
      cancel.focus();
    };
    item.append(text, remove);
    list.append(item);
  }
  panel.append(list);
  setBusy(busy);
  return panel;
}

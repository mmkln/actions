import { icon } from '../../ui/icons.js';
import { resolveNodeAppearance } from '../../canvas/membrane/appearance.js';
import { creationChoices, menuTitle } from './options.js';

export function showCreationMenu(layer, anchor, { preview, choose, close }) {
  const menu = document.createElement('div');
  menu.className = 'creation-menu';
  menu.setAttribute('role', 'menu');
  layer.append(menu);
  let buttons, index, thoughts = false;

  function select(next) {
    index = (next + buttons.length) % buttons.length;
    buttons[index].focus({ preventScroll: true });
    buttons[index].scrollIntoView({ block: 'nearest' });
  }

  function render(submenu, initial = 0) {
    thoughts = submenu;
    const items = creationChoices(anchor, thoughts);
    const heading = document.createElement(thoughts ? 'button' : 'div');
    heading.className = 'creation-menu__heading';
    if (thoughts) {
      heading.type = 'button';
      heading.innerHTML = icon('chevronRight') + 'Thought type';
      heading.addEventListener('click', () => render(false, 1));
    } else {
      heading.textContent = menuTitle(anchor);
      heading.title = heading.textContent;
    }
    menu.setAttribute('aria-label', heading.textContent);
    menu.replaceChildren(heading);
    buttons = items.map((item, i) => {
      if (item.divider) menu.append(document.createElement('hr'));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'creation-menu__item';
      button.dataset.kind = item.knowledgeKind || item.kind || 'existing';
      if (item.knowledgeKind) button.dataset.accent = resolveNodeAppearance(item.kind, item.knowledgeKind).accent;
      button.setAttribute('role', 'menuitem');
      button.tabIndex = -1;
      button.innerHTML = icon(item.icon);
      button.append(item.label);
      if (item.submenu) {
        button.setAttribute('aria-haspopup', 'menu');
        button.insertAdjacentHTML('beforeend', icon('chevronRight'));
      }
      button.addEventListener('pointerenter', () => button.focus({ preventScroll: true }));
      button.addEventListener('focus', () => {
        index = i;
        preview(item);
      });
      button.addEventListener('click', () => item.submenu ? render(true) : choose(item));
      menu.append(button);
      return button;
    });
    select(initial);
  }

  function position() {
    const { x, y } = anchor.clientPoint;
    const ghost = layer.querySelector('.creation-ghost')?.getBoundingClientRect();
    const w = menu.offsetWidth, h = menu.offsetHeight;
    const right = Math.max(x, ghost?.right ?? x) + 14;
    const left = Math.min(x, ghost?.left ?? x) - 14 - w;
    const preferred = right + w <= innerWidth - 10 ? right : left;
    menu.style.left = Math.max(10, Math.min(innerWidth - w - 10, preferred)) + 'px';
    menu.style.top = Math.max(10, Math.min(innerHeight - h - 10, y - h * .41)) + 'px';
  }

  render(false);
  position();
  return {
    position,
    keydown(event) {
      const { key, shiftKey } = event;
      if (key === 'Escape' || key === 'ArrowLeft') {
        if (thoughts) render(false, 1);
        else close();
      } else if (key === 'ArrowRight' && buttons[index].hasAttribute('aria-haspopup')) {
        render(true);
      } else if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Tab') {
        select(index + (key === 'ArrowUp' || shiftKey ? -1 : 1));
      } else if (key === 'Home') select(0);
      else if (key === 'End') select(buttons.length - 1);
      else return;
      event.preventDefault();
    },
  };
}

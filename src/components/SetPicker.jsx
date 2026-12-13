import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { SET_ICONS } from '../collection/set-options.js';
import Icon from './Icon.jsx';

const book = '/assets/native-ui/extracted/set-book-emblem.png';

/** Display the official set watermark, falling back to the collection book. */
export function SetIcon({ set }) {
  const icon = SET_ICONS.has(set) ? `/assets/native-ui/set-icons/${set}.svg` : null;
  return <img className={icon ? 'set-mark' : 'set-mark set-cover'} src={icon || book}
    alt="" draggable="false" onError={event => { if (event.target.getAttribute('src') !== book) event.target.src = book; }} />;
}

/**
 * The collection footer opens towards the first card. Inline filters use a
 * shorter list below their field, flipping above only when space is tight.
 */
function positionList(list, trigger, getMenuTop) {
  const box = trigger.getBoundingClientRect();
  const above = box.top - 14, below = window.innerHeight - box.bottom - 14;
  const upward = Boolean(getMenuTop) || (below < Math.min(280, list.scrollHeight) && above > below);
  const limit = getMenuTop ? box.top - 5 - (getMenuTop(trigger) ?? window.innerHeight / 2) : 280;
  const height = Math.max(100, Math.min(limit, upward ? above : below));
  list.classList.toggle('set-menu-compact', Boolean(getMenuTop) && height < 370);
  list.style.maxHeight = `${height}px`;
  list.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - list.offsetWidth - 8))}px`;
  list.style.top = `${Math.max(8, upward ? box.top - list.offsetHeight - 5 : box.bottom + 5)}px`;
}

/**
 * Choose a card set. The collection grid supplies its own upper boundary.
 * `resetIcon` controls the reset option, which has no set: `space` keeps an
 * equal-width blank for alignment, `none` removes the artwork entirely.
 */
export default function SetPicker({ label, options, value, onChange, getMenuTop, resetIcon = 'show' }) {
  const id = useId();
  const trigger = useRef(null);
  const list = useRef(null);
  const [open, setOpen] = useState(false);
  const selected = options.find(item => item.id === value) || options[0];
  const caption = selected.label;
  /** Reset options draw the book only on demand; the spacer keeps labels aligned with set rows. */
  const iconSlot = item => item.set || resetIcon === 'show' ? <SetIcon set={item.set} />
    : resetIcon === 'space' ? <span className="set-mark set-mark-empty" aria-hidden="true" /> : null;

  /** Move focus within the list without scrolling the underlying app. */
  function focusOption(index) {
    const menu = list.current;
    const row = menu.querySelectorAll('[role=option]')[index];
    if (!row) return;
    row.focus({ preventScroll: true });
    if (index < 3) menu.scrollTop = 0;
    if (row.offsetTop < menu.scrollTop || row.offsetTop + row.offsetHeight > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = row.offsetTop - (menu.clientHeight - row.offsetHeight) / 2;
    }
  }

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (event.type === 'resize' || event.target.contains(trigger.current)) list.current?.hidePopover();
    }
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
    };
  }, [open]);

  /** Recalculate placement on each open and dismiss when the anchor moves. */
  function toggle(event) {
    const menu = event.currentTarget;
    const visible = menu.matches(':popover-open');
    setOpen(visible);
    if (!visible) return;
    positionList(menu, trigger.current, getMenuTop);
    menu.scrollTop = 0;
    focusOption(Math.max(0, options.indexOf(selected)));
  }

  /** Confirm one choice and restore keyboard focus to the field. */
  function choose(item) {
    list.current.hidePopover();
    trigger.current.focus({ preventScroll: true });
    onChange(item);
  }

  /** Match native selection keys while keeping navigation separate from confirmation. */
  function navigate(event) {
    const index = Number(event.target.dataset.index);
    if (!Number.isInteger(index)) return;
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: options.length - 1,
      PageDown: index + 6, PageUp: index - 6 }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      focusOption(Math.max(0, Math.min(options.length - 1, target)));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(options[index]);
    } else if (event.key === 'Tab') {
      list.current.hidePopover();
      trigger.current.focus({ preventScroll: true });
    }
  }

  return <>
    <button type="button" ref={trigger} className="set-trigger" aria-label={label} aria-description={caption} title={caption}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={id} popoverTarget={id} disabled={!options.length}
      onKeyDown={event => { if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); list.current.showPopover(); } }}>
      {iconSlot(selected)}<span>{caption}</span><Icon name="right" />
    </button>
    <span id={id} ref={list} popover="auto" onToggle={toggle} className={getMenuTop ? 'set-menu set-book' : 'set-menu set-paper'} role="listbox" aria-label={label}
      onKeyDown={navigate} onClick={event => event.preventDefault()}>
      {options.map((item, index) => <Fragment key={item.id}>
        {item.group && item.group !== options[index - 1]?.group ? <span className="set-heading" role="presentation">{item.group}</span> : null}
        <span role="option" tabIndex={-1} data-index={index} className="set-choice" aria-selected={item === selected}
          title={item.label} aria-label={item.label} onClick={() => choose(item)}>
          {iconSlot(item)}
          <span>{getMenuTop && item.short || item.label}</span>
        </span>
      </Fragment>)}
    </span>
  </>;
}

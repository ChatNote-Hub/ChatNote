import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import styles from "./Select.module.css";

const GAP = 6;
const MAX_HEIGHT = 300;

function place(trigger, list) {
  const rect = trigger.getBoundingClientRect();
  const height = Math.min(list.scrollHeight, MAX_HEIGHT);
  const below = window.innerHeight - rect.bottom - GAP;
  const above = rect.top - GAP;
  const up = below < height && above > below;
  const width = Math.max(rect.width, 180);
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
  list.style.left = `${left}px`;
  list.style.width = `${width}px`;
  list.style.maxHeight = `${Math.min(MAX_HEIGHT, (up ? above : below) - 8)}px`;
  list.style.top = up ? "" : `${rect.bottom + GAP}px`;
  list.style.bottom = up ? `${window.innerHeight - rect.top + GAP}px` : "";
  list.dataset.side = up ? "top" : "bottom";
}

export function Select({ value, onChange, options, placeholder = "Choisir…", label, id, disabled = false }) {
  const baseId = useId();
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];

  const show = useCallback(
    (index = selectedIndex) => {
      setActive(index >= 0 ? index : 0);
      setOpen(true);
    },
    [selectedIndex]
  );

  const hide = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const choose = (index) => {
    const option = options[index];
    if (option && !option.disabled) {
      onChange(option.value);
    }
    hide();
  };

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    if (open) {
      list.showPopover?.();
      place(triggerRef.current, list);
    } else if (list.matches?.(":popover-open")) {
      list.hidePopover();
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const reposition = (event) => {
      if (!listRef.current?.contains(event.target)) {
        place(triggerRef.current, listRef.current);
      }
    };
    const outside = (event) => {
      if (!listRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) {
        hide(false);
      }
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    document.addEventListener("pointerdown", outside, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      document.removeEventListener("pointerdown", outside, true);
    };
  }, [open, hide]);

  useEffect(() => {
    if (open && active >= 0) {
      listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
    }
  }, [open, active]);

  const step = (from, delta) => {
    for (let index = from + delta; index >= 0 && index < options.length; index += delta) {
      if (!options[index].disabled) {
        return index;
      }
    }
    return from;
  };

  const typeAhead = (key) => {
    const now = Date.now();
    const text = (now - typed.current.at < 700 ? typed.current.text : "") + key.toLowerCase();
    typed.current = { text, at: now };
    const start = open ? active : selectedIndex;
    const ordered = [...options.slice(start + 1), ...options.slice(0, start + 1)];
    const match = ordered.find((option) => !option.disabled && option.label.toLowerCase().startsWith(text));
    if (!match) {
      return;
    }
    const index = options.indexOf(match);
    if (open) {
      setActive(index);
    } else {
      onChange(match.value);
    }
  };

  const onKeyDown = (event) => {
    const { key } = event;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) {
        event.preventDefault();
        show();
      } else if (key.length === 1 && /\S/.test(key)) {
        typeAhead(key);
      }
      return;
    }
    if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      hide();
    } else if (key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => step(index, 1));
    } else if (key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => step(index, -1));
    } else if (key === "Home") {
      event.preventDefault();
      setActive(step(-1, 1));
    } else if (key === "End") {
      event.preventDefault();
      setActive(step(options.length, -1));
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      choose(active);
    } else if (key === "Tab") {
      hide(false);
    } else if (key.length === 1 && /\S/.test(key)) {
      typeAhead(key);
    }
  };

  const optionId = (index) => `${baseId}-option-${index}`;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${baseId}-list`}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        className={styles.trigger}
        data-open={open}
        disabled={disabled}
        onClick={() => (open ? hide() : show())}
        onKeyDown={onKeyDown}
      >
        {selected?.icon && <Icon name={selected.icon} size={16} />}
        <span className={selected ? styles.value : styles.placeholder}>{selected?.label ?? placeholder}</span>
        <Icon name="chevronDown" size={16} className={styles.chevron} />
      </button>
      <ul
        ref={listRef}
        id={`${baseId}-list`}
        role="listbox"
        aria-label={label}
        popover="manual"
        className={styles.list}
        data-open={open}
      >
        {options.map((option, index) => (
          <li
            key={option.value}
            id={optionId(index)}
            role="option"
            aria-selected={option.value === value}
            aria-disabled={option.disabled || undefined}
            className={styles.option}
            data-active={index === active}
            onPointerMove={() => !option.disabled && setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(index)}
          >
            {option.icon && <Icon name={option.icon} size={16} />}
            <span className={styles.optionText}>
              <span>{option.label}</span>
              {option.description && <small>{option.description}</small>}
            </span>
            {option.value === value && <Icon name="check" size={16} strokeWidth={2.2} className={styles.tick} />}
          </li>
        ))}
      </ul>
    </>
  );
}

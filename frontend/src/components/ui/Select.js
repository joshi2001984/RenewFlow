"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

function getNodeText(node) {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(getNodeText).join("");
  }
  if (isValidElement(node)) {
    return getNodeText(node.props?.children);
  }
  return "";
}

function extractOptions(children) {
  const list = [];

  function walk(nodes) {
    Children.forEach(nodes, (child) => {
      if (!child) return;
      if (Array.isArray(child)) {
        walk(child);
        return;
      }
      if (!isValidElement(child)) return;

      if (child.type === Fragment) {
        walk(child.props?.children);
        return;
      }

      if (child.type === "option") {
        const optionValue =
          child.props?.value !== undefined
            ? String(child.props.value)
            : getNodeText(child.props?.children);
        const label = getNodeText(child.props?.children) || optionValue;
        list.push({
          value: optionValue,
          label,
          disabled: Boolean(child.props?.disabled),
        });
      } else if (child.type === "optgroup") {
        walk(child.props?.children);
      }
    });
  }

  walk(children);
  return list;
}

const LEGACY_CLASS_TOKENS = new Set([
  "rounded",
  "rounded-md",
  "rounded-lg",
  "rounded-xl",
  "border",
  "border-slate-700",
  "border-slate-800",
  "bg-slate-950",
  "bg-slate-900",
  "text-white",
  "focus:border-indigo-500",
  "focus:outline-none",
]);

function extractLayoutClasses(className = "") {
  return className
    .split(/\s+/)
    .filter((token) => token && !LEGACY_CLASS_TOKENS.has(token))
    .join(" ");
}

export default function Select({
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled = false,
  searchable,
  searchPlaceholder = "Search...",
  className = "",
  placeholder = "Select...",
  children,
  "aria-label": ariaLabel,
}) {
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;

  const options = useMemo(() => extractOptions(children), [children]);
  const isSearchable =
    typeof searchable === "boolean" ? searchable : options.length >= 6;
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() =>
    defaultValue !== undefined ? String(defaultValue) : options[0]?.value || ""
  );

  const currentValue = isControlled ? String(value ?? "") : internalValue;
  const selectedIndex = options.findIndex((opt) => opt.value === currentValue);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState(null);

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const visibleOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!isSearchable || !q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q)
    );
  }, [isSearchable, options, searchQuery]);

  const computeMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const searchHeader = isSearchable ? 46 : 0;
    const estimatedHeight = Math.min(options.length * 38 + 16 + searchHeader, 290);
    const openAbove = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);

    return {
      left: Math.max(8, Math.min(rect.left, maxLeft)),
      width: rect.width,
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + 6, top: "auto" }
        : { top: rect.bottom + 6, bottom: "auto" }),
    };
  }, [isSearchable, options.length]);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setSearchQuery("");
  }, []);

  const openMenu = useCallback(() => {
    if (disabled || options.length === 0) return;
    const pos = computeMenuPosition();
    setMenuStyle(pos);
    setSearchQuery("");
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
    if (isSearchable) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
    }
  }, [disabled, options.length, computeMenuPosition, selectedIndex, isSearchable]);

  const selectOption = useCallback(
    (option) => {
      if (!option || option.disabled) return;
      if (!isControlled) {
        setInternalValue(option.value);
      }
      if (onChange) {
        onChange({
          target: {
            name: name || "",
            id: controlId,
            value: option.value,
            type: "select-one",
          },
          currentTarget: {
            name: name || "",
            id: controlId,
            value: option.value,
            type: "select-one",
          },
        });
      }
      setOpen(false);
      setSearchQuery("");
      triggerRef.current?.focus();
    },
    [controlId, isControlled, name, onChange]
  );

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(e) {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      closeMenu();
    }

    function handleScrollOrResize() {
      const pos = computeMenuPosition();
      if (pos) setMenuStyle(pos);
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open, closeMenu, computeMenuPosition]);

  function handleKeyDown(e) {
    if (disabled) return;

    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((idx) => (idx + 1) % Math.max(1, visibleOptions.length));
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex(
        (idx) =>
          (idx - 1 + Math.max(1, visibleOptions.length)) %
          Math.max(1, visibleOptions.length)
      );
      return;
    }

    if (e.key === "Enter" || (e.key === " " && e.target !== searchInputRef.current)) {
      e.preventDefault();
      const targetOption = visibleOptions[highlightedIndex];
      if (targetOption) {
        selectOption(targetOption);
      }
    }
  }

  const layoutClasses = extractLayoutClasses(className);
  const isCompact = /\btext-xs\b|\bpy-1\b|\bpy-1\.5\b/.test(layoutClasses);
  const hasWidthClass = /\bw-/.test(layoutClasses);

  return (
    <>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
        className={`group inline-flex items-center justify-between gap-2.5 rounded-xl border bg-slate-950/90 text-left text-white shadow-sm transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50 ${
          hasWidthClass ? "" : "w-full "
        }${
          open
            ? "border-indigo-500 ring-2 ring-indigo-500/20"
            : "border-slate-700/80 hover:border-slate-500 hover:bg-slate-900/80"
        } ${layoutClasses || "px-3.5 py-2.5 text-sm"}`}
      >
        <span className={`truncate ${selectedOption ? "text-slate-100" : "text-slate-400"}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 text-slate-400 transition-transform duration-150 group-hover:text-slate-200 ${
            isCompact ? "h-3.5 w-3.5" : "h-4 w-4"
          } ${open ? "rotate-180 text-indigo-400" : ""}`}
        >
          <path
            d="M5.25 7.75L10 12.25L14.75 7.75"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              left: `${menuStyle.left}px`,
              width: `${menuStyle.width}px`,
              top: menuStyle.top === "auto" ? "auto" : `${menuStyle.top}px`,
              bottom: menuStyle.bottom === "auto" ? "auto" : `${menuStyle.bottom}px`,
              zIndex: 100,
            }}
            className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-md"
          >
            {isSearchable && (
              <div className="mb-1.5 border-b border-slate-800 pb-1.5">
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setHighlightedIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
                  aria-label="Filter dropdown options"
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
            <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
              {visibleOptions.length === 0 ? (
                <div className="px-3 py-3 text-center text-xs text-slate-400">
                  No matching options
                </div>
              ) : (
                visibleOptions.map((opt, index) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={`${opt.value}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectOption(opt)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                      isCompact ? "text-xs" : "text-sm"
                    } ${
                      opt.disabled
                        ? "cursor-not-allowed text-slate-500 opacity-50"
                        : isSelected
                          ? "bg-indigo-500/20 font-medium text-indigo-200"
                          : isHighlighted
                            ? "bg-slate-800/90 text-white"
                            : "text-slate-200 hover:bg-slate-800/70"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <svg
                        viewBox="0 0 20 20"
                        fill="none"
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-indigo-400"
                      >
                        <path
                          d="M4.5 10.5L8.25 14.25L15.5 6.75"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

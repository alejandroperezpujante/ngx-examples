import {
  computed,
  contentChild,
  Directive,
  effect,
  ElementRef,
  forwardRef,
  inject,
  Injector,
  input,
  model,
  OnDestroy,
  signal,
  Signal,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ActiveDescendantKeyManager } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Subscription } from 'rxjs';
import type { ComboboxOptionDirective } from './combobox-option';


@Directive({
  selector: '[appCombobox]',
  exportAs: 'appCombobox',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ComboboxDirective),
      multi: true,
    },
  ],
})
export class ComboboxDirective<T> implements ControlValueAccessor, OnDestroy {
  readonly appCombobox = input.required<T[]>();
  readonly displayWith = input<(v: T) => string>((v: T) => String(v));
  readonly filterFn = input<((q: string, opts: T[]) => T[]) | undefined>(undefined);
  readonly compareWith = input<(a: unknown, b: unknown) => boolean>(Object.is);
  readonly allowCustomValues = input(true);
  readonly openOnFocus = input(false);

  readonly value = model<T | string | null>(null);

  readonly inputValue = signal('');
  readonly isOpen = signal(false);
  readonly activeIndex = signal(-1);
  readonly disabled = signal(false);

  readonly filteredOptions: Signal<T[]> = computed(() => {
    const query = this.inputValue();
    const opts = this.appCombobox();
    const custom = this.filterFn();
    if (custom) return custom(query, opts);
    if (!query) return opts;
    const lower = query.toLowerCase();
    const display = this.displayWith();
    return opts.filter(o => display(o).toLowerCase().includes(lower));
  });

  readonly activeOptionId: Signal<string | null> = computed(() => {
    const idx = this.activeIndex();
    if (idx < 0) return null;
    return this.#options()[idx]?.optionId ?? null;
  });

  readonly inputId: string;
  readonly listboxId: string;

  readonly #options = signal<ComboboxOptionDirective[]>([]);
  #keyManager: ActiveDescendantKeyManager<ComboboxOptionDirective>;
  #overlayRef?: OverlayRef;
  #outsideClickSub?: Subscription;
  #inputEl?: ElementRef<HTMLInputElement>;
  #onChange: (v: T | string | null) => void = () => {};
  #onTouched: () => void = () => {};

  protected readonly panelTemplate = contentChild.required<TemplateRef<unknown>>('appComboboxPanel');
  readonly #overlay = inject(Overlay);
  readonly #vcr = inject(ViewContainerRef);

  constructor() {
    const injector = inject(Injector);
    const id = crypto.randomUUID();
    this.inputId = `app-combobox-input-${id}`;
    this.listboxId = `app-combobox-listbox-${id}`;

    this.#keyManager = new ActiveDescendantKeyManager<ComboboxOptionDirective>(
      this.#options,
      injector,
    )
      .withWrap()
      .withHomeAndEnd();

    effect(() => {
      this.#options();
      this.activeIndex.set(-1);
    });
  }

  registerInput(ref: ElementRef<HTMLInputElement>): void {
    this.#inputEl = ref;
  }

  registerOption(option: ComboboxOptionDirective): void {
    this.#options.update(opts => [...opts, option]);
  }

  unregisterOption(option: ComboboxOptionDirective): void {
    this.#options.update(opts => opts.filter(o => o !== option));
  }

  setActiveItem(option: ComboboxOptionDirective): void {
    const idx = this.#options().indexOf(option);
    if (idx < 0) return;
    this.#keyManager.setActiveItem(idx);
    this.activeIndex.set(idx);
  }

  open(): void {
    if (this.isOpen() || this.disabled()) return;
    this.#attachOverlay();
    this.isOpen.set(true);
  }

  close(): void {
    if (!this.isOpen()) return;
    this.#overlayRef?.detach();
    this.isOpen.set(false);
    this.activeIndex.set(-1);
  }

  select(option: unknown): void {
    const typed = option as T;
    this.value.set(typed);
    this.inputValue.set(this.displayWith()(typed));
    this.#onChange(typed);
    this.close();
  }

  commitInput(): void {
    const query = this.inputValue();
    const display = this.displayWith();
    const exact = this.appCombobox().find(
      o => display(o).toLowerCase() === query.toLowerCase(),
    );
    if (exact !== undefined) {
      this.select(exact);
      return;
    }
    if (this.allowCustomValues()) {
      const val = query || null;
      this.value.set(val);
      this.#onChange(val);
      this.close();
    }
  }

  handleKeydown(event: KeyboardEvent): void {
    const { key, altKey } = event;

    if (!this.isOpen()) {
      if (key === 'ArrowDown') {
        event.preventDefault();
        this.open();
        if (!altKey) {
          this.#keyManager.setFirstItemActive();
          this.activeIndex.set(this.#keyManager.activeItemIndex ?? 0);
        }
      } else if (key === 'ArrowUp' && !altKey) {
        event.preventDefault();
        this.open();
        this.#keyManager.setLastItemActive();
        this.activeIndex.set(this.#keyManager.activeItemIndex ?? 0);
      } else if (key === 'Enter') {
        event.preventDefault();
        this.commitInput();
      }
      return;
    }

    if (altKey && key === 'ArrowUp') {
      event.preventDefault();
      this.close();
      return;
    }

    switch (key) {
      case 'Escape': {
        event.preventDefault();
        const selected = this.value();
        const restored =
          selected === null || selected === undefined
            ? ''
            : typeof selected === 'string'
              ? selected
              : this.displayWith()(selected);
        this.inputValue.set(restored);
        this.close();
        break;
      }
      case 'Tab':
        this.close();
        break;
      case 'Enter': {
        event.preventDefault();
        const active = this.#keyManager.activeItem;
        if (active) {
          this.select(active.appComboboxOption());
        } else {
          this.commitInput();
        }
        break;
      }
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End':
        event.preventDefault();
        this.#keyManager.onKeydown(event);
        this.activeIndex.set(this.#keyManager.activeItemIndex ?? -1);
        break;
      case 'PageDown': {
        event.preventDefault();
        const len = this.#options().length;
        if (!len) break;
        const next = Math.min((this.activeIndex() < 0 ? -1 : this.activeIndex()) + 10, len - 1);
        this.#keyManager.setActiveItem(next);
        this.activeIndex.set(next);
        break;
      }
      case 'PageUp': {
        event.preventDefault();
        if (!this.#options().length) break;
        const prev = Math.max((this.activeIndex() <= 0 ? 0 : this.activeIndex()) - 10, 0);
        this.#keyManager.setActiveItem(prev);
        this.activeIndex.set(prev);
        break;
      }
    }
  }

  handleInput(value: string): void {
    this.inputValue.set(value);
    this.activeIndex.set(-1);
    if (!this.isOpen()) this.open();
  }

  handleFocus(): void {
    if (this.openOnFocus()) this.open();
  }

  handleBlur(): void {
    this.#onTouched();
  }

  writeValue(v: T | string | null): void {
    this.value.set(v);
    if (v !== null && v !== undefined) {
      const display = typeof v === 'string' ? v : this.displayWith()(v);
      this.inputValue.set(display);
    } else {
      this.inputValue.set('');
    }
  }

  registerOnChange(fn: (v: T | string | null) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  #attachOverlay(): void {
    if (!this.#inputEl) return;

    if (!this.#overlayRef) {
      const positionStrategy = this.#overlay
        .position()
        .flexibleConnectedTo(this.#inputEl)
        .withPositions([
          { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
          { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
        ])
        .withPush(false)
        .withFlexibleDimensions(false);

      this.#overlayRef = this.#overlay.create({
        positionStrategy,
        scrollStrategy: this.#overlay.scrollStrategies.reposition(),
        hasBackdrop: false,
        width: this.#inputEl.nativeElement.offsetWidth,
      });

      this.#outsideClickSub = this.#overlayRef.outsidePointerEvents().subscribe(e => {
        if (!this.#inputEl?.nativeElement.contains(e.target as Node)) {
          this.close();
        }
      });
    } else {
      this.#overlayRef.updateSize({ width: this.#inputEl.nativeElement.offsetWidth });
    }

    const portal = new TemplatePortal(this.panelTemplate(), this.#vcr);
    this.#overlayRef.attach(portal);
  }

  ngOnDestroy(): void {
    this.#outsideClickSub?.unsubscribe();
    this.#overlayRef?.dispose();
  }
}

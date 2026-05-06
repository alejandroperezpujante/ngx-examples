import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  ComboboxDirective,
  ComboboxInputDirective,
  ComboboxListboxDirective,
  ComboboxOptionDirective,
} from './combobox';

@Component({
  selector: 'app-root',
  imports: [
    ComboboxDirective,
    ComboboxInputDirective,
    ComboboxListboxDirective,
    ComboboxOptionDirective,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly fruits = [
    'Apple',
    'Apricot',
    'Banana',
    'Blueberry',
    'Cherry',
    'Grape',
    'Mango',
    'Orange',
    'Peach',
    'Strawberry',
  ];

  readonly selected = signal<string | null>(null);
}

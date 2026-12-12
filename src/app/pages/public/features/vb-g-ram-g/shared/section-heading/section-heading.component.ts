import { Component, input } from '@angular/core';

@Component({
  selector: 'vb-section-heading',
  standalone: true,
  templateUrl: './section-heading.component.html',
  styleUrl: './section-heading.component.css'
})
export class SectionHeadingComponent {
  badge = input.required<string>();
  before = input('');
  highlight = input('');
  after = input('');
  subtitle = input('');
  align = input<'left' | 'center'>('center');
  dark = input(false);
  headingId = input('');
}

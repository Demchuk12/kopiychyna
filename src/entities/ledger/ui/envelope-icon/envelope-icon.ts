import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { VdIcon, type VdIconName } from '@vadem/ui/icon';

/** An envelope's icon on a disc of its own hue; without a hue, the app's accent. */
@Component({
  selector: 'kp-envelope-icon',
  imports: [VdIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './envelope-icon.scss',
  templateUrl: './envelope-icon.html',
  host: {
    '[style.--kp-hue]': 'hue() ?? null',
    '[attr.data-size]': 'size()',
    'aria-hidden': 'true',
  },
})
export class EnvelopeIcon {
  readonly icon = input.required<string>();
  readonly hue = input<number | null>(null);
  readonly size = input<'sm' | 'md'>('md');

  protected iconName(): VdIconName {
    return this.icon() as VdIconName;
  }
}

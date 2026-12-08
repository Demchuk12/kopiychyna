import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { apiAction } from '@shared/api';
import { injectMessages } from '@shared/i18n';
import { VdButton } from '@vadem/ui/button';
import { VdChoice } from '@vadem/ui/field';
import { VdSwitch } from '@vadem/ui/switch';
import { VdToaster } from '@vadem/ui/toast';
import { MESSAGES } from '../../i18n/messages';
import { PushDevice } from '../../model/push-device';
import { PUSH_TOPICS, type PushTopic } from '../../model/push.types';

/** Turns push notifications on or off for this device and chooses what they are about. */
@Component({
  selector: 'kp-notification-settings',
  imports: [VdButton, VdChoice, VdSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './notification-settings.scss',
  templateUrl: './notification-settings.html',
})
export class NotificationSettings {
  protected readonly t = injectMessages(MESSAGES);
  protected readonly device = inject(PushDevice);
  private readonly toaster = inject(VdToaster);
  private readonly action = apiAction();
  private readonly testing = apiAction();

  protected readonly allTopics = PUSH_TOPICS;
  protected readonly busy = this.action.busy;
  protected readonly testBusy = this.testing.busy;

  protected toggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    const on = input.checked;
    void this.action
      .run(() => (on ? this.device.enable() : this.device.disable()), {
        errorTitle: this.t().failed,
      })
      .then(() => (input.checked = this.device.state() === 'on'));
  }

  protected setTopic(topic: PushTopic, event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    void this.action.run(() => this.device.setTopic(topic, on), { errorTitle: this.t().failed });
  }

  protected test(): void {
    void this.testing.run(async () => {
      const sent = await this.device.test();
      if (sent > 0) this.toaster.success(this.t().testSent);
      else this.toaster.error(this.t().testNone);
    });
  }
}

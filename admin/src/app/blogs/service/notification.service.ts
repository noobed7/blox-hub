import {Injectable, signal} from '@angular/core';

@Injectable()
export class NotificationService {
    public successActive = false;
    public errorActive = false;
    public successMsg = '';
    public errorMsg = '';

    showSuccess(message: string): void {
        this.successMsg = message;
        this.successActive = true;
        setTimeout(() => {
            this.successActive = false;
        }, 3000);
    }

    showError(message: string): void {
        this.errorMsg = message;
        this.errorActive = true;
        setTimeout(() => {
            this.errorActive = false;
        }, 3000);
    }

    successToaster(): boolean {
        return this.successActive;
    }

    errorToaster(): boolean {
        return this.errorActive;
    }
}

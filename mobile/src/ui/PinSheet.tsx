// PIN entry like the iOS passcode screens: dots and a number pad in a sheet, checked as soon as
// the last digit is in, a shake and an error haptic when it is wrong. Ionic gives the sheet the
// Material look on Android. A hardware keyboard (iPad) works too.

import { Haptics, NotificationType } from '@capacitor/haptics';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonModal, IonTitle, IonToolbar } from '@ionic/react';
import { backspaceOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import { tr } from '../i18n';

/** Length of new PINs. PINs set by older versions may have 4–8 digits. */
export const PIN_LENGTH = 4;

type Props = {
  isOpen: boolean;
  /** Called after the sheet is gone, with the PIN if it was entered correctly / confirmed. */
  onDone(pin: string | null): void;
  /** For the iOS card presentation: the page the sheet slides over. */
  presentingElement?: HTMLElement;
} & (
  | { mode: 'verify'; check(pin: string): Promise<boolean>; length?: number }
  | { mode: 'set' }
);

export function PinSheet(props: Props) {
  const { isOpen, onDone, presentingElement, mode } = props;
  const modal = useRef<HTMLIonModalElement>(null);
  const result = useRef<string | null>(null);
  const [digits, setDigits] = useState('');
  const [first, setFirst] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [shaking, setShaking] = useState(false);
  const busy = useRef(false);

  // Verify a legacy PIN of unknown length by trying every length from 4 to 8.
  const minLen = mode === 'verify' ? (props.length ?? 4) : PIN_LENGTH;
  const maxLen = mode === 'verify' ? (props.length ?? 8) : PIN_LENGTH;

  const finish = (pin: string) => {
    result.current = pin;
    void modal.current?.dismiss();
  };

  const fail = (text: string) => {
    busy.current = true;
    setMessage(text);
    setShaking(true);
    void Haptics.notification({ type: NotificationType.Error }).catch(() => undefined);
    setTimeout(() => {
      setShaking(false);
      setDigits('');
      busy.current = false;
    }, 450);
  };

  const enter = async (next: string) => {
    setDigits(next);
    if (next.length < minLen) return;
    if (mode === 'verify') {
      busy.current = true;
      const ok = await props.check(next);
      busy.current = false;
      if (ok) finish(next);
      else if (next.length >= maxLen) fail(tr('Falsche PIN', 'Wrong PIN'));
    } else if (first === null) {
      setFirst(next);
      setMessage('');
      busy.current = true;
      setTimeout(() => {
        setDigits('');
        busy.current = false;
      }, 150);
    } else if (next === first) {
      finish(next);
    } else {
      setFirst(null);
      fail(tr('Die PINs stimmen nicht überein. Bitte noch einmal.', 'The PINs did not match. Try again.'));
    }
  };

  const press = (key: string) => {
    if (busy.current) return;
    if (key === 'del') setDigits((d) => d.slice(0, -1));
    else if (digits.length < maxLen) {
      if (!digits && first === null) setMessage('');
      void enter(digits + key);
    }
  };

  // Hardware keyboard.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const reset = () => {
    setDigits('');
    setFirst(null);
    setMessage('');
    busy.current = false;
  };

  const title = mode === 'verify' ? tr('PIN eingeben', 'Enter PIN') : tr('PIN festlegen', 'Set PIN');
  const prompt =
    mode === 'verify'
      ? tr('PIN für den Eltern-Modus eingeben', 'Enter the PIN for parent mode')
      : first === null
        ? tr('Neue PIN eingeben', 'Enter a new PIN')
        : tr('PIN wiederholen', 'Re-enter the PIN');
  const dots = Math.max(minLen, digits.length);

  return (
    <IonModal
      ref={modal}
      isOpen={isOpen}
      presentingElement={presentingElement}
      onDidDismiss={() => {
        const pin = result.current;
        result.current = null;
        reset();
        onDone(pin);
      }}
    >
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => modal.current?.dismiss()}>{tr('Abbrechen', 'Cancel')}</IonButton>
          </IonButtons>
          <IonTitle>{title}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="pin">
          <p className="pin-prompt">{prompt}</p>
          <div className={shaking ? 'pin-dots shake' : 'pin-dots'} aria-label={tr(`${digits.length} von ${dots} Ziffern`, `${digits.length} of ${dots} digits`)}>
            {Array.from({ length: dots }, (_, i) => (
              <span key={i} className={i < digits.length ? 'filled' : ''} />
            ))}
          </div>
          <p className="pin-message" role="status">
            {message}
          </p>
          <div className="pin-pad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) =>
              !k ? (
                <span key="gap" />
              ) : k === 'del' ? (
                <button key={k} type="button" className="pin-key pin-del" aria-label={tr('Löschen', 'Delete')} disabled={!digits} onClick={() => press(k)}>
                  <IonIcon icon={backspaceOutline} />
                </button>
              ) : (
                <button key={k} type="button" className="pin-key" onClick={() => press(k)}>
                  {k}
                </button>
              ),
            )}
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
}

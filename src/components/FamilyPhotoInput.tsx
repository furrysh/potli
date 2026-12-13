import {useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Overlay} from '@astryxdesign/core/Overlay';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {CameraIcon, PencilIcon, PhotoIcon, TrashIcon} from '@heroicons/react/24/outline';
import {shrinkPhoto} from '../app/photo';
import {t} from '../i18n';

/**
 * The family photo, set the way a profile picture is set in WhatsApp: a big
 * round picture with a pencil in its corner (Kshitij, 10 Dec), which offers
 * Choose from gallery, Take a photo, and Remove photo.
 */
export function FamilyPhotoInput({name, photo, onChange}: {name: string; photo?: string; onChange(photo: string | undefined): void}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  const pick = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setProblem(null);
    setBusy(true);
    try {
      onChange(await shrinkPhoto(file));
    } catch {
      setProblem(t('That picture could not be used. Try another photo.'));
    } finally {
      setBusy(false);
    }
  };
  const choose = (input: HTMLInputElement | null) => {
    setOpen(false);
    if (input) {
      input.value = '';
      input.click();
    }
  };

  return (
    <VStack gap={3} hAlign="center" width="100%">
      <Overlay
        scrim={false}
        position="bottom"
        align="end"
        content={<IconButton label={photo ? t('Change family photo') : t('Add a family photo')} variant="primary" size="lg" elevation="med" icon={<Icon icon={PencilIcon} />} isLoading={isBusy} onClick={() => setOpen(true)} />}
      >
        <Avatar src={photo} name={name || 'Family'} size={180} tooltip={false} />
      </Overlay>
      {problem && <Banner status="error" title={problem} />}
      <input ref={gallery} type="file" accept="image/*" hidden aria-label={t('Choose a photo from the gallery')} onChange={e => void pick(e.target.files)} />
      <input ref={camera} type="file" accept="image/*" capture="user" hidden aria-label={t('Take a photo')} onChange={e => void pick(e.target.files)} />
      <BottomSheet label={t('Family photo')} isOpen={isOpen} onOpenChange={setOpen} height="auto">
        <VStack gap={3}>
          <Button label={t('Choose from gallery')} size="lg" width="100%" icon={<Icon icon={PhotoIcon} />} onClick={() => choose(gallery.current)} />
          <Button label={t('Take a photo')} size="lg" width="100%" icon={<Icon icon={CameraIcon} />} onClick={() => choose(camera.current)} />
          {photo && (
            <Button
              label={t('Remove photo')}
              variant="danger-soft"
              size="lg"
              width="100%"
              icon={<Icon icon={TrashIcon} />}
              onClick={() => {
                setOpen(false);
                onChange(undefined);
              }}
            />
          )}
          <Button label={t('Cancel')} variant="ghost" size="lg" width="100%" onClick={() => setOpen(false)} />
        </VStack>
      </BottomSheet>
    </VStack>
  );
}

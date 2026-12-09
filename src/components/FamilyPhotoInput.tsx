import {useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {CameraIcon, PhotoIcon, TrashIcon} from '@heroicons/react/24/outline';
import {shrinkPhoto} from '../app/photo';

/**
 * The family photo, set the way a profile picture is set in WhatsApp: a big
 * round picture with one button under it, which offers Choose from gallery,
 * Take a photo, and Remove photo.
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
      setProblem('That picture could not be used. Try another photo.');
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
      <Avatar src={photo} name={name || 'Family'} size={128} tooltip={false} />
      <Button label={photo ? 'Change photo' : 'Add a family photo'} size="lg" icon={<Icon icon={CameraIcon} />} isLoading={isBusy} onClick={() => setOpen(true)} />
      {problem && <Banner status="error" title={problem} />}
      <input ref={gallery} type="file" accept="image/*" hidden aria-label="Choose a photo from the gallery" onChange={e => void pick(e.target.files)} />
      <input ref={camera} type="file" accept="image/*" capture="user" hidden aria-label="Take a photo" onChange={e => void pick(e.target.files)} />
      <BottomSheet label="Family photo" isOpen={isOpen} onOpenChange={setOpen} height="auto">
        <VStack gap={3}>
          <Button label="Choose from gallery" size="lg" width="100%" icon={<Icon icon={PhotoIcon} />} onClick={() => choose(gallery.current)} />
          <Button label="Take a photo" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} onClick={() => choose(camera.current)} />
          {photo && (
            <Button
              label="Remove photo"
              variant="destructive"
              size="lg"
              width="100%"
              icon={<Icon icon={TrashIcon} />}
              onClick={() => {
                setOpen(false);
                onChange(undefined);
              }}
            />
          )}
          <Button label="Cancel" variant="ghost" size="lg" width="100%" onClick={() => setOpen(false)} />
        </VStack>
      </BottomSheet>
    </VStack>
  );
}

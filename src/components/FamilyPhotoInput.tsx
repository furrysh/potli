import {useState} from 'react';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {FileInput} from '@astryxdesign/core/FileInput';
import {shrinkPhoto} from '../app/photo';

/** Pick a family photo: shown as a round picture, kept small, removable. */
export function FamilyPhotoInput({name, photo, onChange}: {name: string; photo?: string; onChange(photo: string | undefined): void}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const pick = async (f: File | File[] | null) => {
    const file = Array.isArray(f) ? f[0] : f;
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
  return (
    <VStack gap={2} width="100%">
      {photo ? (
        <HStack gap={3} vAlign="center">
          <Avatar src={photo} name={name || 'Family'} size={96} tooltip={false} />
          <Button label="Remove photo" variant="ghost" size="lg" onClick={() => onChange(undefined)} />
        </HStack>
      ) : null}
      <FileInput
        label={photo ? 'Change the family photo' : 'Family photo'}
        description="A photo everyone knows, so each phone shows it is your family."
        value={null}
        onChange={f => void pick(f)}
        accept="image/*"
        isOptional
        isLoading={isBusy}
        placeholder="Choose a photo"
        status={problem ? {type: 'error', message: problem} : undefined}
        width="100%"
      />
    </VStack>
  );
}

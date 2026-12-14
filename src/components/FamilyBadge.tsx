import {HStack} from '@astryxdesign/core/HStack';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Text} from '@astryxdesign/core/Text';
import type {FamilyProfile} from '../logic/types';
import {t} from '../i18n';

/** The family's photo and name, so everyone can see at a glance which family this is. */
export function FamilyBadge({profile, size = 60}: {profile: FamilyProfile; size?: 48 | 60 | 96}) {
  const name = profile.name || t('Our family');
  return (
    <HStack gap={3} vAlign="center">
      {profile.photo ? <Avatar src={profile.photo} name={name} size={size} tooltip={false} /> : <Avatar name={name} size={size} tooltip={false} />}
      <Text size="lg" weight="semibold">
        {name}
      </Text>
    </HStack>
  );
}

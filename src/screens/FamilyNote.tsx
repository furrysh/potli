import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {CheckCircleIcon, EnvelopeIcon} from '@heroicons/react/24/outline';
import {Screen} from '../components/Screen';
import {KindChip} from '../components/KindChip';
import {noteName} from '../components/itemMeta';
import {useToast} from '../components/useMessage';
import {useStore} from '../app/store';
import {useNav} from '../app/nav';
import {memberName} from '../app/family';
import {canChange} from '../logic/permissions';
import {buildNote, NOTE_MAX, NOTE_QUESTIONS, noteAnswers, noteOf} from '../logic/note';
import {t} from '../i18n';

function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * "If something happens to me" (Potli plan): a few lines per person for the family.
 * The person writes it (or the one who looks after someone without a phone); everyone
 * else reads it. Four fixed questions, all optional, one Save button.
 */
export function FamilyNote({memberId}: {memberId: string}) {
  const nav = useNav();
  const {items, allMembers, me: ME, saveItem, moveToBin} = useStore();
  const showToast = useToast();
  const person = allMembers.find(m => m.id === memberId);
  const note = noteOf(items, memberId);
  const mayWrite = canChange({ownerId: memberId, caretakerId: person?.caretakerId}, ME);
  const isMine = memberId === ME;
  const [saved, setSaved] = useState(() => noteAnswers(note));
  const [answers, setAnswers] = useState(saved);
  const [isSaving, setSaving] = useState(false);
  const name = memberName(memberId);
  const title = noteName(memberId);
  const badge = <KindChip icon={EnvelopeIcon} tone="purple" size={56} />;

  if (!mayWrite) {
    return (
      <Screen title={title} titleStart={badge}>
        <Text size="lg">{t('A few lines from {name} for the family, so everyone knows what to do first.', {name})}</Text>
        {note && note.facts.length > 0 ? (
          <Card padding={4}>
            <MetadataList label={{position: 'top'}}>
              {note.facts.map(([k, v]) => (
                <MetadataListItem key={k} label={t(k)}>
                  <Text size="xl" weight="semibold">{v}</Text>
                </MetadataListItem>
              ))}
            </MetadataList>
          </Card>
        ) : (
          <Card padding={4}>
            <Text size="lg">{t('{name} has not written this note yet.', {name})}</Text>
          </Card>
        )}
        <Text color="secondary" justify="center">{t('Only {n} can change or delete this.', {n: person?.caretakerId ? t('{a} or {b}', {a: name, b: memberName(person.caretakerId)}) : name})}</Text>
      </Screen>
    );
  }

  const isChanged = NOTE_QUESTIONS.some(q => (answers[q.fact] ?? '').trim() !== (saved[q.fact] ?? '').trim());
  const isEmpty = NOTE_QUESTIONS.every(q => !(answers[q.fact] ?? '').trim());

  const save = async () => {
    setSaving(true);
    try {
      if (isEmpty) {
        // Every answer cleared: the note goes to the Bin like any entry (back for 30 days).
        if (note) moveToBin(note.id);
        showToast({body: t('The note is in the Bin.')});
        nav.back();
        return;
      }
      const next = buildNote({id: newId(), ownerId: memberId, caretakerId: person?.caretakerId, answers, before: note});
      if (!(await saveItem(next))) return;
      setSaved(noteAnswers(next));
      showToast({body: t('Note saved. The family can read it now.')});
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title={title} titleStart={badge}>
      <Text size="lg">
        {isMine
          ? t('A few lines for your family, so they know what to do first. Everyone in the family can read it, and so can the person who holds your recovery sheet.')
          : t('You look after {name}, so you can write this note for them. Everyone in the family can read it.', {name})}
      </Text>
      <Card padding={4}>
        <VStack gap={4}>
          <Heading level={2}>{t('Answer what you can')}</Heading>
          {NOTE_QUESTIONS.map(q => (
            <TextInput
              key={q.fact}
              label={t(q.label)}
              description={q.description && t(q.description)}
              value={answers[q.fact] ?? ''}
              onChange={v => setAnswers(a => ({...a, [q.fact]: v.slice(0, NOTE_MAX)}))}
              size="lg"
            />
          ))}
        </VStack>
      </Card>
      <Text color="secondary">{t('Never write a PIN or password here. Save those as their own entries, where they stay hidden.')}</Text>
      <Button
        label={isEmpty && note ? t('Remove the note') : t('Save the note')}
        variant="primary"
        size="lg"
        width="100%"
        icon={<Icon icon={CheckCircleIcon} />}
        isDisabled={!isChanged || (isEmpty && !note)}
        isLoading={isSaving}
        onClick={() => void save()}
      />
    </Screen>
  );
}

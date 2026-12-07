import {canChange} from '../../logic/permissions';
import {PasswordInput} from '../../components/PasswordInput';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {List, ListItem} from '@astryxdesign/core/List';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {Avatar} from '@astryxdesign/core/Avatar';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {useToast} from '@astryxdesign/core/Toast';
import {ChevronRightIcon, CheckCircleIcon, InformationCircleIcon, PlusIcon, XMarkIcon} from '@heroicons/react/24/outline';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Screen} from '../../components/Screen';
import {useNav} from '../../app/nav';
import {useStore} from '../../app/store';
import {findDuplicate} from '../../logic/duplicates';
import type {Item, ItemType} from '../../logic/types';
import {ItemBadge, itemName, TYPE_LABEL, TypeChip} from '../../components/itemMeta';
import {memberName} from '../../app/family';
import {FORMS, toDraft, buildSecrets, type ExtraSecret, type Field} from './forms';

type Step = 'type' | 'owner' | 'identity' | 'details' | 'secret' | 'done';
const STEPS: Step[] = ['type', 'owner', 'identity', 'details', 'secret', 'done'];
const TYPES = Object.keys(TYPE_LABEL) as ItemType[];

function FieldInput({field, value, onChange}: {field: Field; value: string; onChange: (v: string) => void}) {
  if (field.kind === 'choice') {
    return (
      <Selector
        label={field.label}
        options={field.options ?? []}
        value={value || undefined}
        onChange={v => onChange(v ?? '')}
        size="lg"
        placeholder="Choose one"
        hasSearch={(field.options?.length ?? 0) > 8}
        isOptional={field.isOptional}
        description={field.description}
      />
    );
  }
  const isDigits = field.kind === 'digits' || field.kind === 'secret-pin';
  if (field.kind === 'secret-pin' || field.kind === 'secret-password') {
    return (
      <PasswordInput
        label={field.label}
        description={field.description}
        isOptional={field.isOptional}
        isNumeric={isDigits}
        value={value}
        onChange={v => onChange(isDigits ? v.replace(/\D/g, '').slice(0, field.length ?? 12) : v)}
      />
    );
  }
  return (
    <TextInput
      label={field.label}
      description={field.description}
      placeholder={field.placeholder}
      value={value}
      type={isDigits ? 'tel' : 'text'}
      onChange={v => onChange(isDigits ? v.replace(/\D/g, '').slice(0, field.length ?? 12) : v)}
      size="lg"
      isOptional={field.isOptional}
    />
  );
}

const filled = (fields: Field[], d: Record<string, string>) =>
  fields.every(f => f.isOptional || f.kind.startsWith('secret') || (d[f.key] ?? '').trim().length >= (f.length ?? 1));

/**
 * Adding is one question per screen. The identity question comes first, and
 * the duplicate check runs on it, so nobody types everything and is then told
 * it already exists. There is no "save anyway".
 */
/** Random entry id: reveals nothing about the entry or when it was made. */
function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
}

export function AddFlow() {
  const nav = useNav();
  const {items, addItem, restore, moveToBin, me: ME, members} = useStore();
  const showToast = useToast();
  const [step, setStep] = useState<Step>('type');
  const [type, setType] = useState<ItemType>('card');
  const [owner, setOwner] = useState(ME);
  const [d, setD] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Item | null>(null);
  const [extras, setExtras] = useState<ExtraSecret[]>([]);
  const setExtra = (i: number, patch: Partial<ExtraSecret>) => setExtras(xs => xs.map((x, j) => (j === i ? {...x, ...patch} : x)));

  const form = FORMS[type];
  const set = (k: string) => (v: string) => setD(x => ({...x, [k]: v}));
  const next = () => setStep(STEPS[STEPS.indexOf(step) + 1]);
  const prev = () => (step === 'type' ? nav.back() : setStep(STEPS[STEPS.indexOf(step) - 1]));
  const duplicate = step === 'identity' ? findDuplicate(toDraft(type, owner, d), items) : null;

  const save = async () => {
    const title = form.makeTitle(d) || TYPE_LABEL[type];
    const facts: Array<[string, string]> = [...form.identity, ...form.details]
      .filter(f => (d[f.key] ?? '').trim())
      .map(f => [f.factLabel ?? f.label.replace(/\?$/, ''), d[f.key]]);
    const secrets = buildSecrets(form, d, extras);
    const item: Item = {
      ...toDraft(type, owner, d),
      id: newId(),
      title,
      ownerId: owner,
      caretakerId: members.find(m => m.id === owner)?.caretakerId,
      nominee: d.nominee,
      facts: d.nominee || !['bank', 'insurance', 'demat', 'investment'].includes(type) ? facts : [...facts, ['Nominee', 'Not added']],
      secrets,
    };
    if (!(await addItem(item))) return;
    setSaved(item);
    setD({});
    setExtras([]);
    setStep('done');
    showToast({body: `${itemName(item)} saved.`, endContent: <Button label="Undo" size="sm" onClick={() => moveToBin(item.id)} />});
  };

  const stepNo = STEPS.indexOf(step) + 1;
  return (
    <Screen title="Add something">
      {step !== 'done' && <ProgressBar label={`Step ${stepNo} of 5`} value={stepNo} max={5} />}

      {step === 'type' && (
        <VStack gap={3}>
          <Heading level={2}>What do you want to save?</Heading>
          <Card padding={3}>
          <List hasDividers density="spacious">
            {TYPES.map(t => (
              <ListItem
                key={t}
                itemKey={t}
                startContent={<TypeChip type={t} />}
                label={<Text size="lg" weight="semibold">{TYPE_LABEL[t]}</Text>}
                endContent={<Icon icon={ChevronRightIcon} />}
                onClick={() => {
                  setType(t);
                  setD({});
                  next();
                }}
              />
            ))}
          </List>
          </Card>
        </VStack>
      )}

      {step === 'owner' && (
        <VStack gap={3}>
          <Heading level={2}>Whose is it?</Heading>
          <List hasDividers density="spacious">
            {members.map(m => (
              <ListItem
                key={m.id}
                itemKey={m.id}
                startContent={<Avatar name={m.name} size="lg" tooltip={false} />}
                label={<Text size="lg" weight="semibold">{m.id === ME ? `Mine (${m.name})` : m.name}</Text>}
                description={m.caretakerId ? `No phone. ${memberName(m.caretakerId)} looks after it.` : m.relation}
                endContent={<Icon icon={ChevronRightIcon} />}
                onClick={() => {
                  setOwner(m.id);
                  next();
                }}
              />
            ))}
          </List>
        </VStack>
      )}

      {step === 'identity' && (
        <VStack gap={4}>
          <Heading level={2}>{form.identityTitle}</Heading>
          {form.identity.map(f => (
            <FieldInput key={f.key} field={f} value={d[f.key] ?? ''} onChange={set(f.key)} />
          ))}
          {duplicate ? (
            <Card variant="orange" padding={4}>
              <VStack gap={3}>
                <ItemBadge item={duplicate} />
                <Heading level={3}>{itemName(duplicate)} is already saved{duplicate.inBin ? ', in the Bin' : ''}.</Heading>
                <Text>Potli keeps one copy of everything, so the whole family sees the same thing.</Text>
                {duplicate.inBin ? (
                  <Button label="Bring it back" variant="primary" size="lg" width="100%" onClick={() => { restore(duplicate.id); nav.replace({name: 'item', id: duplicate.id}); }} />
                ) : (
                  <>
                    <Button label="Open it" variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'item', id: duplicate.id})} />
                    {canChange(duplicate, ME) && (
                      <Button label="Update it" size="lg" width="100%" onClick={() => nav.replace({name: 'item', id: duplicate.id})} />
                    )}
                  </>
                )}
                <Text type="supporting" color="secondary">
                  Held jointly with someone? Add them as a holder on the saved one instead of saving it twice.
                </Text>
              </VStack>
            </Card>
          ) : (
            <Button label="Next" variant="primary" size="lg" width="100%" isDisabled={!filled(form.identity, d)} onClick={next} />
          )}
        </VStack>
      )}

      {step === 'details' && (
        <VStack gap={4}>
          <Heading level={2}>{form.detailsTitle}</Heading>
          {form.details.map(f => (
            <FieldInput key={f.key} field={f} value={d[f.key] ?? ''} onChange={set(f.key)} />
          ))}
          <Button label="Next" variant="primary" size="lg" width="100%" isDisabled={!filled(form.details, d)} onClick={next} />
        </VStack>
      )}

      {step === 'secret' && (
        <VStack gap={4}>
          <Heading level={2}>{form.secretTitle}</Heading>
          {form.secrets.map(f => (
            <FieldInput key={f.key} field={f} value={d[f.key] ?? ''} onChange={set(f.key)} />
          ))}
          {extras.map((x, i) => (
            <Card key={i} padding={4}>
              <VStack gap={3}>
                <TextInput label="What is it called?" placeholder="Cheque book PIN" value={x.label} onChange={v => setExtra(i, {label: v})} size="lg" />
                <SegmentedControl label="PIN or password" size="lg" layout="fill" value={x.kind} onChange={v => setExtra(i, {kind: v as ExtraSecret['kind'], value: ''})}>
                  <SegmentedControlItem value="pin" label="PIN (numbers)" />
                  <SegmentedControlItem value="password" label="Password" />
                </SegmentedControl>
                <PasswordInput
                  label={x.kind === 'pin' ? 'The PIN' : 'The password'}
                  isNumeric={x.kind === 'pin'}
                  value={x.value}
                  onChange={v => setExtra(i, {value: x.kind === 'pin' ? v.replace(/\D/g, '').slice(0, 12) : v})}
                />
                <Button label="Take this one out" variant="ghost" icon={<Icon icon={XMarkIcon} />} onClick={() => setExtras(xs => xs.filter((_, j) => j !== i))} />
              </VStack>
            </Card>
          ))}
          {type !== 'document' && (
            <Button
              label="Add another PIN or password"
              size="lg"
              width="100%"
              icon={<Icon icon={PlusIcon} />}
              onClick={() => setExtras(xs => [...xs, {label: '', kind: 'pin', value: ''}])}
            />
          )}
          {form.note && <Banner status="info" icon={<Icon icon={InformationCircleIcon} />} title={form.note} />}
          <Text type="supporting" color="secondary">
            Only your family can open this. Not even the makers of Potli can see it.
          </Text>
          <Button label="Save" variant="primary" size="lg" width="100%" onClick={save} />
        </VStack>
      )}

      {step === 'done' && saved && (
        <VStack gap={4} hAlign="center">
          <Icon icon={CheckCircleIcon} size="lg" color="success" />
          <Heading level={2} justify="center">
            Saved: {itemName(saved)}
          </Heading>
          <Button label="Open it" variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'item', id: saved.id})} />
          <Button label="Add another" size="lg" width="100%" onClick={() => { setSaved(null); setStep('type'); }} />
        </VStack>
      )}

      {step !== 'done' && step !== 'type' && <Button label="Previous question" variant="ghost" size="lg" onClick={prev} />}
    </Screen>
  );
}

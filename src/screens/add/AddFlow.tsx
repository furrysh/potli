import {canChange} from '../../logic/permissions';
import {PasswordInput} from '../../components/PasswordInput';
import {useEffect, useState} from 'react';
import {useDraft} from '../../app/draft';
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
import {useToast} from '../../components/useMessage';
import {ChevronRightIcon, CheckCircleIcon, InformationCircleIcon, PlusIcon, XMarkIcon} from '@heroicons/react/24/outline';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Screen} from '../../components/Screen';
import {useNav, type Category} from '../../app/nav';
import {useStore} from '../../app/store';
import {findDuplicate} from '../../logic/duplicates';
import type {Item} from '../../logic/types';
import {CATEGORY_TYPES, ItemBadge, itemName, TYPE_LABEL, TypeChip} from '../../components/itemMeta';
import {FORMS, MONTHS, shownChoice, toDraft, buildSecrets, choiceOptions, matchChoice, factLabelOf, formatDate, parseDate, daysIn, type AddableType, type DateParts, type ExtraSecret, type Field} from './forms';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {language, t, t as tr} from '../../i18n';
import {phrase} from '../../i18n/phrase';
import {purposeOf} from '../../logic/credentials';

type Step = 'type' | 'owner' | 'identity' | 'details' | 'secret' | 'done';
const STEPS: Step[] = ['type', 'owner', 'identity', 'details', 'secret', 'done'];
const TYPES = Object.keys(FORMS) as AddableType[];

function ChoiceInput({field, options, value, onChange}: {field: Field; options: string[]; value: string; onChange: (v: string) => void}) {
  const hasOther = options.includes('Other');
  // "Other" is open when chosen, or when the saved name is not in the list.
  const [isOther, setOther] = useState(hasOther && value !== '' && !options.includes(value));
  return (
    <VStack gap={3}>
      <Selector
        label={t(field.label)}
        options={options.map(o => ({value: o, label: shownChoice(o)}))}
        value={isOther ? 'Other' : value || undefined}
        onChange={v => {
          const chosen = v ?? '';
          setOther(chosen === 'Other');
          onChange(chosen === 'Other' ? '' : chosen);
        }}
        size="lg"
        placeholder={t('Choose one')}
        presentation="adaptive"
        hasSearch={options.length > 8}
        isOptional={field.isOptional}
        description={field.description && t(field.description)}
      />
      {isOther && (
        <TextInput
          label={field.otherLabel ? t(field.otherLabel) : t('Type the name')}
          description={t('Potli will offer it in the list next time.')}
          value={value}
          onChange={onChange}
          size="lg"
          autoCapitalize="words"
          hasAutoFocus
        />
      )}
    </VStack>
  );
}

type DateKind = 'month-year' | 'day-month' | 'date';

/** Dates are picked, never typed: day, month and year as big lists. */
function DateInput({field, kind, value, onChange}: {field: Field; kind: DateKind; value: string; onChange: (v: string) => void}) {
  const [parts, setParts] = useState<DateParts>(() => parseDate(kind, value));
  const now = new Date().getFullYear();
  const years = kind === 'month-year' ? Array.from({length: 21}, (_, i) => String(now + i)) : Array.from({length: 51}, (_, i) => String(now - 10 + i));
  const days = Array.from({length: daysIn(parts.month, parts.year)}, (_, i) => String(i + 1));
  const update = (patch: DateParts) => {
    const next = {...parts, ...patch};
    if (next.day && next.day > daysIn(next.month, next.year)) next.day = undefined;
    setParts(next);
    onChange(formatDate(kind, next));
  };
  const pick = (label: string, options: Array<string | {value: string; label: string}>, current: number | undefined, toPart: (v: string) => DateParts, shown?: (n: number) => string) => (
    <StackItem size="fill">
      <Selector
        label={label}
        options={options}
        value={current ? (shown ? shown(current) : String(current)) : undefined}
        onChange={v => update(v ? toPart(v) : {})}
        size="lg"
        placeholder={label}
        presentation="adaptive"
        hasSearch={options.length > 12}
      />
    </StackItem>
  );
  return (
    <VStack gap={2}>
      <Text size="lg" weight="semibold">
        {t(field.label)}
        {field.isOptional ? t(' (optional)') : ''}
      </Text>
      {field.description && <Text color="secondary">{t(field.description)}</Text>}
      <HStack gap={2} wrap="wrap">
        {kind !== 'month-year' && pick(t('Day'), days, parts.day, v => ({day: Number(v)}))}
        {pick(t('Month'), MONTHS.map(m => ({value: m, label: t(m)})), parts.month, v => ({month: MONTHS.indexOf(v) + 1}), n => MONTHS[n - 1])}
        {kind !== 'day-month' && pick(t('Year'), years, parts.year, v => ({year: Number(v)}))}
      </HStack>
    </VStack>
  );
}

function FieldInput({field, value, onChange, items}: {field: Field; value: string; onChange: (v: string) => void; items: Item[]}) {
  if (field.kind === 'month-year' || field.kind === 'day-month' || field.kind === 'date') {
    return <DateInput field={field} kind={field.kind} value={value} onChange={onChange} />;
  }
  if (field.kind === 'choice') {
    return <ChoiceInput field={field} options={choiceOptions(field, items)} value={value} onChange={onChange} />;
  }
  const isDigits = field.kind === 'digits' || field.kind === 'secret-pin';
  // A PIN, password or user ID says what it is for under its box ("To send money or add a payee").
  const help = field.description ?? (field.kind.startsWith('secret') ? purposeOf(field.key) : '');
  if (field.kind === 'secret-pin' || field.kind === 'secret-password') {
    return (
      <PasswordInput
        label={t(field.label)}
        description={help ? t(help) : undefined}
        isOptional={field.isOptional}
        isNumeric={isDigits}
        value={value}
        onChange={v => onChange(isDigits ? v.replace(/\D/g, '').slice(0, field.length ?? 12) : v)}
      />
    );
  }
  return (
    <TextInput
      label={t(field.label)}
      description={help ? t(help) : undefined}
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

interface AddDraft {
  step: Step;
  type: AddableType;
  owner: string;
  typed: Record<string, string>;
  extras: ExtraSecret[];
  opened: string[];
}

/** `category`: started from a kind's page, so only that kind's things are offered (and one kind skips the question). */
export function AddFlow({category}: {category?: Category} = {}) {
  const nav = useNav();
  const {items, addItem, restore, moveToBin, me: ME, members} = useStore();
  const showToast = useToast();
  // Unlocked again soon after locking mid-entry: carry on with what was typed.
  const draft = useDraft();
  const [kept] = useState(() => draft?.takeScreen<AddDraft>('add') ?? null);
  const choices = category ? TYPES.filter(t => CATEGORY_TYPES[category].includes(t)) : TYPES;
  const only = choices.length === 1 ? choices[0] : null;
  const [step, setStep] = useState<Step>(kept?.step ?? (only ? (members.some(m => m.caretakerId === ME) ? 'owner' : 'identity') : 'type'));
  const [type, setType] = useState<AddableType>(kept?.type ?? only ?? 'card');
  const [owner, setOwner] = useState(kept?.owner ?? ME);
  const [typed, setD] = useState<Record<string, string>>(kept?.typed ?? {});
  const d = typed;
  const [saved, setSaved] = useState<Item | null>(null);
  const [extras, setExtras] = useState<ExtraSecret[]>(kept?.extras ?? []);
  /** Secret questions opened with their "Add …" button; the first one is always shown. */
  const [opened, setOpened] = useState<string[]>(kept?.opened ?? []);
  useEffect(() => {
    draft?.putScreen('add', step === 'type' || step === 'done' ? null : ({step, type, owner, typed, extras, opened} satisfies AddDraft));
  }, [draft, step, type, owner, typed, extras, opened]);
  const setExtra = (i: number, patch: Partial<ExtraSecret>) => setExtras(xs => xs.map((x, j) => (j === i ? {...x, ...patch} : x)));

  const form = FORMS[type];
  const set = (k: string) => (v: string) => setD(x => ({...x, [k]: v}));
  // Only your own entries, or those of someone without a phone whom you look after (the rule every phone checks).
  const owners = members.filter(m => m.id === ME || m.caretakerId === ME);
  // A kind with nothing more to ask after the first question (UPI) skips that page.
  const steps = STEPS.filter(x => (x !== 'type' || !only) && (x !== 'owner' || owners.length > 1) && (x !== 'details' || form.details.length > 0));
  const next = () => setStep(steps[steps.indexOf(step) + 1]);
  const prev = () => (step === steps[0] ? nav.back() : setStep(steps[steps.indexOf(step) - 1]));
  const duplicate = step === 'identity' ? findDuplicate(toDraft(type, owner, d), items) : null;

  const save = async () => {
    // A typed "Other" name that matches the list ("sbi") is saved as the listed one ("SBI").
    const d = {...typed};
    for (const f of [...form.identity, ...form.details]) {
      if (f.kind === 'choice' && d[f.key]) d[f.key] = matchChoice(d[f.key], choiceOptions(f, items));
    }
    const title = form.makeTitle(d) || TYPE_LABEL[type];
    const facts: Array<[string, string]> = [...form.identity, ...form.details]
      .filter(f => (d[f.key] ?? '').trim())
      .map(f => [factLabelOf(f), d[f.key].trim()]);
    const secrets = buildSecrets(form, d, extras);
    const item: Item = {
      ...toDraft(type, owner, d),
      id: newId(),
      title,
      ownerId: owner,
      caretakerId: members.find(m => m.id === owner)?.caretakerId,
      nominee: d.nominee,
      facts: d.nominee || !['bank', 'insurance', 'demat', 'investment'].includes(type) ? facts : [...facts, ['Nominee', phrase('Not added')]],
      secrets,
    };
    if (!(await addItem(item))) return;
    setSaved(item);
    setD({});
    setExtras([]);
    setOpened([]);
    setStep('done');
    showToast({body: t('{name} saved.', {name: itemName(item)}), endContent: <Button label={t('Undo')} variant="primary" size="lg" onClick={() => moveToBin(item.id)} />});
  };

  const stepNo = steps.indexOf(step) + 1;
  const total = steps.length - 1;
  return (
    <Screen title={t('Add something')}>
      {step !== 'done' && <ProgressBar label={t('Step {stepNo} of {total}', {stepNo, total})} value={stepNo} max={total} />}

      {step === 'type' && (
        <VStack gap={3}>
          <Heading level={2}>{t('What do you want to save?')}</Heading>
          <Card padding={3}>
          <List density="spacious">
            {choices.map(t => (
              <ListItem
                key={t}
                itemKey={t}
                startContent={<TypeChip type={t} />}
                label={<Text size="lg" weight="semibold">{tr(TYPE_LABEL[t])}</Text>}
                endContent={<Icon icon={ChevronRightIcon} />}
                onClick={() => {
                  setType(t);
                  setOwner(ME);
                  setD({});
                  setOpened([]);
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
          <Heading level={2}>{t('Whose is it?')}</Heading>
          <List density="spacious">
            {owners.map(m => (
              <ListItem
                key={m.id}
                itemKey={m.id}
                startContent={<Avatar name={m.name} size="lg" tooltip={false} />}
                label={<Text size="lg" weight="semibold">{m.id === ME ? t('Mine ({name})', {name: m.name}) : m.name}</Text>}
                description={m.caretakerId ? t('No phone. You look after it.') : m.relation}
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
          <Heading level={2}>{t(form.identityTitle)}</Heading>
          {form.identity.map(f => (
            <FieldInput key={f.key} field={f} value={d[f.key] ?? ''} onChange={set(f.key)} items={items} />
          ))}
          {duplicate ? (
            <Card variant="orange" padding={4}>
              <VStack gap={3}>
                <ItemBadge item={duplicate} />
                <Heading level={3}>{duplicate.inBin ? t('{name} is already saved, in the Bin.', {name: itemName(duplicate)}) : t('{name} is already saved.', {name: itemName(duplicate)})}</Heading>
                <Text>{t('Potli keeps one copy of everything, so the whole family sees the same thing.')}</Text>
                {duplicate.inBin ? (
                  <Button label={t('Bring it back')} variant="primary" size="lg" width="100%" onClick={() => { restore(duplicate.id); nav.replace({name: 'item', id: duplicate.id}); }} />
                ) : (
                  <>
                    <Button label={t('Open it')} variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'item', id: duplicate.id})} />
                    {canChange(duplicate, ME) && (
                      <Button label={t('Update it')} size="lg" width="100%" onClick={() => nav.replace({name: 'item', id: duplicate.id})} />
                    )}
                  </>
                )}
                <Text type="supporting" color="secondary">
                  {t('Held jointly with someone? Add them as a holder on the saved one instead of saving it twice.')}
                </Text>
              </VStack>
            </Card>
          ) : (
            <Button label={t('Next')} variant="primary" size="lg" width="100%" isDisabled={!filled(form.identity, d)} onClick={next} />
          )}
        </VStack>
      )}

      {step === 'details' && (
        <VStack gap={4}>
          <Heading level={2}>{t(form.detailsTitle)}</Heading>
          {form.details.map(f => (
            <FieldInput key={f.key} field={f} value={d[f.key] ?? ''} onChange={set(f.key)} items={items} />
          ))}
          <Button label={t('Next')} variant="primary" size="lg" width="100%" isDisabled={!filled(form.details, d)} onClick={next} />
        </VStack>
      )}

      {step === 'secret' && (
        <VStack gap={4}>
          <Heading level={2}>{t(form.secretTitle)}</Heading>
          {form.secrets
            .filter((f, i) => i === 0 || opened.includes(f.key) || (d[f.key] ?? '') !== '')
            .map(f => (
              <FieldInput key={f.key} field={f} value={d[f.key] ?? ''} onChange={set(f.key)} items={items} />
            ))}
          {extras.map((x, i) => (
            <Card key={i} padding={4}>
              <VStack gap={3}>
                <TextInput label={t('What is it called?')} value={x.label} onChange={v => setExtra(i, {label: v})} size="lg" />
                <SegmentedControl label={t('PIN or password')} size="lg" layout="fill" value={x.kind} onChange={v => setExtra(i, {kind: v as ExtraSecret['kind'], value: ''})}>
                  <SegmentedControlItem value="pin" label={t('PIN (numbers)')} />
                  <SegmentedControlItem value="password" label={t('Password')} />
                </SegmentedControl>
                <PasswordInput
                  label={x.kind === 'pin' ? t('The PIN') : t('The password')}
                  isNumeric={x.kind === 'pin'}
                  value={x.value}
                  onChange={v => setExtra(i, {value: x.kind === 'pin' ? v.replace(/\D/g, '').slice(0, 12) : v})}
                />
                <Button label={t('Take this one out')} variant="ghost" icon={<Icon icon={XMarkIcon} />} onClick={() => setExtras(xs => xs.filter((_, j) => j !== i))} />
              </VStack>
            </Card>
          ))}
          {form.secrets
            .slice(1)
            .filter(f => !opened.includes(f.key) && (d[f.key] ?? '') === '')
            .map(f => (
              <Button key={f.key} label={language() === 'en' ? `Add ${f.label[0].toLowerCase()}${f.label.slice(1)}`.replace(/\b(pin|mpin|upi|atm|tpin|id)\b/gi, w => w.toUpperCase()) : t('Add {name}', {name: t(f.label)})} size="lg" width="100%" icon={<Icon icon={PlusIcon} />} onClick={() => setOpened(o => [...o, f.key])} />
            ))}
          {type !== 'document' && (
            <Button
              label={t('Add another PIN or password')}
              size="lg"
              width="100%"
              icon={<Icon icon={PlusIcon} />}
              onClick={() => setExtras(xs => [...xs, {label: '', kind: 'pin', value: ''}])}
            />
          )}
          {form.note && <Banner status="info" icon={<Icon icon={InformationCircleIcon} />} title={t(form.note)} />}
          <Text type="supporting" color="secondary">
            {t('Only your family can open this. Not even the makers of Potli can see it.')}
          </Text>
          <Button label={t('Save')} variant="primary" size="lg" width="100%" onClick={save} />
        </VStack>
      )}

      {step === 'done' && saved && (
        <VStack gap={4} hAlign="center">
          <Icon icon={CheckCircleIcon} size="lg" color="success" />
          <Heading level={2} justify="center">{t('Saved: {n}', {n: itemName(saved)})}
          </Heading>
          <Button label={t('Open it')} variant="primary" size="lg" width="100%" onClick={() => nav.replace({name: 'item', id: saved.id})} />
          <Button label={t('Add another')} size="lg" width="100%" onClick={() => { setSaved(null); setStep(steps[0]); }} />
        </VStack>
      )}

      {step !== 'done' && step !== steps[0] && <Button label={t('Previous question')} variant="ghost" size="lg" onClick={prev} />}
    </Screen>
  );
}

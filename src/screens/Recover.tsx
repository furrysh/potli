import {useCallback, useEffect, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {FileInput} from '@astryxdesign/core/FileInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Dialog} from '@astryxdesign/core/Dialog';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {ArrowUpTrayIcon, DocumentTextIcon, PrinterIcon, QrCodeIcon, XMarkIcon} from '@heroicons/react/24/outline';
import {SetupFrame} from '../components/SetupFrame';
import {QrScanner} from '../components/QrScanner';
import {TYPE_LABEL} from '../components/itemMeta';
import {REGISTER_TYPES} from '../logic/dueText';
import {NOTE_TITLE} from '../logic/note';
import {shownChoice} from './add/forms';
import {usePaper} from '../app/paper';
import {PaperEntry, PaperHead, PaperPages, type PaperBlock} from '../components/PaperPages';
import {cryptoReady} from '../crypto/sodium';
import type {Sealed} from '../crypto/aead';
import {cleanRecoveryCode, isRecoveryQr, readRecoveryQr} from '../crypto/recovery';
import {Drive} from '../google/drive';
import {GOOGLE} from '../google/config';
import {HeirOpenError, openHeirFiles, type HeirCopy, type HeirItem} from '../sync/heir';
import {unlockDoc} from '../docs/lock';
import {shareOrSave} from '../docs/pages';
import type {DocRef} from '../logic/types';
import {dateLocale, t} from '../i18n';

const one = (f: File | File[] | null) => (Array.isArray(f) ? f[0] : f) ?? null;

function shortDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(dateLocale(), {day: 'numeric', month: 'long', year: 'numeric'});
}

function order(a: HeirItem, b: HeirItem): number {
  // Each person's "If something happens to me" note comes first: it says what to do.
  const rank = (i: HeirItem) => (i.type === 'note' ? -1 : REGISTER_TYPES.includes(i.type) ? REGISTER_TYPES.indexOf(i.type) : REGISTER_TYPES.length);
  return rank(a) - rank(b);
}

function openProblem(e: unknown): string {
  const problem = e instanceof HeirOpenError ? e.problem : 'unreadable';
  return problem === 'wrong-code'
    ? t('This code does not open this family’s file. Check the code on the paper and try again.')
    : problem === 'no-copy'
      ? t('This file has nothing to recover yet. A family phone adds it once the sheet is printed and the phone has synced.')
      : t('Potli could not read this file. Choose the file named potli-family.');
}

/**
 * Recover a family (architecture plan, Family Recovery Sheet): someone without a
 * family phone scans the QR code on the paper. On sheets with a link
 * the phone's camera opens Potli, which downloads the family's locked link copy from
 * Google Drive and opens it with the code: no Google account, no file to find.
 * Older sheets, or when the link copy cannot be reached, still work with the code
 * typed here and the family's Potli file chosen from a Google Drive download.
 * Potli shows the register and the scanned papers, read only, and never PINs or
 * passwords (the code cannot open them). Nothing is saved on this phone: closing
 * the page forgets it all.
 */
export function Recover({onBack, start}: {onBack(): void; start?: {code: string; file?: string} | null}) {
  const [file, setFile] = useState<File | null>(null);
  const [code, setCode] = useState(start?.code ?? '');
  const [isScanning, setScanning] = useState(false);
  const [isOpening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [opened, setOpened] = useState<{copy: HeirCopy; papers: Map<string, Sealed>} | null>(null);

  // Leaving the page (or the app going to the background for good) forgets everything.
  useEffect(() => {
    const forget = () => setOpened(null);
    window.addEventListener('pagehide', forget);
    return () => window.removeEventListener('pagehide', forget);
  }, []);

  /** The sheet's link copy, straight from Google Drive. */
  const openLink = useCallback(async (clean: string, fileId: string) => {
    setOpening(true);
    setProblem(null);
    try {
      await cryptoReady();
      const text = await Drive.readPublic(fileId, GOOGLE.apiKey);
      if (!text) throw new Error('gone');
      setOpened(openHeirFiles([text], clean));
    } catch (e) {
      setProblem(
        e instanceof HeirOpenError && e.problem === 'wrong-code'
          ? openProblem(e)
          : t('Potli could not get the family’s list from the link. Check the internet and try again, or type the code and choose the family’s Potli file.'),
      );
    } finally {
      setOpening(false);
    }
  }, []);

  // Opened from the sheet's link: open the family list at once.
  const [linkFile, setLinkFile] = useState(start?.file ?? '');
  const startedLink = useRef(false);
  useEffect(() => {
    if (!start?.file || startedLink.current) return;
    startedLink.current = true;
    void openLink(start.code, start.file);
  }, [start, openLink]);

  const scanned = useCallback(
    (text: string) => {
      const read = readRecoveryQr(text);
      setCode(read?.code ?? '');
      setScanning(false);
      if (read?.file) {
        setLinkFile(read.file);
        void openLink(read.code, read.file);
      }
    },
    [openLink],
  );

  const openFile = async () => {
    const clean = cleanRecoveryCode(code);
    if (!clean) return;
    if (!file) {
      if (linkFile) void openLink(clean, linkFile);
      return;
    }
    setOpening(true);
    setProblem(null);
    try {
      await cryptoReady();
      const text = await file.text();
      setOpened(openHeirFiles([text], clean));
    } catch (e) {
      setProblem(openProblem(e));
    } finally {
      setOpening(false);
    }
  };

  if (opened)
    return (
      <Recovered
        copy={opened.copy}
        papers={opened.papers}
        onClose={() => {
          setOpened(null);
          setCode('');
          setFile(null);
          setLinkFile('');
          onBack();
        }}
      />
    );

  const canOpen = !!cleanRecoveryCode(code) && (!!file || !!linkFile);

  return (
    <SetupFrame
      title={t('Recover a family')}
      onBack={onBack}
      footer={<Button label={t('Open the family list')} variant="primary" size="lg" width="100%" isLoading={isOpening} isDisabled={!canOpen} onClick={() => void openFile()} />}
    >
      <Text size="lg">{t('For the person who takes over, with the family’s recovery sheet. You will see the family’s accounts, policies, nominees and scanned papers. Nothing is kept on this phone.')}</Text>
      {problem && <Banner status="error" title={problem} />}
      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>{t('1. The code on the recovery sheet')}</Heading>
          {isScanning ? (
            <QrScanner accept={isRecoveryQr} onCode={scanned} onClose={() => setScanning(false)} hint={t('Point the camera at the QR code on the recovery sheet.')} wrongCode={t('That is not a Potli recovery sheet.')} />
          ) : (
            <>
              <Button label={t('Scan the QR code')} variant="secondary" size="lg" width="100%" icon={<Icon icon={QrCodeIcon} />} onClick={() => setScanning(true)} />
              <TextInput label={t('Or type the code')} description={t('Capital letters and numbers. Spaces do not matter.')} value={code} onChange={setCode} size="lg" />
            </>
          )}
        </VStack>
      </Card>
      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>{t('2. Only if you typed the code: the family’s Potli file')}</Heading>
          <Text color="secondary">{t('From the family’s Google Drive download. It is called potli-family.')}</Text>
          <FileInput label={t('The family’s Potli file')} value={file} onChange={f => setFile(one(f))} placeholder={t('Choose the file')} width="100%" />
        </VStack>
      </Card>
    </SetupFrame>
  );
}

/** The family list, read only, with the scanned papers and a Print button. */
function Recovered({copy, papers, onClose}: {copy: HeirCopy; papers: Map<string, Sealed>; onClose(): void}) {
  const paper = usePaper();
  const [viewing, setViewing] = useState<{ref: DocRef; pages: string[]} | null>(null);
  const [paperProblem, setPaperProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const view = (ref: DocRef) => {
    setPaperProblem(null);
    setSaved(false);
    const sealed = papers.get(ref.id);
    if (!sealed) return setPaperProblem(t('{name} is not in this file. The family phone may not have sent it to Google Drive.', {name: ref.name}));
    try {
      setViewing({ref, pages: unlockDoc(ref, sealed)});
    } catch {
      setPaperProblem(t('Potli could not open {name}.', {name: ref.name}));
    }
  };

  const known = new Set(copy.people.map(p => p.id));
  const people = [...copy.people, ...(copy.items.some(i => !known.has(i.ownerId)) ? [{id: '', name: t('Others'), relation: ''}] : [])];

  const groups = people
    .map(p => ({person: p, items: copy.items.filter(i => (p.id ? i.ownerId === p.id : !known.has(i.ownerId))).sort(order)}))
    .filter(g => g.items.length > 0);
  const about = (p: (typeof people)[number]) =>
    'caretaker' in p && p.caretaker ? t('No phone. {n} helps.', {n: p.caretaker}) : p.relation;

  // While printing, the paper gets only the list, on A4 sheets. Each person's name
  // stays on the same sheet as their first entry.
  if (paper.isPaper) {
    const title = copy.family || t('Family list');
    const lines = copy.updatedAt ? [t('Last updated by a family phone on {date}.', {date: shortDate(copy.updatedAt)})] : [];
    const blocks: PaperBlock[] = [
      {key: 'about', node: <Text size="lg">{t('Potli helps the family find what exists. It does not make anyone a legal heir: banks, depositories and insurers pay out through nominees and succession papers.')}</Text>},
      ...groups.flatMap(({person: p, items}) =>
        items.map((i, n) => {
          const entry = (
            <PaperEntry
              title={i.type === 'note' ? t(NOTE_TITLE) : i.title}
              kind={i.type !== 'note' && TYPE_LABEL[i.type] ? t(TYPE_LABEL[i.type]) : undefined}
              facts={i.facts.map(([k, v]): [string, string] => [t(k), shownChoice(v)])}
            >
              {i.docs?.length ? <Text size="lg">{t('Scanned papers: {names}', {names: i.docs.map(d => d.name).join(', ')})}</Text> : null}
            </PaperEntry>
          );
          return {
            key: i.id,
            node:
              n === 0 ? (
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={2}>{p.name}</Heading>
                    {about(p) && <Text size="lg" color="secondary">{about(p)}</Text>}
                  </VStack>
                  {entry}
                </VStack>
              ) : (
                entry
              ),
          };
        }),
      ),
    ];
    return <PaperPages head={(page, pages) => <PaperHead title={title} lines={lines} page={page} pages={pages} />} blocks={blocks} />;
  }

  return (
    <SetupFrame
      title={copy.family || t('Family list')}
      footer={
        <>
          <Button label={t('Print the family list')} variant="primary" size="lg" width="100%" icon={<Icon icon={PrinterIcon} />} onClick={paper.print} />
          <Button label={t('Close and forget')} size="lg" width="100%" onClick={onClose} />
        </>
      }
    >
      {copy.updatedAt && <Text size="lg" color="secondary">{t('Last updated by a family phone on {date}.', {date: shortDate(copy.updatedAt)})}</Text>}
      <Text size="lg">{t('Potli helps the family find what exists. It does not make anyone a legal heir: banks, depositories and insurers pay out through nominees and succession papers.')}</Text>
      <Banner status="info" title={t('Read only. PINs and passwords are never here. Nothing is kept on this phone.')} />
      {paperProblem && <Banner status="error" title={paperProblem} />}
      {groups.map(({person: p, items: theirs}) => {
        return (
          <VStack key={p.id || 'others'} gap={3}>
            <VStack gap={1}>
              <Heading level={2}>{p.name}</Heading>
              {about(p) && <Text size="lg" color="secondary">{about(p)}</Text>}
            </VStack>
            {theirs.map(i => (
              <Card key={i.id} padding={4}>
                <VStack gap={3}>
                  <VStack gap={1}>
                    <Heading level={3}>{i.type === 'note' ? t(NOTE_TITLE) : i.title}</Heading>
                    {i.type !== 'note' && TYPE_LABEL[i.type] && <Text size="lg" color="secondary">{t(TYPE_LABEL[i.type])}</Text>}
                  </VStack>
                  {i.facts.length > 0 && (
                    <MetadataList label={{position: 'top'}}>
                      {i.facts.map(([k, v]) => (
                        <MetadataListItem key={k} label={t(k)}>
                          <Text size="xl" weight="semibold">{shownChoice(v)}</Text>
                        </MetadataListItem>
                      ))}
                    </MetadataList>
                  )}
                  {i.docs?.map(d => <Button key={d.id} label={t('Open {name}', {name: d.name})} size="lg" width="100%" icon={<Icon icon={DocumentTextIcon} />} onClick={() => view(d)} />)}
                </VStack>
              </Card>
            ))}
          </VStack>
        );
      })}
      {viewing && (
        <Dialog isOpen variant="fullscreen" purpose="info" padding={5} onOpenChange={o => !o && setViewing(null)} aria-label={viewing.ref.name}>
          <VStack gap={4}>
            <HStack gap={3} vAlign="center">
              <Button label={t('Close')} size="lg" icon={<Icon icon={XMarkIcon} />} onClick={() => setViewing(null)} />
              <VStack gap={0}>
                <Heading level={2}>{viewing.ref.name}</Heading>
                {viewing.pages.length > 1 && <Text color="secondary">{t('{n} pages', {n: viewing.pages.length})}</Text>}
              </VStack>
            </HStack>
            <Button
              label={t('Share or save')}
              size="lg"
              width="100%"
              icon={<Icon icon={ArrowUpTrayIcon} />}
              onClick={() => void shareOrSave(viewing.pages, viewing.ref.name).then(r => setSaved(r === 'saved'))}
            />
            {saved && <Banner status="info" title={t('{name} is saved in Downloads. That copy is not locked: keep it safe.', {name: viewing.ref.name})} />}
            {viewing.pages.map((pg, n) => (
              <img key={n} src={pg} alt={t('Page {n} of {length}', {n: n + 1, length: viewing.pages.length})} width="100%" style={{borderRadius: 'var(--radius-inner)', background: 'var(--color-background-surface)'}} />
            ))}
          </VStack>
        </Dialog>
      )}
    </SetupFrame>
  );
}

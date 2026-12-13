import {useMemo, useState} from 'react';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {FileInput} from '@astryxdesign/core/FileInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {ArrowUpTrayIcon, CameraIcon, TrashIcon, XMarkIcon} from '@heroicons/react/24/outline';
import {Dialog} from '@astryxdesign/core/Dialog';
import {useSync} from '../app/sync';
import {PaperScanner, type KeptPage} from './PaperScanner';
import {useStore} from '../app/store';
import {canChange} from '../logic/permissions';
import type {DocRef, Item} from '../logic/types';
import {MAX_PAGES} from '../docs/lock';
import {pageBytes, safeThumb, shareOrSave, thumbnail} from '../docs/pages';
import {useToast} from '@astryxdesign/core/Toast';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {t} from '../i18n';

const one = (f: File | File[] | null) => (Array.isArray(f) ? f[0] : f) ?? null;
const mb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const today = () => new Date().toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});

type Draft = {source: 'scan' | 'pdf'; name: string; pages: Array<{page: string}>; note?: string};

/** Papers and PDFs kept with an entry: scan, shrink a PDF, open, remove. */
export function Documents({item}: {item: Item}) {
  const sync = useSync();
  const {me, saveItem} = useStore();
  const docs = useMemo(() => item.docs ?? [], [item.docs]);
  const mayChange = canChange(item, me) && !item.inBin;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ref: DocRef; pages: string[]} | null>(null);
  const showToast = useToast();
  const [removing, setRemoving] = useState<DocRef | null>(null);
  const [fetchProblem, setFetchProblem] = useState<{ref: DocRef; why: 'needs-google' | 'missing'} | null>(null);

  const [isCamera, setCamera] = useState(false);
  const addScans = (pages: KeptPage[]) => {
    setProblem(null);
    setCamera(false);
    if (pages.length) setDraft(d => ({source: 'scan', name: d?.name ?? t('Scan {date}', {date: today()}), pages: [...(d?.pages ?? []), ...pages].slice(0, MAX_PAGES)}));
  };

  const addPdf = async (f: File | null) => {
    if (!f) return;
    setProblem(null);
    setBusy(t('Opening the PDF…'));
    try {
      const {shrinkPdf} = await import('../docs/pdf');
      const r = await shrinkPdf(f, (n, total) => setBusy(t('Making it smaller: page {n} of {total}…', {n, total})));
      setDraft({
        source: 'pdf',
        name: f.name.replace(/\.pdf$/i, '').slice(0, 60) || 'Document',
        pages: r.pages.map(page => ({page})),
        note: t('Was {before}, now {after}.', {before: mb(r.before), after: mb(r.after)}) + (r.skipped ? ' ' + t('Only the first {n} pages are kept.', {n: MAX_PAGES}) : ''),
      });
    } catch {
      setProblem(t('That PDF could not be opened. If it has a password, remove it first.'));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!draft) return;
    setBusy(t('Locking the document…'));
    try {
      const pages = draft.pages.map(p => p.page);
      const thumb = await thumbnail(pages[0]).catch(() => '');
      const locked = await sync.lockPages(draft.name, pages);
      const ref = thumb ? {...locked, thumb} : locked;
      if (await saveItem({...item, docs: [...docs, ref]})) {
        setDraft(null);
        void sync.syncNow(false);
      } else await sync.dropDoc(ref.id);
    } catch {
      setProblem(t('Potli could not save that document. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const open = async (ref: DocRef, interactive = false) => {
    setFetchProblem(null);
    setBusy('Opening…');
    const r = await sync.openDoc(ref, item.id, interactive);
    setBusy(null);
    if (Array.isArray(r)) {
      setViewing({ref, pages: r});
      // Older documents get their small picture the first time they are opened; the owner's phone keeps it in the entry.
      if (!safeThumb(ref.thumb) && !madeThumbs.has(ref.id)) {
        const thumb = await thumbnail(r[0]).catch(() => '');
        if (thumb) {
          madeThumbs.set(ref.id, thumb);
          if (mayChange) void saveItem({...item, docs: docs.map(d => (d.id === ref.id ? {...d, thumb} : d))});
        }
      }
    } else setFetchProblem({ref, why: r});
  };

  // Every delete in Potli is a swipe to the left (Kshitij, 10 Dec); the dialog then asks.
  // A new id closes a row left open after the question is answered.
  const [swipeRound, setSwipeRound] = useState(0);
  const swipe = useMemo(
    () => createSwipe({trailing: [{id: `remove-${swipeRound}`, label: 'Remove', icon: <Icon icon={TrashIcon} />, variant: 'destructive', onActivate: ({itemKey}) => setRemoving(docs.find(d => d.id === itemKey) ?? null)}]}),
    [docs, swipeRound],
  );
  const stopRemoving = () => {
    setRemoving(null);
    setSwipeRound(n => n + 1);
  };

  const remove = async (ref: DocRef) => {
    stopRemoving();
    if (await saveItem({...item, docs: docs.filter(d => d.id !== ref.id)})) await sync.dropDoc(ref.id);
  };

  // A document opens on a screen of its own, with one Close where Back always is.
  const viewer = viewing && (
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
          onClick={() =>
            void shareOrSave(viewing.pages, viewing.ref.name).then(r => {
              if (r === 'saved') showToast({body: t('{name} is saved in Downloads. That copy is not locked: keep it safe.', {name: viewing.ref.name})});
            })
          }
        />
        {viewing.pages.map((p, i) => (
          <img key={i} src={p} alt={t('Page {n} of {length}', {n: i + 1, length: viewing.pages.length})} width="100%" style={{borderRadius: 'var(--radius-inner)', background: 'var(--color-background-surface)'}} />
        ))}
      </VStack>
    </Dialog>
  );

  return (
    <VStack gap={3}>
      {viewer}
      <Heading level={3}>{t('Papers and documents')}</Heading>
      {sync.docs === 'needs-pick' && <Banner status="info" title={t('Documents need one more step on this phone')} description={t('Press Allow on the Home screen, then select the Potli file once.')} />}
      {docs.length > 0 && (
        <Card padding={3}>
          <List density="spacious">
            {docs.map(d => (
              <ListItem
                key={d.id}
                itemKey={d.id}
                swipe={mayChange ? swipe : undefined}
                label={<Text size="lg" weight="semibold">{d.name}</Text>}
                description={`${d.pages === 1 ? t('1 page') : t('{n} pages', {n: d.pages})} · ${mb(d.bytes)}`}
                endContent={<DocThumb doc={d} />}
                onClick={() => void open(d)}
              />
            ))}
          </List>
          <Text type="supporting" color="secondary">{mayChange ? t('Tap a document to open it. Swipe it to the left to remove it.') : t('Tap a document to open it.')}</Text>
        </Card>
      )}
      {fetchProblem?.why === 'needs-google' && (
        <Banner
          status="info"
          title={t('This document is in Google Drive')}
          description={t('Potli opens Google, then comes back here and asks for your fingerprint.')}
          endContent={sync.docs === 'ready' ? <Button label={t('Get it')} onClick={() => void open(fetchProblem.ref, true)} /> : undefined}
        />
      )}
      {fetchProblem?.why === 'missing' && <Banner status="warning" title={t('This document has not reached Google Drive yet')} description={t('The phone that added it sends it at its next update. Try again later.')} />}
      {isCamera && <PaperScanner already={draft?.source === 'scan' ? draft.pages.length : 0} max={MAX_PAGES} onDone={addScans} onClose={() => setCamera(false)} />}
      {problem && <Banner status="error" title={problem} />}
      {busy && <Text color="secondary">{busy}</Text>}

      {mayChange && draft && (
        <Card padding={3}>
          <VStack gap={3}>
            <Heading level={3}>{draft.source === 'scan' ? draft.pages.length === 1 ? t('Scanned 1 page') : t('Scanned {n} pages', {n: draft.pages.length}) : t('PDF made smaller')}</Heading>
            {draft.note && <Text color="secondary">{draft.note}</Text>}
            {draft.pages.map((p, i) => (
              <VStack key={i} gap={2}>
                <img src={p.page} alt={t('Page {n}', {n: i + 1})} width="100%" style={{borderRadius: 'var(--radius-inner)'}} />
                {draft.pages.length > 1 && (
                  <Button label={t('Remove page {n}', {n: i + 1})} size="lg" width="100%" onClick={() => setDraft(d => d && {...d, pages: d.pages.filter((_, j) => j !== i)})} />
                )}
              </VStack>
            ))}
            {draft.source === 'scan' && draft.pages.length < MAX_PAGES && (
              <Button label={t('Scan more pages')} size="lg" width="100%" icon={<Icon icon={CameraIcon} />} onClick={() => setCamera(true)} />
            )}
            <TextInput label={t('Name of this document')} value={draft.name} onChange={v => setDraft(d => d && {...d, name: v})} size="lg" />
            <Text type="supporting" color="secondary">{t('About {n}, locked before it leaves this phone.', {n: mb(draft.pages.reduce((s, p) => s + pageBytes(p.page), 0))})}</Text>
            <Button label={t('Save document')} variant="primary" size="lg" width="100%" isLoading={!!busy} isDisabled={!draft.name.trim() || !draft.pages.length} onClick={() => void save()} />
            <Button label={draft.source === 'scan' ? t('Throw away this scan') : t('Throw away this PDF')} variant="destructive" size="lg" width="100%" isDisabled={!!busy} onClick={() => setDraft(null)} />
          </VStack>
        </Card>
      )}

      {mayChange && !draft && (
        <Card padding={3}>
          <VStack gap={3}>
            <VStack gap={1}>
              <Button label={t('Scan a paper')} variant="primary" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} onClick={() => setCamera(true)} />
              <Text type="supporting" color="secondary">{t('Opens the camera full screen. Potli finds the paper and straightens it.')}</Text>
            </VStack>
            <FileInput
              label={t('Add a PDF')}
              description={t('Potli makes it much smaller before keeping it.')}
              value={null}
              onChange={f => void addPdf(one(f))}
              accept="application/pdf"
              placeholder={t('Choose a PDF')}
              width="100%"
              isLoading={!!busy}
            />
            <Text type="supporting" color="secondary">{t('Pages are locked on this phone. Google never sees them.')}</Text>
          </VStack>
        </Card>
      )}

      {removing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && stopRemoving()}
          title={t('Remove {name}?', {name: removing.name})}
          description={t('It is removed from every family phone and from Google Drive.')}
          actionLabel={t('Remove')}
          cancelLabel={t('Keep it')}
          onAction={() => void remove(removing)}
        />
      )}
    </VStack>
  );
}

/** Pictures of older documents made on this phone this session, once opened. */
const madeThumbs = new Map<string, string>();

/**
 * The first page, small, so a document is recognised at a glance. Older
 * documents have no picture until they are opened once: a page-shaped
 * placeholder stands in.
 */
function DocThumb({doc}: {doc: DocRef}) {
  const src = safeThumb(doc.thumb) ?? madeThumbs.get(doc.id) ?? null;
  return src ? (
    <img src={src} alt="" width={56} height={72} style={{objectFit: 'cover', borderRadius: 'var(--radius-inner)', border: '1px solid var(--color-border)', background: 'var(--color-background-surface)'}} />
  ) : (
    <Skeleton width={56} height={72} radius={2} />
  );
}

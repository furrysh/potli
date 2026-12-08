import {useState} from 'react';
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
import {CameraIcon, DocumentTextIcon} from '@heroicons/react/24/outline';
import {useSync} from '../app/sync';
import {CameraShot} from './CameraShot';
import {useStore} from '../app/store';
import {canChange} from '../logic/permissions';
import type {DocRef, Item} from '../logic/types';
import {MAX_PAGES} from '../docs/lock';
import {pageBytes} from '../docs/pages';

const one = (f: File | File[] | null) => (Array.isArray(f) ? f[0] : f) ?? null;
const mb = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const today = () => new Date().toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});

type Draft = {source: 'scan' | 'pdf'; name: string; pages: Array<{page: string; whole?: string; straightened?: boolean; useWhole?: boolean}>; note?: string};

/** Papers and PDFs kept with an entry: scan, shrink a PDF, open, remove. */
export function Documents({item}: {item: Item}) {
  const sync = useSync();
  const {me, saveItem} = useStore();
  const docs = item.docs ?? [];
  const mayChange = canChange(item, me) && !item.inBin;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ref: DocRef; pages: string[]} | null>(null);
  const [removing, setRemoving] = useState<DocRef | null>(null);
  const [fetchProblem, setFetchProblem] = useState<{ref: DocRef; why: 'needs-google' | 'missing'} | null>(null);

  const [isCamera, setCamera] = useState(false);
  const addPhoto = async (f: HTMLCanvasElement | null) => {
    if (!f) return;
    setProblem(null);
    setBusy('Straightening the page…');
    try {
      const {scanPhoto} = await import('../docs/scan');
      const p = await scanPhoto(f);
      setDraft(d => ({source: 'scan', name: d?.name ?? `Scan ${today()}`, pages: [...(d?.pages ?? []), p].slice(0, MAX_PAGES)}));
      setCamera(false);
    } catch {
      setProblem('That photo could not be used. Try again in good light, with the whole paper in view.');
    } finally {
      setBusy(null);
    }
  };

  const addPdf = async (f: File | null) => {
    if (!f) return;
    setProblem(null);
    setBusy('Opening the PDF…');
    try {
      const {shrinkPdf} = await import('../docs/pdf');
      const r = await shrinkPdf(f, (n, total) => setBusy(`Making it smaller: page ${n} of ${total}…`));
      setDraft({
        source: 'pdf',
        name: f.name.replace(/\.pdf$/i, '').slice(0, 60) || 'Document',
        pages: r.pages.map(page => ({page})),
        note: `Was ${mb(r.before)}, now ${mb(r.after)}.${r.skipped ? ` Only the first ${MAX_PAGES} pages are kept.` : ''}`,
      });
    } catch {
      setProblem('That PDF could not be opened. If it has a password, remove it first.');
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!draft) return;
    setBusy('Locking the document…');
    try {
      const pages = draft.pages.map(p => (p.useWhole && p.whole ? p.whole : p.page));
      const ref = await sync.lockPages(draft.name, pages);
      if (await saveItem({...item, docs: [...docs, ref]})) {
        setDraft(null);
        void sync.syncNow(false);
      } else await sync.dropDoc(ref.id);
    } catch {
      setProblem('Potli could not save that document. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const open = async (ref: DocRef, interactive = false) => {
    setFetchProblem(null);
    setBusy('Opening…');
    const r = await sync.openDoc(ref, item.id, interactive);
    setBusy(null);
    if (Array.isArray(r)) setViewing({ref, pages: r});
    else setFetchProblem({ref, why: r});
  };

  const remove = async (ref: DocRef) => {
    setRemoving(null);
    if (await saveItem({...item, docs: docs.filter(d => d.id !== ref.id)})) await sync.dropDoc(ref.id);
  };

  if (viewing)
    return (
      <Card padding={3}>
        <VStack gap={3}>
          <HStack gap={2} vAlign="center" hAlign="between">
            <Heading level={3}>{viewing.ref.name}</Heading>
            <Button label="Close" size="lg" onClick={() => setViewing(null)} />
          </HStack>
          {viewing.pages.map((p, i) => (
            <img key={i} src={p} alt={`Page ${i + 1} of ${viewing.pages.length}`} width="100%" style={{borderRadius: 'var(--radius-inner)', background: 'var(--color-background-surface)'}} />
          ))}
          <Button label="Close" size="lg" width="100%" onClick={() => setViewing(null)} />
        </VStack>
      </Card>
    );

  return (
    <VStack gap={3}>
      <Heading level={3}>Papers and documents</Heading>
      {sync.docs === 'needs-pick' && <Banner status="info" title="Documents need one more step on this phone" description="Settings, then Documents, then Allow documents on this phone." />}
      {docs.length > 0 && (
        <Card padding={3}>
          <List hasDividers density="spacious">
            {docs.map(d => (
              <ListItem
                key={d.id}
                itemKey={d.id}
                startContent={<Icon icon={DocumentTextIcon} />}
                label={<Text size="lg" weight="semibold">{d.name}</Text>}
                description={
                  <VStack gap={2} hAlign="start">
                    <Text type="supporting" color="secondary">
                      {d.pages} {d.pages === 1 ? 'page' : 'pages'} · {mb(d.bytes)}
                    </Text>
                    <HStack gap={2}>
                      <Button label="Open" size="lg" isLoading={busy === 'Opening…'} onClick={() => void open(d)} />
                      {mayChange && <Button label="Remove" variant="ghost" size="lg" onClick={() => setRemoving(d)} />}
                    </HStack>
                  </VStack>
                }
              />
            ))}
          </List>
        </Card>
      )}
      {fetchProblem?.why === 'needs-google' && (
        <Banner
          status="info"
          title="This document is in Google Drive"
          description="Potli opens Google, then comes back here and asks for your fingerprint."
          endContent={sync.docs === 'ready' ? <Button label="Get it" onClick={() => void open(fetchProblem.ref, true)} /> : undefined}
        />
      )}
      {fetchProblem?.why === 'missing' && <Banner status="warning" title="This document has not reached Google Drive yet" description="The phone that added it sends it at its next update. Try again later." />}
      {problem && <Banner status="error" title={problem} />}
      {busy && busy !== 'Opening…' && <Text color="secondary">{busy}</Text>}

      {mayChange && draft && (
        <Card padding={3}>
          <VStack gap={3}>
            <Heading level={3}>{draft.source === 'scan' ? `Scanned ${draft.pages.length} ${draft.pages.length === 1 ? 'page' : 'pages'}` : 'PDF made smaller'}</Heading>
            {draft.note && <Text color="secondary">{draft.note}</Text>}
            {draft.pages.map((p, i) => (
              <VStack key={i} gap={2}>
                <img src={p.useWhole && p.whole ? p.whole : p.page} alt={`Page ${i + 1}`} width="100%" style={{borderRadius: 'var(--radius-inner)'}} />
                {draft.source === 'scan' && !p.straightened && <Text type="supporting" color="secondary">Potli could not find the paper's edges, so it kept the whole photo.</Text>}
                {draft.source === 'scan' && p.straightened && (
                  <Button
                    label={p.useWhole ? 'Use the straightened page' : 'Use the whole photo instead'}
                    variant="ghost"
                    size="lg"
                    onClick={() => setDraft(d => d && {...d, pages: d.pages.map((x, j) => (j === i ? {...x, useWhole: !x.useWhole} : x))})}
                  />
                )}
                {draft.pages.length > 1 && (
                  <Button label={`Take out page ${i + 1}`} variant="ghost" size="lg" onClick={() => setDraft(d => d && {...d, pages: d.pages.filter((_, j) => j !== i)})} />
                )}
              </VStack>
            ))}
            {draft.source === 'scan' && draft.pages.length < MAX_PAGES &&
              (isCamera ? (
                <CameraShot onShot={c => void addPhoto(c)} onClose={() => setCamera(false)} isBusy={!!busy} />
              ) : (
                <Button label="Scan another page" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} onClick={() => setCamera(true)} />
              ))}
            <TextInput label="Name of this document" value={draft.name} onChange={v => setDraft(d => d && {...d, name: v})} size="lg" />
            <Text type="supporting" color="secondary">About {mb(draft.pages.reduce((s, p) => s + pageBytes(p.useWhole && p.whole ? p.whole : p.page), 0))}, locked before it leaves this phone.</Text>
            <Button label="Save document" variant="primary" size="lg" width="100%" isLoading={!!busy} isDisabled={!draft.name.trim() || !draft.pages.length} onClick={() => void save()} />
            <Button label="Cancel" variant="ghost" size="lg" width="100%" onClick={() => setDraft(null)} />
          </VStack>
        </Card>
      )}

      {mayChange && !draft && (
        <Card padding={3}>
          <VStack gap={3}>
            {isCamera ? (
              <CameraShot onShot={c => void addPhoto(c)} onClose={() => setCamera(false)} isBusy={!!busy} />
            ) : (
              <VStack gap={1}>
                <Button label="Scan a paper" variant="primary" size="lg" width="100%" icon={<Icon icon={CameraIcon} />} onClick={() => setCamera(true)} />
                <Text type="supporting" color="secondary">Opens the camera. Potli straightens the page and makes it easy to read.</Text>
              </VStack>
            )}
            <FileInput
              label="Add a PDF"
              description="Potli makes it much smaller before keeping it."
              value={null}
              onChange={f => void addPdf(one(f))}
              accept="application/pdf"
              placeholder="Choose a PDF"
              width="100%"
              isLoading={!!busy}
            />
            <Text type="supporting" color="secondary">Pages are locked on this phone. Google never sees them.</Text>
          </VStack>
        </Card>
      )}

      {removing && (
        <AlertDialog
          isOpen
          onOpenChange={o => !o && setRemoving(null)}
          title={`Remove ${removing.name}?`}
          description="It is removed from every family phone and from Google Drive."
          actionLabel="Remove"
          cancelLabel="Keep it"
          onAction={() => void remove(removing)}
        />
      )}
    </VStack>
  );
}

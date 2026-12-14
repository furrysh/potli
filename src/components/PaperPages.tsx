import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {t} from '../i18n';
import {PAPER_PAGE_PX, PAPER_WIDTH, pagesFor} from '../app/paper';

export type PaperBlock = {key: string; node: ReactNode};

function heightOf(el: Element | null): number {
  return el ? el.getBoundingClientRect().height : 0;
}

/**
 * A printout laid out on A4 sheets: the same heading (with the page number) on every
 * sheet, then whole entries. Shown only while printing (app/paper.ts).
 */
export function PaperPages({head, blocks}: {head: (page: number, pages: number) => ReactNode; blocks: PaperBlock[]}) {
  const ref = useRef<HTMLElement>(null);
  const [pages, setPages] = useState<number[][] | null>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (pages || !root) return;
    const gap = parseFloat(getComputedStyle(root).rowGap) || 0;
    const headPx = heightOf(root.querySelector('[data-paper-head]'));
    const sizes = [...root.querySelectorAll('[data-paper-block]')].map(heightOf);
    setPages(pagesFor(headPx, sizes, gap));
  }, [pages]);

  if (!pages) {
    // First the whole list in one column at paper width, to measure each entry.
    return (
      <VStack ref={ref} gap={5} width={PAPER_WIDTH}>
        <VStack data-paper-head="">{head(1, 1)}</VStack>
        {blocks.map(b => (
          <VStack key={b.key} data-paper-block="">
            {b.node}
          </VStack>
        ))}
      </VStack>
    );
  }
  return (
    <VStack gap={0}>
      {pages.map((page, n) => (
        <VStack key={n} data-paper-page="" gap={5} width={PAPER_WIDTH}>
          <VStack>{head(n + 1, pages.length)}</VStack>
          {page.map(i => (
            <VStack key={blocks[i].key} data-paper-keep="">
              {blocks[i].node}
            </VStack>
          ))}
        </VStack>
      ))}
    </VStack>
  );
}

/**
 * A printout that must stay on one A4 sheet (the recovery sheet). If the family's
 * language makes it a little taller than the sheet, it is scaled down to fit, which
 * Kshitij allowed for this sheet only (14 Dec); the family lists never shrink.
 */
export function PaperOnePage({children}: {children: ReactNode}) {
  const ref = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (zoom !== null || !ref.current) return;
    const h = heightOf(ref.current);
    setZoom(h > PAPER_PAGE_PX ? PAPER_PAGE_PX / h : 1);
  }, [zoom]);
  return (
    <VStack ref={ref} data-paper-page="" gap={4} width={PAPER_WIDTH} style={zoom && zoom < 1 ? {zoom} : undefined}>
      {children}
    </VStack>
  );
}

/**
 * One account, policy or paper as printed: its name and kind, then its details two
 * to a row in large type. Kept whole on one sheet by PaperPages.
 */
export function PaperEntry({title, kind, facts, children}: {title: string; kind?: string; facts: [label: string, value: string][]; children?: ReactNode}) {
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={2}>{title}</Heading>
          {kind && <Text size="lg" color="secondary">{kind}</Text>}
        </VStack>
        {facts.length > 0 && (
          <Grid columns={2} columnGap={5} rowGap={3}>
            {facts.map(([label, value]) => (
              <VStack key={label} gap={0.5}>
                <Text size="lg" color="secondary">{label}</Text>
                <Text size="xl" weight="semibold" wordBreak="break-word">{value}</Text>
              </VStack>
            ))}
          </Grid>
        )}
        {children}
      </VStack>
    </Card>
  );
}

/** The heading repeated on every sheet: the title, then which sheet this is. */
export function PaperHead({title, lines, page, pages}: {title: string; lines: string[]; page: number; pages: number}) {
  return (
    <VStack gap={1}>
      <Heading level={1}>{title}</Heading>
      {lines.map(line => (
        <Text key={line} size="lg">{line}</Text>
      ))}
      <Text size="lg" color="secondary">{t('Page {n} of {length}', {n: page, length: pages})}</Text>
    </VStack>
  );
}

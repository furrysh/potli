import {Button} from '@astryxdesign/core/Button';
import {useToast} from '@astryxdesign/core/Toast';
import {useStore} from '../app/store';
import {itemName} from './itemMeta';
import type {Item} from '../logic/types';
import {t} from '../i18n';

/** Delete goes to the 30-day Bin, with Undo right away. */
export function useDeleteWithUndo() {
  const {moveToBin, restore} = useStore();
  const showToast = useToast();
  return (item: Item) => {
    moveToBin(item.id);
    showToast({
      body: t('{name} moved to the Bin. You can bring it back for 30 days.', {name: itemName(item)}),
      endContent: <Button label={t('Undo')} variant="primary" size="lg" onClick={() => restore(item.id)} />,
    });
  };
}

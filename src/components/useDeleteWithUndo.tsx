import {Button} from '@astryxdesign/core/Button';
import {useToast} from '@astryxdesign/core/Toast';
import {useStore} from '../app/store';
import {itemName} from './itemMeta';
import type {Item} from '../logic/types';

/** Delete goes to the 30-day Bin, with Undo right away. */
export function useDeleteWithUndo() {
  const {moveToBin, restore} = useStore();
  const showToast = useToast();
  return (item: Item) => {
    moveToBin(item.id);
    showToast({
      body: `${itemName(item)} moved to the Bin. You can bring it back for 30 days.`,
      endContent: <Button label="Undo" variant="primary" onClick={() => restore(item.id)} />,
    });
  };
}

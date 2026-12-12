import { useContext } from 'react';
import { MenuLanguageContext } from '../../lib/menuCopy';
import type { TableOrderLine } from '../../lib/tableOrders';

export function FixedBundleOrderDetails({ line }: { line: TableOrderLine }) {
  const language = useContext(MenuLanguageContext);
  const parts = line.components;
  if (line.menu_item_id || !line.offer_id || !parts?.some(part => part.size_choice_id)) return null;
  return <ul className="mt-0.5 space-y-0.5 ps-3 text-xs text-[#526057] dark:text-[#ABB7AB]">
    {parts.map((part, index) => <li key={index} className="break-words">
      {part.quantity * line.quantity} × <bdi>{language === 'ur' && part.name_ur ? part.name_ur : part.name}</bdi>
    </li>)}
  </ul>;
}

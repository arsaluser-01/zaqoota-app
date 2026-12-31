import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { greeting } from '../../lib/greeting';
import { OrderProgress } from './OrderProgress';

it('fills only the steps an order has reached, and shows none for a cancelled order', () => {
  const reached = (status: string) => renderToStaticMarkup(<OrderProgress status={status} />).split('animate-pop').length - 1;
  expect(['submitted', 'confirmed', 'served', 'cancelled'].map(reached)).toEqual([1, 2, 3, 0]);
});

it('greets guests by the time of day', () => {
  expect([4, 5, 11, 12, 16, 17, 23].map(greeting)).toEqual(['Good evening', 'Good morning', 'Good morning',
    'Good afternoon', 'Good afternoon', 'Good evening', 'Good evening']);
});

import { describe, expect, it } from 'vitest';
import { ownerRecommendationIdeas } from './ownerRecommendationIdeas';
import { ruleLimit, type RecommendationRule } from './recommendations';

const item = (id: string | number, name = String(id)) => ({
  id, name, category_id: 'mains', restaurant_id: 'home', is_available: true, is_archived: false, price: 1,
});
const viewed = (item_id: string | null, views: number) => ({ item_id, name: 'Historical title', views });
const featured = (id: string, kind: 'dish' | 'category' = 'dish', excluded = false): RecommendationRule =>
  ({ from: null, to: { id, kind }, priority: 1, excluded });

describe('ideas from existing owner dish views', () => {
  it('uses current item IDs and labels, sorting views and capping the list at three', () => {
    expect(ownerRecommendationIdeas('home', [item(1,'Fresh name'),item(2),item(3),item(4)],
      [viewed('1',8),viewed('2',10),viewed('3',6),viewed('4',5)], []))
      .toEqual([{ id:'2',name:'2',views:10 }, { id:'1',name:'Fresh name',views:8 }, { id:'3',name:'3',views:6 }]);
  });
  it('skips unattributed, unavailable, archived, unknown, foreign, and invalid-price items', () => {
    const dishes = [
      item('valid'), { ...item('bad-price'), price: -1 }, { ...item('foreign'), restaurant_id:'other' },
      { ...item('sold-out'), is_available:false }, { ...item('archived'), is_archived:true },
    ];
    const popularity = [viewed(null,99), ...['unknown','bad-price','foreign','sold-out','archived'].map(id=>viewed(id,40)), viewed('valid',1)];
    expect(ownerRecommendationIdeas('home',dishes,popularity,[]).map(x=>x.id)).toEqual(['valid']);
  });
  it('preserves existing featured and explicit dish or category exclusions', () => {
    const dishes = [item('covered'),item('blocked'),{...item('drink'),category_id:'drinks'},item('valid')];
    const rules = [featured('covered'),featured('blocked','dish',true),featured('drinks','category',true)];
    expect(ownerRecommendationIdeas('home',dishes,dishes.map(x=>viewed(String(x.id),20)),rules).map(x=>x.id)).toEqual(['valid']);
    expect(rules.map(x=>x.priority)).toEqual([1,1,1]);
  });
  it('observes rule capacity and ignores duplicate popularity IDs, with no edits to inputs', () => {
    const dishes = [item('one'),item('two')], popularity = [viewed('one',5),viewed('one',12),viewed('two',4)];
    const rules = Array.from({length:ruleLimit-1},(_,i)=>featured('existing-'+i));
    expect(ownerRecommendationIdeas('home',dishes,popularity,[]).map(x=>[x.id,x.views])).toEqual([['one',12],['two',4]]);
    expect(ownerRecommendationIdeas('home',dishes,popularity,rules)).toHaveLength(1);
    expect(ownerRecommendationIdeas('home',dishes,popularity,[...rules,featured('other')])).toEqual([]);
    expect(popularity[0].views).toBe(5);
  });
});

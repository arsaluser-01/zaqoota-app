import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { fetchOwnerAnalytics, type PopularDish } from '../../lib/ownerAnalytics';
import { ownerRecommendationIdeas } from '../../lib/ownerRecommendationIdeas';
import { isSavedRecommendationSettings } from '../../lib/ownerRecommendationSettings';
import { previewRecommendationPlan, recommend, ruleLimit, type RecommendationRule, type RecommendationSettings, type Target } from '../../lib/recommendations';
import type { OwnerMenuItem } from '../../types/owner';
import type { Category, MenuItem } from '../../types/menu';
import { Recommendations } from '../Recommendations';
import { OwnerTopDishes } from './OwnerTopDishes';
import { addTopDish, advancedRecommendationRules, moveTopDish, removeTopDish } from '../../lib/ownerTopDishes';

const control = 'min-h-11 w-full min-w-0 rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const disabledSettings: RecommendationSettings = { enabled: false, rules: [] };

function valueOf(target: Target) { return target.kind + ':' + target.id; }
function asTarget(value: string): Target {
  const separator = value.indexOf(':');
  return { kind: value.startsWith('category:') ? 'category' : 'dish', id: value.slice(separator + 1) };
}

export function OwnerRecommendations({ restaurantId, menu, categories, onCreateDish, recentDishId, startWithTopDishPicker }: {
  restaurantId: string; menu: OwnerMenuItem[]; categories: Category[];
  onCreateDish?: () => void; recentDishId?: string; startWithTopDishPicker?: boolean;
}) {
  const [settings, setSettings] = useState(disabledSettings);
  const [readState, setReadState] = useState<{ restaurantId: string; phase: 'loading' | 'ready' | 'error' }>();
  const readSequence = useRef(0);
  const roleRead = readState?.restaurantId === restaurantId ? readState.phase : 'loading';
  const loaded = roleRead === 'ready';
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState('');
  const [ideasState, setIdeasState] = useState<{ restaurantId: string; phase: 'loading' | 'error' | 'ready'; data?: PopularDish[] }>();
  const ideasRequest = useRef<AbortController | null>(null);
  const ideasButton = useRef<HTMLButtonElement>(null);
  const currentIdeas = ideasState?.restaurantId === restaurantId ? ideasState : undefined;
  const ideas = currentIdeas?.data ? ownerRecommendationIdeas(restaurantId, menu, currentIdeas.data, settings.rules) : [];

  const dishes = menu.filter(item => !item.is_archived);
  const examples = dishes.filter(item => item.is_available);
  const previewItems: MenuItem[] = dishes.map(item => ({
    ...item, description: item.description ?? '', glb_path: null, usdz_path: null,
  }));
  const targets = [
    ...categories.map(category => ({ label: 'Category: ' + category.name, value: 'category:' + category.id })),
    ...dishes.map(item => ({ label: 'Dish: ' + item.name, value: 'dish:' + item.id })),
  ];
  const example = preview || String(examples[0]?.id ?? '');
  const suggestions = recommend({
    plan: previewRecommendationPlan(settings, previewItems), items: previewItems, categories, anchorIds: [example], cart: [],
  });

  const loadSettings = useCallback(async () => {
    const activeRead = ++readSequence.current;
    setReadState({ restaurantId, phase: 'loading' });
    setNotice('');
    try {
      if (!supabase) throw Error('Recommendation settings unavailable');
      const { data, error } = await supabase.rpc('owner_recommendation_settings', { p_restaurant: restaurantId });
      if (activeRead !== readSequence.current) return;
      if (error || !isSavedRecommendationSettings(data)) {
        setReadState({ restaurantId, phase: 'error' });
        return;
      }
      setSettings(data);
      setReadState({ restaurantId, phase: 'ready' });
    } catch {
      if (activeRead === readSequence.current) setReadState({ restaurantId, phase: 'error' });
    }
  }, [restaurantId]);

  useEffect(() => {
    void loadSettings();
    return () => { readSequence.current++; };
  }, [loadSettings]);

  useEffect(() => () => ideasRequest.current?.abort(), [restaurantId]);

  async function loadIdeas() {
    ideasRequest.current?.abort();
    const request = new AbortController();
    ideasRequest.current = request;
    setIdeasState({ restaurantId, phase: 'loading' });
    try {
      const result = await fetchOwnerAnalytics(restaurantId, 30, request.signal);
      if (request.signal.aborted) return;
      setIdeasState(result.data?.restaurant_id === restaurantId
        ? { restaurantId, phase: 'ready', data: result.data.popular_dishes }
        : { restaurantId, phase: 'error' });
    } catch {
      if (!request.signal.aborted) setIdeasState({ restaurantId, phase: 'error' });
    }
  }

  function draftIdea(id: string) {
    if (!ideas.some(idea => idea.id === id)) return;
    setNotice('Top Dish added to your draft. Save recommendations to apply it.');
    ideasButton.current?.focus();
    setSettings(previous => {
      if (!currentIdeas?.data || !ownerRecommendationIdeas(restaurantId, menu, currentIdeas.data, previous.rules).some(idea => idea.id === id)) return previous;
      return { ...previous, rules: addTopDish(restaurantId, menu, previous.rules, id) };
    });
  }

  function change(index: number, rule: RecommendationRule) {
    setSettings(previous => ({ ...previous, rules: previous.rules.map((entry, i) => index === i ? rule : entry) }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !loaded || saving) return;
    const rules = settings.rules;
    if (rules.some(rule => !rule.to.id || (rule.from && valueOf(rule.from) === valueOf(rule.to)) ||
      !Number.isInteger(rule.priority) || rule.priority < 1 || rule.priority > 100)) {
      setNotice('Choose different source and suggested items and use priorities from 1 to 100.');
      return;
    }
    setSaving(true);
    setNotice('');
    try {
      const { error } = await supabase.rpc('save_recommendation_settings', {
        p_restaurant: restaurantId, p_enabled: settings.enabled, p_rules: rules,
      });
      setNotice(error ? 'Could not save settings. Check for duplicate or removed menu references.' : 'Recommendation settings saved.');
    } catch {
      setNotice('Could not confirm that recommendations were saved. Your draft is still here.');
    } finally { setSaving(false); }
  }

  const optionsFor = (value: string, onlyCategories = false) => {
    const options = onlyCategories ? targets.filter(target => target.value.startsWith('category:')) : targets;
    return <>
    {value && !options.some(target => target.value === value) && <option value={value}>Removed or archived reference</option>}
    {options.map(target => <option value={target.value} key={target.value}>{target.label}</option>)}
    </>;
  };

  return <section className="min-w-0 space-y-4 rounded-3xl border border-paper-border bg-white p-4 dark:border-night-border dark:bg-night-panel">
    <h2 className="text-xl font-bold">Smart recommendations</h2>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {roleRead === 'loading' && <p role="status">Loading recommendations…</p>}
    {roleRead === 'error' && <div className="space-y-2">
      <p role="alert">Could not load recommendation settings.</p>
      <button type="button" className={button} onClick={() => void loadSettings()}>Retry recommendation settings</button>
    </div>}
    {loaded && <>
      <section className="space-y-2 rounded-xl border border-current/20 p-3" aria-label="Ideas from recent dish views">
        <h3 className="font-semibold">Ideas from recent dish views</h3>
        <p className="text-sm">Use the last 30 days of recorded menu views to draft featured fallbacks. Views aren’t orders. Nothing changes for customers until you save.</p>
        <button ref={ideasButton} className={button} type="button" disabled={currentIdeas?.phase === 'loading' || saving} onClick={() => void loadIdeas()}>
          {currentIdeas?.phase === 'loading' ? 'Checking dish views…' : currentIdeas?.phase === 'ready' ? 'Refresh dish views' : currentIdeas?.phase === 'error' ? 'Retry dish views' : 'Get ideas'}
        </button>
        {currentIdeas?.phase === 'error' && <p role="status" className="text-sm">Could not load dish views. Your recommendation rules are unchanged.</p>}
        {currentIdeas?.phase === 'ready' && (settings.rules.length >= ruleLimit
          ? <p role="status" className="text-sm">Remove a rule to make room for another.</p>
          : !ideas.length && <p role="status" className="text-sm">No available, unfeatured dishes with recorded views in this period.</p>)}
        {ideas.length > 0 && <ul className="space-y-1">
          {ideas.map(idea => <li key={idea.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 break-words text-sm"><strong>{idea.name}</strong> · {idea.views} {idea.views === 1 ? 'view' : 'views'}</span>
            <button type="button" className={button} disabled={saving} aria-label={'Add Top Dish from ideas: ' + idea.name}
              onClick={() => draftIdea(idea.id)}>Add to Top Dishes</button>
          </li>)}
        </ul>}
      </section>
      <form onSubmit={event => void save(event)}>
        <fieldset className="space-y-3" disabled={saving}>
          <legend className="sr-only">Recommendation settings</legend>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={settings.enabled} onChange={e => setSettings({ ...settings, enabled: e.target.checked })} />
            Enable smart recommendations
          </label>
          <OwnerTopDishes restaurantId={restaurantId} dishes={menu} rules={settings.rules} enabled={settings.enabled}
            onAdd={id => setSettings(previous => ({ ...previous, rules: addTopDish(restaurantId, menu, previous.rules, id) }))}
            onRemove={id => setSettings(previous => ({ ...previous, rules: removeTopDish(previous.rules, id) }))}
            onMove={(id, direction) => setSettings(previous => ({ ...previous, rules: moveTopDish(previous.rules, id, direction) }))}
            onCreateDish={onCreateDish} recentDishId={recentDishId} initiallyOpen={startWithTopDishPicker} />
          <h3 className="font-semibold">Advanced recommendation rules</h3>
          <p className="text-sm">Recognizable categories suggest complementary dishes automatically. Add pairings, category fallbacks, or exclusions. Priority 1 is highest.</p>
          {advancedRecommendationRules(settings.rules).map(({ rule, index }, advancedIndex) => <fieldset className="min-w-0 space-y-2 rounded-xl border border-current/25 px-3 pb-3" key={index}>
            <legend className="px-1 text-sm font-semibold">Rule {advancedIndex + 1}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="min-w-0 text-sm">When viewing or selecting
                <select className={control + ' owner-menu-select'} value={rule.excluded ? 'exclude' : rule.from ? valueOf(rule.from) : ''} onChange={e => {
                  const value = e.target.value;
                  change(index, { ...rule, excluded: value === 'exclude', from: !value || value === 'exclude' ? null : asTarget(value),
                    to: !value && rule.to.kind === 'dish' ? { kind: 'category', id: '' } : rule.to });
                }}>
                  <option value="">Suggest a category without a source</option>
                  <option value="exclude">Exclude from all suggestions</option>
                  {optionsFor(rule.from ? valueOf(rule.from) : '')}
                </select>
              </label>
              <label className="min-w-0 text-sm">{rule.excluded ? 'Exclude' : 'Suggest'}
                <select className={control + ' owner-menu-select'} required value={rule.to.id ? valueOf(rule.to) : ''} onChange={e => change(index, { ...rule, to: asTarget(e.target.value) })}>
                  <option value="">Choose a dish or category</option>
                  {optionsFor(rule.to.id ? valueOf(rule.to) : '', !rule.from && !rule.excluded)}
                </select>
              </label>
              <label className="text-sm">Priority<input className={control} type="number" min={1} max={100} required
                value={rule.priority || ''} onChange={e => change(index, { ...rule, priority: Number(e.target.value) })} /></label>
            </div>
            <button className={button} type="button" onClick={() => setSettings(previous => ({
              ...previous, rules: previous.rules.filter((_, i) => i !== index),
            }))}>Remove rule {advancedIndex + 1}</button>
          </fieldset>)}
          <div className="flex flex-wrap gap-2">
            <button className={button} type="button" disabled={settings.rules.length >= ruleLimit}
              onClick={() => setSettings(previous => ({ ...previous, rules: [
                ...previous.rules, { from: null, to: { kind: 'category', id: '' }, priority: 10 },
              ] }))}>Add recommendation rule</button>
            <button className={button + ' bg-olive-deep text-white dark:bg-brass dark:text-night-base'} type="submit">Save recommendations</button>
          </div>
        </fieldset>
      </form>
      <section className="space-y-2 border-t border-current/20 pt-3" aria-label="Customer preview">
        <h3 className="font-semibold">Customer preview</h3>
        <label className="block max-w-sm text-sm">Preview for dish<select className={control + ' owner-menu-select'} value={example} onChange={e => setPreview(e.target.value)}>
          {!examples.length && <option value="">No available dishes</option>}
          {examples.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {suggestions.length ? <Recommendations title="Goes well with" suggestions={suggestions} />
          : <p className="text-sm">{settings.enabled ? 'No matching available suggestions for this dish.' : 'Enable recommendations to preview them.'}</p>}
      </section>
    </>}
  </section>;
}

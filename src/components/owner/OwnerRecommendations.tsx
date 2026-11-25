import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { previewRecommendationPlan, recommend, ruleLimit, type RecommendationRule, type RecommendationSettings, type Target } from '../../lib/recommendations';
import type { OwnerMenuItem } from '../../types/owner';
import type { Category, MenuItem } from '../../types/menu';
import { Recommendations } from '../Recommendations';

const control = 'min-h-11 w-full min-w-0 rounded-xl border border-current/25 bg-transparent px-3 py-2 text-sm';
const button = 'min-h-11 rounded-xl border border-current/25 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const disabledSettings: RecommendationSettings = { enabled: false, rules: [] };

function valueOf(target: Target) { return target.kind + ':' + target.id; }
function asTarget(value: string): Target {
  const separator = value.indexOf(':');
  return { kind: value.startsWith('category:') ? 'category' : 'dish', id: value.slice(separator + 1) };
}

export function OwnerRecommendations({ restaurantId, menu, categories }: {
  restaurantId: string; menu: OwnerMenuItem[]; categories: Category[];
}) {
  const [settings, setSettings] = useState(disabledSettings);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState('');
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

  useEffect(() => {
    let active = true;
    const api = supabase;
    if (!api) { setNotice('Recommendation settings are unavailable.'); return; }
    void api.rpc('owner_recommendation_settings', { p_restaurant: restaurantId }).then(({ data, error }) => {
      if (!active) return;
      if (error) setNotice('Could not load recommendation settings.');
      else {
        setSettings(data ?? disabledSettings);
        setLoaded(true);
      }
    });
    return () => { active = false; };
  }, [restaurantId]);

  function change(index: number, rule: RecommendationRule) {
    setSettings(previous => ({ ...previous, rules: previous.rules.map((entry, i) => index === i ? rule : entry) }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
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
    } finally { setSaving(false); }
  }

  const optionsFor = (value: string) => <>
    {value && !targets.some(target => target.value === value) && <option value={value} className="text-black">Removed or archived reference</option>}
    {targets.map(target => <option value={target.value} key={target.value} className="text-black">{target.label}</option>)}
  </>;

  return <section className="min-w-0 space-y-4 rounded-3xl border border-[#E6E2D8] bg-white p-4 dark:border-[#2F3B32] dark:bg-[#1A201B]">
    <h2 className="text-xl font-bold">Smart recommendations</h2>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {!loaded && !notice && <p role="status">Loading recommendations…</p>}
    {loaded && <>
      <form onSubmit={event => void save(event)}>
        <fieldset className="space-y-3" disabled={saving}>
          <legend className="sr-only">Recommendation settings</legend>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={settings.enabled} onChange={e => setSettings({ ...settings, enabled: e.target.checked })} />
            Enable smart recommendations
          </label>
          <p className="text-sm">Recognizable categories suggest complementary dishes automatically. Add pairings, featured fallbacks, or exclusions. Priority 1 is highest.</p>
          {settings.rules.map((rule, index) => <fieldset className="min-w-0 space-y-2 rounded-xl border border-current/25 px-3 pb-3" key={index}>
            <legend className="px-1 text-sm font-semibold">Rule {index + 1}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="min-w-0 text-sm">When viewing or selecting
                <select className={control} value={rule.excluded ? 'exclude' : rule.from ? valueOf(rule.from) : ''} onChange={e => {
                  const value = e.target.value;
                  change(index, { ...rule, excluded: value === 'exclude', from: !value || value === 'exclude' ? null : asTarget(value) });
                }}>
                  <option value="" className="text-black">Featured fallback</option>
                  <option value="exclude" className="text-black">Exclude from all suggestions</option>
                  {optionsFor(rule.from ? valueOf(rule.from) : '')}
                </select>
              </label>
              <label className="min-w-0 text-sm">{rule.excluded ? 'Exclude' : 'Suggest'}
                <select className={control} required value={rule.to.id ? valueOf(rule.to) : ''} onChange={e => change(index, { ...rule, to: asTarget(e.target.value) })}>
                  <option value="" className="text-black">Choose a dish or category</option>
                  {optionsFor(rule.to.id ? valueOf(rule.to) : '')}
                </select>
              </label>
              <label className="text-sm">Priority<input className={control} type="number" min={1} max={100} required
                value={rule.priority || ''} onChange={e => change(index, { ...rule, priority: Number(e.target.value) })} /></label>
            </div>
            <button className={button} type="button" onClick={() => setSettings(previous => ({
              ...previous, rules: previous.rules.filter((_, i) => i !== index),
            }))}>Remove rule {index + 1}</button>
          </fieldset>)}
          <div className="flex flex-wrap gap-2">
            <button className={button} type="button" disabled={settings.rules.length >= ruleLimit}
              onClick={() => setSettings(previous => ({ ...previous, rules: [
                ...previous.rules, { from: null, to: { kind: 'dish', id: '' }, priority: 10 },
              ] }))}>Add recommendation rule</button>
            <button className={button + ' bg-[#283618] text-white dark:bg-[#C5A059] dark:text-[#131714]'} type="submit">Save recommendations</button>
          </div>
        </fieldset>
      </form>
      <section className="space-y-2 border-t border-current/20 pt-3" aria-label="Customer preview">
        <h3 className="font-semibold">Customer preview</h3>
        <label className="block max-w-sm text-sm">Preview for dish<select className={control} value={example} onChange={e => setPreview(e.target.value)}>
          {!examples.length && <option value="">No available dishes</option>}
          {examples.map(item => <option key={item.id} value={item.id} className="text-black">{item.name}</option>)}
        </select></label>
        {suggestions.length ? <Recommendations title="Goes well with" suggestions={suggestions} />
          : <p className="text-sm">{settings.enabled ? 'No matching available suggestions for this dish.' : 'Enable recommendations to preview them.'}</p>}
      </section>
    </>}
  </section>;
}

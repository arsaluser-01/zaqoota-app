import React from 'react';

function availableDishes(dishes: unknown) {
  if (!Array.isArray(dishes) || !dishes.every((dish) =>
    dish != null && typeof dish.is_available === 'boolean' && typeof dish.is_archived === 'boolean'
  )) return null;
  return dishes.filter((dish) => dish.is_available && !dish.is_archived);
}

export default function AdminRestaurantReadiness({
  members, published, dishes, menuAccess, arAccess,
}: {
  members: unknown;
  published: unknown;
  dishes: unknown;
  menuAccess: unknown;
  arAccess: unknown;
}) {
  const available = availableDishes(dishes);
  const arConfigured = available?.every((dish) => typeof dish.ar_enabled === 'boolean')
    ? available.filter((dish) => dish.ar_enabled).length
    : null;
  const memberCount = typeof members === 'number' && Number.isSafeInteger(members) && members >= 0
    ? members
    : 'Unavailable';
  const access = (value: unknown) =>
    value === true ? 'Enabled' : value === false ? 'Off' : 'Unavailable';
  const items = [
    ['Menu publication', published === true ? 'Published' : published === false ? 'Draft' : 'Unavailable'],
    ['Menu entitlement', access(menuAccess)],
    ['AR entitlement', access(arAccess)],
    ['Available menu items', available?.length ?? 'Unavailable'],
    ['Available items with AR switched on', arConfigured ?? 'Unavailable'],
    ['Restaurant memberships', memberCount],
  ];
  return (
    <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 dark:border-[#2F3B32] dark:bg-[#1A201B]" aria-labelledby="restaurant-readiness">
      <h3 className="font-bold" id="restaurant-readiness">Restaurant support snapshot</h3>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label}><dt className="opacity-70">{label}</dt><dd className="font-semibold">{value}</dd></div>
        ))}
      </dl>
      <p className="mt-3 text-xs">Read-only setup data. Publication and entitlement are separate. An AR switch does not verify that a model loads, and memberships do not show who is on shift.</p>
    </section>
  );
}

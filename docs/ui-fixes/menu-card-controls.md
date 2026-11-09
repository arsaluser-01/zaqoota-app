# Menu-card interaction and readability

List/grid cards retain current data, posters, colors and callbacks. A native full-card details button is a sibling of the quantity controls, so native Enter/Space cannot bubble to a parent role-button handler. Shared 44px controls restore focus from Add to plus and from the last minus to Add. Titles wrap and prices/controls can move to a new row; compact metadata is now 12px. Density decreases slightly for long names and selected grid cards.

Regression tests cover native sibling semantics at zero, one and multiple quantities. Actual keyboard, focus and responsive observations are recorded in the implementation handoff.

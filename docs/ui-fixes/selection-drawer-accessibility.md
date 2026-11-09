# Selection drawer modal lifecycle

The selection uses a native modal dialog for inert background and keyboard containment, with initial Close focus, Escape/backdrop dismissal and focus restoration. Its scroll/focus lifecycle is shared with dish details and reference-counted for out-of-order overlapping cleanup. Route/context changes close the drawer. Removing a focused row or clearing moves focus to Close; quantities, reconciliation and totals remain untouched. Controls are 44px, names wrap, and short landscape screens scroll the entire panel. Wording makes clear nothing has been sent.

Validation: lifecycle regression cases, existing cart reconciliation tests, type check/build and actual browser keyboard/scroll checks.

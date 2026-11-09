# Persistent single AR action

The existing AR action is now a non-shrinking footer sibling of the scrollable dish content, with safe-area padding. No duplicate launch/retry action is introduced; launch failures direct users to the same footer action. Inline View in 3D stays separate. Diagnostic timing text stays in the scrollable content to avoid enlarging the footer. Photo-only fallback accurately says 3D is unavailable.

Authorization, automatic preparation, expiry recovery, launch guard, device capability handling and model-viewer lifecycle are unchanged. Regression tests and rendered responsive checks validate the footer structure and preparation state. Actual Android placement/exit-relaunch and iPhone Quick Look remain device checks.

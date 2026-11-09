# Customer ingredient list

Dish details now render semantic bullets. Existing arrays keep their entry boundaries and order, including commas inside descriptions. Legacy text splits only at line breaks; an ambiguous comma-separated paragraph remains one bullet. Blank values produce no heading/list. No stored data, owner parsing or backend schema changes. Existing owner forms/API support arrays and legacy strings; production burger/biryani content includes commas within entries.

Validation: parser regression tests, existing preparation tests, type check and production build.

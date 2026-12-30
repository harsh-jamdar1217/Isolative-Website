-- Expand the allowed category keys. Keep the original advanced key for custom listings.
alter table public.services drop constraint services_category_check,
  add constraint services_category_check check (category in (
    'transformer', 'switchgear', 'protection', 'motors', 'generators', 'cables', 'oil', 'solar', 'advanced'
  ));

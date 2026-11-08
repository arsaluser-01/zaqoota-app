GRANT INSERT (
  ingredients,
  preparation_time_minutes,
  portion_size,
  is_archived
) ON TABLE public.menu_items TO authenticated;

GRANT UPDATE (
  ingredients,
  preparation_time_minutes,
  portion_size,
  is_archived
) ON TABLE public.menu_items TO authenticated;

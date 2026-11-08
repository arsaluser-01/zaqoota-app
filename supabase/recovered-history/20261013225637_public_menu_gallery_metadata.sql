CREATE OR REPLACE FUNCTION public.get_public_menu(p_code text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'restaurant', jsonb_build_object('name', r.name, 'logo_path', r.logo_path, 'currency', r.currency),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) ORDER BY c.sort_order)
      FROM public.categories c WHERE c.restaurant_id = r.id
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', i.id, 'category_id', i.category_id, 'name', i.name,
        'description', i.description, 'price', i.price,
        'poster_path', i.poster_path,
        'glb_path', m.glb_path, 'usdz_path', m.usdz_path,
        'photos', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', ip.id, 'storage_path', ip.storage_path, 'sort_order', ip.sort_order
          ) ORDER BY ip.sort_order, ip.created_at, ip.id)
          FROM public.item_photos ip
          WHERE ip.item_id = i.id AND ip.restaurant_id = r.id
        ), '[]'::jsonb)
      ) ORDER BY i.sort_order, i.created_at, i.id)
      FROM public.menu_items i
      LEFT JOIN public.models m ON m.id = i.active_model_id AND m.review_status = 'approved'
      WHERE i.restaurant_id = r.id AND i.is_available
    ), '[]'::jsonb)
  )
  FROM public.restaurants r
  WHERE r.public_code = p_code AND r.is_published;
$function$;

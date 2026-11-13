-- Depends on traffic_ingestion. PREPARED ONLY; all serving clients need session support first.
begin;
create function public.admit_traffic_media(p_code text,p_session uuid,p_ip_hash text,p_kind text,p_item uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rid uuid; sid uuid;
begin
 if p_kind is null or p_kind not in ('model','gallery') or p_item is null then return jsonb_build_object('status','invalid');end if;
 select r.id,s.id into rid,sid from zaqoota_traffic.sessions s join public.restaurants r on r.id=s.restaurant_id
 where s.id=p_session and s.ip_hash=p_ip_hash and s.expires_at>now() and r.public_code=p_code and r.is_published;
 if sid is null then return jsonb_build_object('status','session_expired');end if;
 if not exists(select 1 from public.menu_items where id=p_item and restaurant_id=rid and is_available and not is_archived) then return jsonb_build_object('status','not_found');end if;
 if not zaqoota_traffic.consume(rid,p_kind,'client',sid::text) then perform zaqoota_traffic.reject(rid,p_kind||'_client');return jsonb_build_object('status','rate_limited');end if;
 if not zaqoota_traffic.consume(rid,p_kind,'ip',p_ip_hash) then perform zaqoota_traffic.reject(rid,p_kind||'_ip');return jsonb_build_object('status','rate_limited');end if;
 return jsonb_build_object('status','allowed');
end $$;
revoke all on function public.admit_traffic_media(text,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.admit_traffic_media(text,uuid,text,text,uuid) to service_role;
commit;

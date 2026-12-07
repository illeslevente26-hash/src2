create or replace function public.update_my_display_name(p_display_name text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Bejelentkezés szükséges.';
  end if;

  if p_display_name is null or length(trim(p_display_name)) = 0 then
    raise exception 'A név nem lehet üres.';
  end if;

  update public.couple_members
  set display_name = trim(p_display_name)
  where user_id = auth.uid();

  if not found then
    raise exception 'A felhasználó nem tartozik közös térhez.';
  end if;
end;
$$;

revoke all on function public.update_my_display_name(text) from public;
grant execute on function public.update_my_display_name(text) to authenticated;

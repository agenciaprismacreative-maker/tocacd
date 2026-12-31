-- Quem preencheu os dados e não pagou. Só o servidor acessa.
create table public.crm_abandonos (
  id text primary key,
  produto text not null check (produto in ('link','app')),
  nome text not null,
  whatsapp text not null,
  email text,
  valor numeric not null,
  mp_pagamentos text[],
  assinatura_id text,
  status text not null default 'retido' check (status in ('retido','pendente','enviando','enviado','pago','falhou')),
  tentativas int not null default 0,
  resultado text,
  ultimo_erro text,
  criado_em timestamptz not null default now(),
  proxima_em timestamptz not null default now(),
  enviado_em timestamptz
);
create index crm_abandonos_whatsapp on public.crm_abandonos (whatsapp, criado_em);
alter table public.crm_abandonos enable row level security;
revoke all on public.crm_abandonos from anon, authenticated;

-- 'nao': só guarda (retido). 'sim': envia. O corte deixa de fora quem preencheu antes do aviso no formulário.
insert into public.config (chave, valor) values ('abandono_ativo','nao'), ('abandono_desde', now()::text) on conflict (chave) do nothing;

create function public.zap_br(z text) returns text language sql immutable set search_path to '' as $$
  -- celular digitado sem o 9 (DDD + 8 numeros comecando de 6 a 9) ganha o 9; fixo fica como esta
  select case
    when n ~ '^[1-9][0-9][6-9][0-9]{7}$' then '55' || left(n,2) || '9' || right(n,8)
    when length(n) in (10,11) then '55' || n
    else n end
  from (select case when length(d) in (12,13) and left(d,2) = '55' then substr(d,3) else d end n
        from (select regexp_replace(coalesce(z,''), '\D', '', 'g') d) x) y
$$;

create function public.ja_comprou(z text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.pedidos_link p where p.pago_em is not null and public.zap_br(p.whatsapp) = z)
      or exists (select 1 from public.clientes c where public.zap_br(c.whatsapp) = z
                 and (c.valido_ate > now() or exists (select 1 from public.pagamentos g where g.email = c.email and g.status = 'approved')))
$$;

create function public.enfileirar_abandonos() returns void language plpgsql security definer set search_path to '' as $$
declare
  v_desde timestamptz := (select valor::timestamptz from public.config where chave = 'abandono_desde');
  v_status text := case when (select valor from public.config where chave = 'abandono_ativo') = 'sim' then 'pendente' else 'retido' end;
  v_preco numeric := (select valor::numeric from public.config where chave = 'preco_mensal');
begin
  if v_desde is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('crm_abandonos'));
  insert into public.crm_abandonos (id, produto, nome, whatsapp, email, valor, mp_pagamentos, assinatura_id, status)
  select distinct on (x.zap) x.id, x.produto, x.nome, x.zap, x.email, x.valor, x.mps, x.assinatura_id, v_status
  from (
    -- link: todos os Pix gerados pelo mesmo WhatsApp contam como uma tentativa só
    select 'link:' || (array_agg(p.id::text order by p.criado_em desc))[1] id, 'link' produto,
      (array_agg(btrim(p.nome) order by p.criado_em desc))[1] nome, public.zap_br(p.whatsapp) zap,
      (array_agg(p.email order by p.criado_em desc))[1] email, (array_agg(p.valor order by p.criado_em desc))[1] valor,
      array_remove(array_agg(p.mp_payment_id), null) mps, null::text assinatura_id, max(p.criado_em) ultima
    from public.pedidos_link p where p.criado_em >= v_desde group by public.zap_br(p.whatsapp)
    union all
    select 'app:' || md5(c.email) || ':' || to_char(a.ultima, 'YYYYMMDD'), 'app', btrim(c.nome), public.zap_br(c.whatsapp), c.email, v_preco, a.mps, c.assinatura_id, a.ultima
    from public.clientes c
    cross join lateral (select greatest(c.criado_em, max(g.criado_em)) ultima, array_agg(g.id) filter (where g.tipo = 'pix' and g.criado_em >= v_desde) mps
                        from public.pagamentos g where g.email = c.email) a
    where c.ativo and c.valido_ate < now() and a.ultima >= v_desde and v_preco > 0
  ) x
  where x.ultima < now() - interval '35 minutes' and x.ultima > now() - interval '24 hours'
    and x.nome <> '' and x.zap ~ '^55[1-9][0-9]9[0-9]{8}$'
    and not public.ja_comprou(x.zap)
    and not exists (select 1 from public.crm_abandonos v where v.whatsapp = x.zap and v.criado_em > now() - interval '30 days')
  order by x.zap, x.ultima desc
  on conflict (id) do nothing;
end $$;

create function public.pegar_abandonos_crm() returns setof public.crm_abandonos language sql security definer set search_path to '' as $$
  update public.crm_abandonos v
  set status = 'enviando', tentativas = v.tentativas + 1, proxima_em = now() + interval '10 minutes'
  where v.id in (
    select f.id from public.crm_abandonos f
    where f.status in ('pendente','enviando') and f.proxima_em <= now() and f.criado_em > now() - interval '24 hours' and not public.ja_comprou(f.whatsapp)
    order by f.criado_em limit 10 for update skip locked)
  returning v.*;
$$;

revoke all on function public.zap_br(text), public.ja_comprou(text), public.enfileirar_abandonos(), public.pegar_abandonos_crm() from public, anon, authenticated;
grant execute on function public.zap_br(text), public.ja_comprou(text), public.enfileirar_abandonos(), public.pegar_abandonos_crm() to service_role;

-- A cada minuto: junta quem desistiu e chama o envio só se houver algo para enviar.
select cron.schedule('crm-abandono', '* * * * *', $$
  select public.enfileirar_abandonos();
  select net.http_post(url := 'https://uprnjjilqzejghzfhkjv.supabase.co/functions/v1/abandono', body := '{}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.crm_abandonos where status in ('pendente','enviando') and proxima_em <= now() and criado_em > now() - interval '24 hours');
$$);

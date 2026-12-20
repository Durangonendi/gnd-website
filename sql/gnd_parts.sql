-- GND Parts - yedek parça kataloğu. Supabase SQL Editor'de BİR KEZ çalıştırın.

create table if not exists gnd_parts (
  id uuid primary key default gen_random_uuid(),
  oem_no text not null unique,
  alt_no text[] not null default '{}',
  ad_tr text not null,
  ad_en text,
  marka text,
  model text,
  motor_modeli text,
  kategori text,
  aciklama text,
  seri_no_uyum text,
  gorsel_url text,
  kaynak text,
  lisans text,
  dogrulama_durumu text not null default 'dogrulanmamis' check (dogrulama_durumu in ('dogrulanmamis', 'dogrulanmis')),
  son_guncelleme timestamptz not null default now(),
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists gnd_parts_oem_idx on gnd_parts (lower(oem_no));
create index if not exists gnd_parts_alt_idx on gnd_parts using gin (alt_no);
create index if not exists gnd_parts_marka_idx on gnd_parts (lower(marka));
create index if not exists gnd_parts_model_idx on gnd_parts (lower(model));

alter table gnd_parts enable row level security;

create or replace function gnd_is_admin() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'kuralsz_drn3444@hotmail.com';
$$;

create policy "Anyone can view active parts" on gnd_parts for select using (aktif = true);
create policy "Admin can view all parts" on gnd_parts for select using (gnd_is_admin());
create policy "Admin can insert parts" on gnd_parts for insert with check (gnd_is_admin());
create policy "Admin can update parts" on gnd_parts for update using (gnd_is_admin()) with check (gnd_is_admin());
create policy "Admin can delete parts" on gnd_parts for delete using (gnd_is_admin());

-- Sonuçsuz / en çok aranan parça sorgularını kaydeder (mevcut marketplace_events
-- tablosuyla aynı mantık - kişisel veri içermez, sadece arama metni + bulundu/bulunamadı).
create table if not exists gnd_part_searches (
  id bigint generated always as identity primary key,
  query text not null,
  found boolean not null default false,
  created_at timestamptz not null default now()
);
alter table gnd_part_searches enable row level security;
create policy "Anyone can log a search" on gnd_part_searches for insert with check (true);
create policy "Admin can view searches" on gnd_part_searches for select using (gnd_is_admin());

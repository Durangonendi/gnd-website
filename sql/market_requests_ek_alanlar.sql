-- İlan özetini tamamlamak için eklenen alanlar: il (konum), kdv_durumu,
-- ve satıcının ilanın hâlâ güncel olduğunu teyit ettiği tarih.
-- Supabase SQL Editor'de BİR KEZ çalıştırın.
alter table public.market_requests add column if not exists il text;
alter table public.market_requests add column if not exists kdv_durumu text;
alter table public.market_requests add column if not exists son_teyit_tarihi timestamptz;

-- Stage 1: add physical HD JPG variants without changing existing downloads.
alter table public.product_variants
  drop constraint product_variants_size_check,
  add constraint product_variants_size_check
  check (size in ('original','4k','fhd','hd','mobile') and (size <> 'hd' or format = 'jpg'));

ALTER TABLE public.ledgers
  DROP CONSTRAINT IF EXISTS ledgers_category_check;

ALTER TABLE public.ledgers
  ADD CONSTRAINT ledgers_category_check
  CHECK (category IN ('goal', 'hobby', 'living', 'etc', 'saving'));

NOTIFY pgrst, 'reload schema';

BEGIN;

ALTER TABLE public.matches
  DROP CONSTRAINT IF EXISTS unique_round_per_tournament;

CREATE TABLE IF NOT EXISTS public.match_run_team_pokemons (
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tournament_name text NOT NULL,
  slot integer NOT NULL CHECK (slot BETWEEN 1 AND 6),
  pokemon_id integer NOT NULL REFERENCES public.list_pokemons(id),
  PRIMARY KEY (user_id, tournament_name, slot)
);

COMMIT;

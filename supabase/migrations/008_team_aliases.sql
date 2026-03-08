-- Maps lowercased team name variants to a canonical lowercased form.
-- Both odds-source names and SofaScore names are normalized before lookup,
-- so aliases only cover abbreviations and completely different names.
-- Normalization already strips leading "fc"/"afc" and trailing "fc"/"afc"/"sc"/"cf"
-- and removes diacritics, so those cases need no alias entry.

create table if not exists team_aliases (
  alias     text primary key,   -- lowercased variant (e.g. 'man city')
  canonical text not null        -- lowercased canonical (e.g. 'manchester city')
);

insert into team_aliases (alias, canonical) values
  -- English Premier League / Championship short names
  ('man city',               'manchester city'),
  ('man utd',                'manchester united'),
  ('man united',             'manchester united'),
  ('manchester utd',         'manchester united'),
  ('spurs',                  'tottenham hotspur'),
  ('tottenham',              'tottenham hotspur'),
  ('wolves',                 'wolverhampton wanderers'),
  ('wolverhampton',          'wolverhampton wanderers'),
  ('leicester',              'leicester city'),
  ('newcastle',              'newcastle united'),
  ('newcastle utd',          'newcastle united'),
  ('west ham',               'west ham united'),
  ('brighton',               'brighton & hove albion'),
  ('brighton hove albion',   'brighton & hove albion'),
  ('nottm forest',           'nottingham forest'),
  ('nott''m forest',         'nottingham forest'),
  ('notts forest',           'nottingham forest'),
  ('sheffield utd',          'sheffield united'),
  ('sheff utd',              'sheffield united'),
  ('ipswich',                'ipswich town'),
  ('luton',                  'luton town'),
  ('coventry',               'coventry city'),
  ('cardiff',                'cardiff city'),
  ('hull',                   'hull city'),
  ('stoke',                  'stoke city'),
  ('swansea',                'swansea city'),
  ('bristol city',           'bristol city'),
  ('sunderland',             'sunderland'),
  ('boro',                   'middlesbrough'),
  -- La Liga
  ('athletic bilbao',        'athletic club'),
  ('atletico madrid',        'atletico de madrid'),
  ('real betis',             'real betis balompie'),
  -- Bundesliga
  ('bvb',                    'borussia dortmund'),
  ('leverkusen',             'bayer 04 leverkusen'),
  ('bayer leverkusen',       'bayer 04 leverkusen'),
  ('rb leipzig',             'rasenballsport leipzig'),
  -- Serie A
  ('inter milan',            'internazionale'),
  ('inter',                  'internazionale'),
  ('ac milan',               'milan'),
  ('as roma',                'roma'),
  ('ssc napoli',             'napoli'),
  ('ss lazio',               'lazio'),
  ('acf fiorentina',         'fiorentina'),
  -- Ligue 1
  ('psg',                    'paris saint-germain'),
  ('paris sg',               'paris saint-germain'),
  ('paris saint germain',    'paris saint-germain'),
  ('olympique lyonnais',     'lyon'),
  ('olympique de marseille', 'marseille'),
  ('as monaco',              'monaco')
on conflict (alias) do nothing;

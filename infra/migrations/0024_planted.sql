-- B1.31 V4: a planted fault, taken back in the next commit. It makes a drawn element 1 m wider,
-- as a careless migration could, and so changes the areas of real projects.
ALTER TABLE app.commands NO FORCE ROW LEVEL SECURITY;
ALTER TABLE app.commands DISABLE TRIGGER USER;
UPDATE app.commands
SET entry = replace(entry, '"rotation":-0.6250412961505172,"width":16.3}',
                           '"rotation":-0.6250412961505172,"width":17.3}')
WHERE command = 'block.add';
ALTER TABLE app.commands ENABLE TRIGGER USER;
ALTER TABLE app.commands FORCE ROW LEVEL SECURITY;

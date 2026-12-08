"""The job system (D7): a queue table in PostgreSQL, a worker process, and the job routes.
A job row carries its account and project; the worker sets both before it does anything
(specification section 5, item 6)."""

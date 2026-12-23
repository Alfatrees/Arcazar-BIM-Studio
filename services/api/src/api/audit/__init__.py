"""The self-audit (B0.9, `server.audit`; D-184): checks that compare the modules with each other,
the issues they find, and repairs that a person keeps.

It runs in the background, as jobs, and calls no AI. A fault in it stops nothing else. It writes
its own tables only: what a repair changes elsewhere, it changes through the module that owns it.
`agents.runtime` hands in its own checks (`registry.hand_in`), so nothing here depends on it.
"""

from api.audit.errors import MODULE, AuditError
from api.audit.issues import counts
from api.audit.registry import hand_in
from api.audit.repair import repair_ended, repair_job
from api.audit.runs import job_done, queue_due, run_ended, run_job

__all__ = [
    "MODULE",
    "AuditError",
    "counts",
    "hand_in",
    "job_done",
    "queue_due",
    "repair_ended",
    "repair_job",
    "run_ended",
    "run_job",
]

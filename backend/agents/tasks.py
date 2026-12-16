from celery import shared_task

from .engine import execute_agent_step, resume_agent_run


@shared_task(name="agents.execute_agent_step_task")
def execute_agent_step_task(run_id: str) -> str:
    run = execute_agent_step(run_id)
    return str(run.status)


@shared_task(name="agents.resume_agent_run_task")
def resume_agent_run_task(run_id: str, approved: bool) -> str:
    run = resume_agent_run(run_id, approved=approved)
    return str(run.status)

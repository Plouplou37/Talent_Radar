"""Command line of the backend: `python -m app.cli --help`.

python -m app.cli seed           load the demo data into an empty database
python -m app.cli seed --reset   drop everything, then load it again
"""

import logging

import typer

from app.core.database import SessionLocal, init_db
from app.demo import seed as demo

cli = typer.Typer(add_completion=False, help="Talent Radar backend commands.")


@cli.callback()
def main() -> None:
    """Talent Radar backend commands."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@cli.command()
def seed(
    reset: bool = typer.Option(False, "--reset", help="Drop everything first, footage included."),
) -> None:
    """Load the demo data: clubs, squads and five analysed matches each."""
    if reset:
        summary = demo.reset()
    else:
        init_db()
        db = SessionLocal()
        try:
            if not demo.is_empty(db):
                typer.echo("The database already holds data: nothing written (--reset to replace).")
                raise typer.Exit()
            summary = demo.seed(db)
        finally:
            db.close()
    typer.echo(
        f"Demo data loaded: {summary['clubs']} clubs, {summary['players']} players, "
        f"{summary['matches']} matches, {summary['events']} events "
        f"(ratings from {summary['lowest_overall']} to {summary['highest_overall']})."
    )


if __name__ == "__main__":
    cli()

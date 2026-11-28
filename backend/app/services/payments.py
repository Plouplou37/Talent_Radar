"""The payment of a package.

Two providers behind the same three steps (create, come back, check):

- **Mollie**, when `MOLLIE_API_KEY` is set: the payment is created through
  Mollie's API and paid on Mollie's own checkout page. A test key
  (`test_...`) takes no money.
- **demo**, without a key: the checkout page is a page of this application,
  which says it is a demo and charges nothing.

The package is granted when the provider says "paid", never because the
browser came back.
"""

import logging
import uuid
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import ExternalServiceError, InvalidRequestError, NotFoundError
from app.models import Checkout

logger = logging.getLogger(__name__)

MOLLIE_API = "https://api.mollie.com/v2"

PLANS: dict[str, dict[str, Any]] = {
    "scout_pro": {
        "key": "scout_pro",
        "name": "Scout Pro",
        "amount": "99.00",
        "currency": "EUR",
        "period": "month",
        "tagline": "See who is behind the card, and get in touch",
        "features": [
            "Names, clubs and full match history revealed",
            "Contact requests: the player accepts or declines",
            "Highlights, straight to the moment in the footage",
            "Unlimited shortlist and side-by-side comparison",
        ],
    }
}


def provider() -> str:
    key = settings.mollie_api_key
    return "mollie" if key and key.get_secret_value() else "demo"


def _mollie(method: str, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    key = settings.mollie_api_key.get_secret_value() if settings.mollie_api_key else ""
    try:
        response = httpx.request(
            method,
            f"{MOLLIE_API}{path}",
            json=payload,
            headers={"Authorization": f"Bearer {key}"},
            timeout=15,
        )
        response.raise_for_status()
    except httpx.HTTPError as error:
        # The provider's own text stays in the logs.
        logger.error("Mollie %s %s failed: %s", method, path, error)
        raise ExternalServiceError("The payment provider did not answer. Try again.") from error
    return response.json()


def create_checkout(db: Session, plan_key: str, return_url: str) -> dict[str, Any]:
    """A payment to make. `return_url` is the page of the application the
    payer comes back to; the order is added to it."""
    plan = PLANS.get(plan_key)
    if plan is None:
        raise InvalidRequestError("Unknown package")
    if not return_url.startswith(("http://", "https://")):
        raise InvalidRequestError("Invalid return address")

    checkout = Checkout(
        id=uuid.uuid4().hex,
        plan=plan_key,
        provider=provider(),
        amount=plan["amount"],
        currency=plan["currency"],
    )
    back = f"{return_url.rstrip('/')}/checkout/return?order={checkout.id}"
    if checkout.provider == "mollie":
        payment = _mollie(
            "POST",
            "/payments",
            {
                "amount": {"currency": plan["currency"], "value": plan["amount"]},
                "description": f"{settings.app_name} - {plan['name']}",
                "redirectUrl": back,
                "metadata": {"order": checkout.id, "plan": plan_key},
            },
        )
        checkout.provider_ref = payment["id"]
        url = payment["_links"]["checkout"]["href"]
    else:
        url = f"/checkout/demo?order={checkout.id}"
    db.add(checkout)
    db.commit()
    return {"order": checkout.id, "provider": checkout.provider, "checkout_url": url}


def get_checkout(db: Session, order: str) -> Checkout:
    checkout = db.get(Checkout, order)
    if checkout is None:
        raise NotFoundError("Order not found")
    return checkout


def pay_demo(db: Session, order: str) -> Checkout:
    """The "Pay" button of the demo checkout page."""
    checkout = get_checkout(db, order)
    if checkout.provider != "demo":
        raise InvalidRequestError("This order is paid at the payment provider")
    checkout.status = "paid"
    db.commit()
    return checkout


def refresh(db: Session, order: str) -> Checkout:
    """The state of the order, asked to the provider."""
    checkout = get_checkout(db, order)
    if checkout.provider == "mollie" and checkout.status == "open" and checkout.provider_ref:
        payment = _mollie("GET", f"/payments/{checkout.provider_ref}")
        # Mollie: open, pending, authorized, paid, failed, canceled, expired.
        status = payment.get("status", "open")
        checkout.status = "open" if status in ("pending", "authorized") else status
        db.commit()
    return checkout

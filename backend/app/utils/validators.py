import os
import re
from typing import List, Tuple


def validate_email_format(email: str) -> bool:
    """Validate email address format with regex."""
    if not email or len(email) > 255:
        return False
    # Standard email validation pattern
    pattern = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"
    return bool(re.match(pattern, email))


def validate_password_strength(password: str) -> Tuple[bool, str]:
    """Validate password strength (length, characters)."""
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter."
    if not re.search(r"\d", password):
        return False, "Password must contain at least one digit."
    return True, "Password meets strength requirements."


def validate_file_type(filename: str, allowed_types: List[str]) -> bool:
    """Validate whether file extension is among allowed types."""
    if not filename:
        return False
    ext = os.path.splitext(filename)[1].lower()
    normalized_allowed = [t if t.startswith(".") else f".{t}" for t in allowed_types]
    return ext in normalized_allowed


def validate_file_size(size: int, max_size: int) -> bool:
    """Validate whether file size is within acceptable threshold."""
    return 0 < size <= max_size

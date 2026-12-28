"""Règles des nouveaux mots de passe.

On suit les recommandations du NIST (SP 800-63B) : une longueur minimale et le
refus des mots de passe trop connus, plutôt que des règles de composition
(majuscule, chiffre, symbole) qui poussent à écrire « Motdepasse1! ».
"""

MIN_LENGTH = 8
MAX_LENGTH = 128

# Les plus fréquents des fuites publiques, à partir de 8 caractères, plus ceux
# que l'on devine pour ce projet. Comparés sans majuscules ni chiffres de fin.
_COMMON = {
    "password", "passw0rd", "password1", "password123", "motdepasse", "motdepasse1",
    "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000", "88888888",
    "123123123", "12341234", "azertyui", "azertyuiop", "azerty123", "azerty12", "qwertyui",
    "qwertyuiop", "qwerty123", "1q2w3e4r", "1qaz2wsx", "a1b2c3d4", "abcd1234", "abc12345",
    "iloveyou", "jetaime1", "sunshine", "princess", "football", "baseball", "superman",
    "starwars", "trustno1", "whatever", "computer", "internet", "bonjour1", "bonjour123",
    "doudou12", "chouchou", "marseille", "dragon123", "pokemon1", "minecraft", "fortnite",
    "welcome1", "letmein1", "changeme", "admin123", "administrateur", "administrator",
    "transcendence", "ft_transcendence", "lancelion", "excalibur",
}  # fmt: skip


def password_problem(password: str, username: str, email: str) -> str | None:
    """Renvoie le problème à afficher au joueur, ou None si le mot de passe convient."""
    if len(password) < MIN_LENGTH:
        return f"Le mot de passe doit faire au moins {MIN_LENGTH} caractères"
    if len(password) > MAX_LENGTH:
        return f"Le mot de passe doit faire au plus {MAX_LENGTH} caractères"

    lowered = password.lower()
    if lowered in _COMMON or lowered.rstrip("0123456789!?.*") in _COMMON:
        return "Ce mot de passe est trop courant"
    if len(set(lowered)) < 4:
        return "Ce mot de passe est trop répétitif"

    mailbox = email.split("@")[0].lower()
    if any(len(part) >= 4 and part in lowered for part in (username.lower(), mailbox)):
        return "Le mot de passe ne doit contenir ni ton pseudo ni ton adresse mail"
    return None

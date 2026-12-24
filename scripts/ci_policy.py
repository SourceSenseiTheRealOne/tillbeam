"""Approve only the exact reviewed CI document, including ordered action pins."""
from hashlib import sha256
from pathlib import Path
import re

APPROVED = "7cb7b3b738ee1183a72c1da3c057d11a6f61e71357f601747093ce29b44a1ace"
PINS = [
    "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
    "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce",
]

def valid(text: str) -> bool:
    uses = re.findall(r"uses: (\S+)", text)
    return uses == PINS and sha256(text.encode()).hexdigest() == APPROVED


def main() -> None:
    workflows = Path(".github/workflows")
    if list(workflows.glob("*.y*ml")) != [workflows / "verify.yml"]:
        raise SystemExit("Expected one reviewed verification workflow")
    text = (workflows / "verify.yml").read_text(encoding="utf8")
    if not valid(text):
        raise SystemExit("Unreviewed workflow. Verify permissions, triggers and action pins.")
    for unsafe in (
        "pull_request_target:", "secrets.NAME", "secrets['NAME']", 'secrets["NAME"]',
        "source .env", "uses: actions/checkout@main", "uses: actions/checkout@" + "0" * 40,
        "contents: write", "persist-credentials: true", "GITHUB_TOKEN:",
    ):
        if valid(text.replace("pull_request:", unsafe)):
            raise SystemExit("Negative policy test failed")
    print("CI policy verified")


if __name__ == "__main__":
    main()

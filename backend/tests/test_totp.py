"""TOTP math against the RFC 6238 test vectors, replay protection and backup codes (no DB needed)."""

from app import totp

# RFC 6238 Appendix B, SHA1 secret "12345678901234567890"; the 8-digit codes truncated to our 6 digits
RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"


def test_rfc6238_vectors():
    assert totp.current_code(RFC_SECRET, at=59) == "287082"
    assert totp.current_code(RFC_SECRET, at=1111111109) == "081804"
    assert totp.current_code(RFC_SECRET, at=1234567890) == "005924"
    assert totp.current_code(RFC_SECRET, at=2000000000) == "279037"


def test_verify_window_and_replay():
    s = totp.new_secret()
    now = 1_700_000_000.0
    code = totp.current_code(s, at=now)
    step = totp.verify_code(s, code, at=now)
    assert step == int(now // 30)
    assert totp.verify_code(s, code, last_step=step, at=now) is None          # the same code cannot be reused
    assert totp.verify_code(s, totp.current_code(s, at=now - 30), at=now) is not None  # clock drift tolerated
    assert totp.verify_code(s, totp.current_code(s, at=now - 120), at=now) is None     # too old
    assert totp.verify_code(s, "12345", at=now) is None
    assert totp.verify_code(s, f"{code[:3]} {code[3:]}", at=now) == step              # spaces are fine


def test_backup_codes_single_use():
    plain, hashes = totp.new_backup_codes()
    assert len(plain) == totp.BACKUP_CODES == len(set(plain))
    rest = totp.use_backup_code(hashes, plain[3].upper().replace("-", " "))
    assert rest is not None and len(rest) == len(hashes) - 1
    assert totp.use_backup_code(rest, plain[3]) is None
    assert totp.use_backup_code(hashes, "zzzz-zzzz") is None


def test_provisioning_uri_and_qr():
    uri = totp.provisioning_uri("ABCDEF234567", "user@example.com")
    assert uri.startswith("otpauth://totp/JobRadar:user%40example.com?") and "secret=ABCDEF234567" in uri
    assert totp.qr_data_uri(uri).startswith("data:image/svg+xml;base64,")


def test_challenge_roundtrip():
    tok = totp.issue_challenge(42, 3)
    data = totp.read_challenge(tok)
    assert data["sub"] == "42" and data["tv"] == 3
    assert totp.read_challenge(tok + "x") is None

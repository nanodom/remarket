from app.models import _normalize_database_url


def test_railway_postgres_urls_use_psycopg_driver():
    assert _normalize_database_url("postgresql://user:pass@host:5432/db") == (
        "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert _normalize_database_url("postgres://user:pass@host:5432/db") == (
        "postgresql+psycopg://user:pass@host:5432/db"
    )


def test_non_postgres_and_explicit_driver_urls_are_unchanged():
    assert _normalize_database_url("sqlite:///./remarket.db") == "sqlite:///./remarket.db"
    url = "postgresql+psycopg://user:pass@host:5432/db"
    assert _normalize_database_url(url) == url

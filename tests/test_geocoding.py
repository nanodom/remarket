import asyncio

import pytest

from app import main


@pytest.mark.parametrize(
    ("ciudad", "viewbox"),
    [
        ("la_serena", "-71.38,-29.68,-71.05,-29.98"),
        ("coquimbo", "-71.50,-29.76,-71.15,-30.12"),
    ],
)
def test_geocode_limita_la_busqueda_a_la_comuna(monkeypatch, ciudad, viewbox):
    solicitud = {}

    class Respuesta:
        status_code = 200

        @staticmethod
        def json():
            return [{"display_name": "Dirección de prueba", "lat": "-29.9", "lon": "-71.3"}]

    class Cliente:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def get(self, url, params):
            solicitud.update(params)
            return Respuesta()

    monkeypatch.setattr(main.httpx, "AsyncClient", Cliente)

    resultados = asyncio.run(main.geocode(q="Avenida", ciudad=ciudad))

    assert solicitud["viewbox"] == viewbox
    assert solicitud["bounded"] == "1"
    assert resultados == [{"nombre": "Dirección de prueba", "lat": -29.9, "lng": -71.3}]

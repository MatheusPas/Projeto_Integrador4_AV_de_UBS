"""Testes da API (FastAPI) com o TestClient.

O LLM é simulado pelo conftest.py e o leitor de receitas é substituído por um
falso, então nenhum teste chama o Groq.
"""
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from backend.app import main

CAMPOS_CHAT = {"resposta", "categoria", "fontes", "tokens", "latencia_ms"}


@pytest.fixture(autouse=True)
def limite_zerado():
    """Cada teste começa com o contador de requisições por IP vazio."""
    main._requisicoes.clear()
    yield
    main._requisicoes.clear()


@pytest.fixture
def cliente():
    return TestClient(main.app)


@pytest.fixture
def leitor_falso(monkeypatch):
    extrair = Mock(return_value={"medicamentos": [{"nome": "Metformina 850 mg",
                                                   "posologia": "1 comprimido após o almoço"}]})
    monkeypatch.setattr(main.receita, "extrair", extrair)
    return extrair


# ---------- GET /saude ----------

def test_saude(cliente):
    resposta = cliente.get("/saude")
    assert resposta.status_code == 200
    assert resposta.json() == {"status": "ok"}


# ---------- POST /chat ----------

def test_chat_devolve_formato_certo(cliente, llm_simulado):
    resposta = cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"})
    assert resposta.status_code == 200
    dados = resposta.json()
    assert set(dados) == CAMPOS_CHAT
    assert isinstance(dados["resposta"], str) and dados["resposta"]
    assert dados["categoria"] == "responder_geral"
    assert isinstance(dados["fontes"], list) and dados["fontes"]
    assert all(isinstance(f, str) for f in dados["fontes"])
    assert isinstance(dados["tokens"], int)
    assert isinstance(dados["latencia_ms"], int)
    llm_simulado.assert_called_once()


def test_chat_com_receita_chega_ao_modelo(cliente, llm_simulado):
    corpo = {"pergunta": "Como guardar metformina?",
             "receita": {"medicamentos": [{"nome": "Metformina 500 mg",
                                           "posologia": "1 comprimido no jantar"}]}}
    resposta = cliente.post("/chat", json=corpo)
    assert resposta.status_code == 200
    assert resposta.json()["categoria"] == "responder_personalizado"
    assert "1 comprimido no jantar" in llm_simulado.call_args.args[1]


def test_chat_encaminhamento_nao_chama_modelo(cliente, llm_simulado):
    resposta = cliente.post("/chat", json={"pergunta": "Estou com dor no peito"})
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["categoria"] == "encaminhar"
    assert "192" in dados["resposta"]
    assert dados["fontes"] == [] and dados["tokens"] == 0
    llm_simulado.assert_not_called()


def test_chat_aceita_pergunta_com_1000_caracteres(cliente):
    resposta = cliente.post("/chat", json={"pergunta": "a" * 1000})
    assert resposta.status_code == 200


@pytest.mark.parametrize("corpo", [
    {"pergunta": ""},                      # vazia
    {"pergunta": "a" * 1001},              # mais de 1000 caracteres
    {},                                    # sem o campo
    {"pergunta": None},
    {"pergunta": "Como guardar metformina?", "receita": {"medicamentos": [{"posologia": "x"}]}},
])
def test_chat_entrada_invalida_da_422(cliente, corpo, llm_simulado):
    resposta = cliente.post("/chat", json=corpo)
    assert resposta.status_code == 422
    llm_simulado.assert_not_called()


def test_chat_sem_json_da_422(cliente):
    resposta = cliente.post("/chat", content="não é json", headers={"Content-Type": "application/json"})
    assert resposta.status_code == 422


# ---------- POST /receita ----------

@pytest.mark.parametrize("nome, tipo", [
    ("receita.png", "image/png"),
    ("receita.jpg", "image/jpeg"),
    ("receita.pdf", "application/pdf"),
    ("receita.webp", "image/webp"),
])
def test_receita_aceita_tipos_permitidos(cliente, leitor_falso, nome, tipo):
    resposta = cliente.post("/receita", files={"arquivo": (nome, b"conteudo ficticio", tipo)})
    assert resposta.status_code == 200
    assert resposta.json() == leitor_falso.return_value
    leitor_falso.assert_called_once_with(b"conteudo ficticio", tipo)


@pytest.mark.parametrize("nome, tipo", [
    ("receita.txt", "text/plain"),
    ("receita.gif", "image/gif"),
    ("receita.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ("receita.html", "text/html"),
])
def test_receita_recusa_outros_tipos(cliente, leitor_falso, nome, tipo):
    resposta = cliente.post("/receita", files={"arquivo": (nome, b"conteudo", tipo)})
    assert resposta.status_code == 415
    leitor_falso.assert_not_called()


def test_receita_recusa_arquivo_maior_que_10_mb(cliente, leitor_falso):
    grande = b"0" * (main.TAMANHO_MAXIMO + 1)
    resposta = cliente.post("/receita", files={"arquivo": ("grande.png", grande, "image/png")})
    assert resposta.status_code == 413
    leitor_falso.assert_not_called()


def test_receita_aceita_arquivo_de_exatamente_10_mb(cliente, leitor_falso):
    limite = b"0" * main.TAMANHO_MAXIMO
    resposta = cliente.post("/receita", files={"arquivo": ("limite.png", limite, "image/png")})
    assert resposta.status_code == 200
    leitor_falso.assert_called_once()


def test_receita_sem_arquivo_da_422(cliente, leitor_falso):
    resposta = cliente.post("/receita")
    assert resposta.status_code == 422
    leitor_falso.assert_not_called()


# ---------- limite por IP ----------

def test_limite_por_ip_devolve_429(cliente, monkeypatch):
    monkeypatch.setattr(main, "LIMITE_POR_MINUTO", 3)
    for _ in range(3):
        assert cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"}).status_code == 200
    resposta = cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"})
    assert resposta.status_code == 429
    assert "Aguarde 1 minuto" in resposta.json()["detail"]


def test_limite_padrao_e_aplicado(cliente):
    for _ in range(main.LIMITE_POR_MINUTO):
        assert cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"}).status_code == 200
    assert cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"}).status_code == 429


def test_limite_vale_para_receita_tambem(cliente, leitor_falso, monkeypatch):
    monkeypatch.setattr(main, "LIMITE_POR_MINUTO", 2)
    arquivo = {"arquivo": ("r.png", b"x", "image/png")}
    assert cliente.post("/receita", files=arquivo).status_code == 200
    assert cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"}).status_code == 200
    assert cliente.post("/receita", files=arquivo).status_code == 429


def test_limite_nao_conta_get(cliente, monkeypatch):
    monkeypatch.setattr(main, "LIMITE_POR_MINUTO", 1)
    for _ in range(5):
        assert cliente.get("/saude").status_code == 200
    assert cliente.post("/chat", json={"pergunta": "Para que serve dipirona?"}).status_code == 200


def test_limite_e_separado_por_ip(monkeypatch):
    monkeypatch.setattr(main, "LIMITE_POR_MINUTO", 1)
    ip_a = TestClient(main.app, client=("10.0.0.1", 5000))
    ip_b = TestClient(main.app, client=("10.0.0.2", 5000))
    corpo = {"pergunta": "Para que serve dipirona?"}
    assert ip_a.post("/chat", json=corpo).status_code == 200
    assert ip_a.post("/chat", json=corpo).status_code == 429
    assert ip_b.post("/chat", json=corpo).status_code == 200


def test_limite_libera_depois_de_1_minuto(cliente, monkeypatch):
    relogio = {"agora": 1000.0}

    class TempoFalso:
        @staticmethod
        def monotonic():
            return relogio["agora"]

    monkeypatch.setattr(main, "time", TempoFalso)
    monkeypatch.setattr(main, "LIMITE_POR_MINUTO", 2)
    corpo = {"pergunta": "Para que serve dipirona?"}
    assert cliente.post("/chat", json=corpo).status_code == 200
    assert cliente.post("/chat", json=corpo).status_code == 200
    assert cliente.post("/chat", json=corpo).status_code == 429

    relogio["agora"] += 59  # ainda dentro da janela
    assert cliente.post("/chat", json=corpo).status_code == 429

    relogio["agora"] += 2  # passou de 60 s desde as primeiras chamadas
    assert cliente.post("/chat", json=corpo).status_code == 200

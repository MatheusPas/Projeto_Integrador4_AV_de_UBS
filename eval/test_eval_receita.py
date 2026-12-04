"""Confere a comparação do eval de receita, sem chamar o Groq."""
from eval.eval_receita import comparar


def test_comparar_nome_posologia_e_extras():
    esperado = [{"nome": "metformina", "posologia": "500 mg, 1 comprimido após o almoço"},
                {"nome": "aas", "posologia": "100 mg, 1 comprimido ao dia"}]
    lido = [{"nome": "Metformina 500 mg", "posologia": "1 comprimido depois do almoço"},
            {"nome": "Ácido acetilsalicílico", "posologia": "1 comprimido ao dia"},
            {"nome": "Dipirona", "posologia": "se dor"}]
    linhas, extras = comparar(esperado, lido)
    assert [(l["nome_ok"], l["posologia_ok"]) for l in linhas] == [(True, True), (True, False)]
    assert [m["nome"] for m in extras] == ["Dipirona"]

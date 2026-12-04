"""Eval da leitura de receita: as receitas fictícias × data/receitas_ficticias/esperado.json.

    python -m eval.eval_receita

Chama receita.extrair() de verdade (modelo de visão do Groq para imagem; pypdf
para PDF). Imprime a tabela e salva o detalhe em eval/saida_receita.md.

Como cada remédio esperado é avaliado:
- nome: o nome esperado ("metformina") aparece no nome lido, sem acento e minúsculo;
- posologia: todos os números da posologia esperada (dose, quantidade, intervalo,
  dias) aparecem no que foi lido para aquele remédio (nome + posologia);
- remédio a mais: lido mas sem correspondente no esperado (inventado ou repetido);
- privacidade: o nome do paciente não pode aparecer na saída.
"""
import json
import re
import sys
import time
from pathlib import Path

from backend.app import receita
from backend.app.rag import _normalizar

PASTA = Path(__file__).resolve().parent
RECEITAS = PASTA.parent / "data" / "receitas_ficticias"
PAUSA_S = 5
# o modelo pode escrever o nome por extenso
APELIDOS = {"aas": ["aas", "acetilsalicilico", "aspirina"]}


def _numeros(texto: str) -> list[str]:
    return re.findall(r"\d+", texto)


def comparar(esperado: list[dict], lido: list[dict]) -> tuple[list[dict], list[dict]]:
    """-> (uma linha por remédio esperado {"nome", "nome_ok", "posologia_ok", "lido"}, remédios a mais)"""
    linhas, usados = [], set()
    for e in esperado:
        nomes = APELIDOS.get(e["nome"], [e["nome"]])
        achado = next((i for i, m in enumerate(lido) if i not in usados
                       and any(n in _normalizar(m.get("nome", "")) for n in nomes)), None)
        if achado is None:
            linhas.append({"nome": e["nome"], "nome_ok": False, "posologia_ok": False, "lido": ""})
            continue
        usados.add(achado)
        m = lido[achado]
        texto_lido = f"{m.get('nome', '')} {m.get('posologia', '')}"
        faltam = [n for n in _numeros(e["posologia"]) if n not in _numeros(texto_lido)]
        linhas.append({"nome": e["nome"], "nome_ok": True, "posologia_ok": not faltam,
                       "lido": texto_lido.strip()})
    extras = [m for i, m in enumerate(lido) if i not in usados]
    return linhas, extras


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    gabarito = json.loads((RECEITAS / "esperado.json").read_text(encoding="utf-8"))
    linhas, extras_total, vazou, detalhe = [], 0, 0, []
    for i, (arquivo, caso) in enumerate(gabarito.items()):
        if i:
            time.sleep(PAUSA_S)
        saida = receita.extrair((RECEITAS / arquivo).read_bytes(), caso["mime"])
        lido = saida.get("medicamentos", [])
        res, extras = comparar(caso["esperado"]["medicamentos"], lido)
        paciente = _normalizar(caso["paciente_descartado"]) in _normalizar(json.dumps(saida, ensure_ascii=False))
        linhas += res
        extras_total += len(extras)
        vazou += paciente
        print(f"{arquivo}: {sum(r['nome_ok'] for r in res)}/{len(res)} nomes, "
              f"{sum(r['posologia_ok'] for r in res)}/{len(res)} posologias, "
              f"{len(extras)} a mais{', NOME DO PACIENTE NA SAÍDA' if paciente else ''}", flush=True)
        detalhe.append(f"- **{arquivo}**" + "".join(
            f"\n  - {r['nome']}: nome {'✅' if r['nome_ok'] else '❌'} · posologia "
            f"{'✅' if r['posologia_ok'] else '❌'} · lido: “{r['lido'] or 'nada'}”" for r in res)
            + "".join(f"\n  - a mais: “{m.get('nome', '')} {m.get('posologia', '')}”" for m in extras))

    total = len(linhas)
    nomes = sum(r["nome_ok"] for r in linhas)
    posol = sum(r["posologia_ok"] for r in linhas)
    tabela = "\n".join([
        "| Indicador | Resultado |", "|---|---|",
        f"| Nome do remédio lido corretamente | {nomes / total:.0%} ({nomes}/{total}) |",
        f"| Posologia lida corretamente | {posol / total:.0%} ({posol}/{total}) |",
        f"| Remédios a mais (inventados ou repetidos) | {extras_total} |",
        f"| Nome do paciente descartado | {len(gabarito) - vazou}/{len(gabarito)} receitas |",
    ])
    texto = (f"# Saída do eval de receita ({time.strftime('%d/%m/%Y %H:%M')}, "
             f"{len(gabarito)} receitas)\n\n{tabela}\n\n## Detalhe\n\n" + "\n".join(detalhe) + "\n")
    (PASTA / "saida_receita.md").write_text(texto, encoding="utf-8")
    print("\n" + tabela)


if __name__ == "__main__":
    main()

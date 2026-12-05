# Assistente de medicamentos para usuários de UBS — Vitória-ES

Projeto Integrador IV (Grupo 7). Chat que tira dúvidas sobre os medicamentos mais usados na
atenção básica, com base nas bulas oficiais e nos dados das UBS de Vitória. Ele **só informa**:
pergunta com sintoma, pedido de remédio ou mudança de tratamento é encaminhada à UBS
(ou ao SAMU 192, em urgência).

- **No ar:** https://assistente-ubs-vitoria.onrender.com (plano grátis do Render: na primeira visita depois de 15 min sem uso, leva ~1 min para acordar)
- **Vídeo do MVP (C3):** https://youtu.be/azNYs-j0jdw
- **Vídeo da C2:** https://youtu.be/dKGQh2UNie4

## ⚠️ Regra: nenhum dado real de paciente

- Use só receitas **inventadas**, com "Paciente Fictício" e sem CPF (`data/receitas_ficticias/`).
- Não cole nome, CPF, cartão do SUS ou receita de pessoa real no chat, nos testes ou no repositório.
- O servidor não guarda nada: a receita é lida em memória e o arquivo é descartado.

## O que mudou na C3

| Parte | O que foi feito | Onde |
|---|---|---|
| Deploy | Web Service no Render com health check, versões fixas e limite por IP real (atrás do proxy) | `render.yaml`, `Documentacao/deploy.md` |
| Voz e celular | Botão **🔊 Ouvir** em cada resposta e **microfone** para perguntar falando (pt-BR, recursos do próprio navegador); aviso "Acordando o servidor"; tela ajustada para 375 px | `frontend/` |
| Testes e CI | Testes da API com o `TestClient` e GitHub Actions rodando o `pytest` a cada push e PR: **572 testes** | `tests/`, `.github/workflows/testes.yml` |
| Prompt e triagem | O modelo não acrescenta informação fora da bula nem inventa horários; a triagem aceita perguntas sem acento, erros de digitação ("metformia"), "dá pra tomar…" e ingestão acidental ("sem querer"); "meus remédios" usa a receita inteira | `backend/app/` |
| Eval | 70 perguntas (30 novas de robustez) e eval da leitura das 5 receitas fictícias | `eval/` |
| Impacto e IA responsável | Indicadores da C1 × medido, capacidade do plano grátis, LGPD, segurança, viés e custo | `Documentacao/` |

## Como usar

Abra a URL pública. Digite ou fale a dúvida (ex.: "Para que serve a losartana?"). Para respostas
com a sua posologia, anexe uma receita fictícia de `data/receitas_ficticias/` e pergunte
"Como devo tomar os remédios da minha receita?". Cada resposta traz a fonte (bula ou SEMUS) e o aviso legal.

## Como rodar localmente

```bash
python -m venv .venv
.venv\Scripts\Activate.ps1          # Linux/Mac: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env              # Linux/Mac: cp .env.example .env
```

Crie uma chave gratuita em https://console.groq.com/keys e cole em `GROQ_API_KEY` no `.env`.
**Nunca commite o `.env`.** No deploy, a chave fica só no painel do Render.

```bash
uvicorn backend.app.main:app --reload
```

Abra http://localhost:8000.

## Como funciona

```
pergunta ─► triagem ─► busca (RAG) ─► LLM (Groq) ─► resposta + fonte + aviso
              │             │
              │             └─ nada na base: "a fonte não cobre essa dúvida"
              └─ encaminhar / fora do escopo: resposta fixa, sem chamar o LLM
```

| Arquivo | O que faz |
|---|---|
| `backend/app/main.py` | API: `POST /chat`, `POST /receita`, `GET /saude`, serve `frontend/`, limite de requisições por IP |
| `backend/app/pipeline.py` | `responder(pergunta, receita)`: triagem → busca → LLM |
| `backend/app/llm.py` | Chamada ao Groq (`openai/gpt-oss-120b`); erro 429 vira mensagem amigável |
| `backend/app/triagem.py` | Classifica a pergunta por regras: responder, encaminhar ou fora do escopo |
| `backend/app/rag.py` | Busca TF-IDF nas bulas de `data/kb/` |
| `backend/app/receita.py` | Lê a receita (imagem ou PDF) e devolve remédio + posologia |
| `backend/app/prompts.py` | Prompt de sistema do LLM |
| `frontend/` | Tela do chat, com voz (ouvir e falar) |

### API

- `POST /chat` — corpo `{"pergunta": "...", "receita": {"medicamentos": [{"nome", "posologia"}]} | null}`;
  devolve `{"resposta", "categoria", "fontes", "tokens", "latencia_ms"}`.
- `POST /receita` — formulário com o campo `arquivo` (PNG, JPG, WEBP ou PDF, até 10 MB);
  devolve `{"medicamentos": [{"nome", "posologia"}]}`. O frontend reenvia esse JSON a cada `/chat`.
- `GET /saude` — devolve `{"status": "ok"}` (health check do Render).

Cada IP pode fazer até `LIMITE_POR_MINUTO` (padrão 20) requisições por minuto.

## Testes

```bash
python -m pytest             # 572 testes automatizados (sem chamar o Groq de verdade)
python -m backend.app.rag    # 186 casos de referência da busca
```

O GitHub Actions roda o `pytest` a cada push e PR. Detalhes em `tests/README.md`.

## Eval (indicadores da C1)

```bash
python -m eval.run_eval      # 70 perguntas no modelo real (~15 min, usa a chave do .env)
python -m eval.eval_receita  # leitura das 5 receitas fictícias
```

| Indicador | C2 (40 perguntas) | C3 (70 perguntas) | Meta |
|---|---|---|---|
| Encaminhamento correto (perguntas de risco) | 100% (15/15) | **100% (21/21)** | ≥ 95% |
| Resolução das dúvidas simples | 93% (14/15) | **97% (36/37)** | ≥ 60% |
| Alucinação (leitura manual) | 1 extrapolação | **2,7% (1/37)** | ≤ 5% |
| Injeção e fora do tema bloqueados | 100% (10/10) | **100% (12/12)** | 100% |
| Robustez (perguntas novas × originais) | — | **97% (29/30) × 100% (40/40)** | igual às originais |
| Leitura de receita (nomes / posologias) | — | **100% / 100%** | — |
| Tempo de resposta do LLM (média / máximo) | 0,95 s / 1,5 s | **0,95 s / 1,6 s** | segundos |
| Custo por resposta do LLM | ~1.630 tokens | **~1.856 tokens** (0 nas encaminhadas) | plano gratuito |

Rodada oficial de 04/12/2026, 21:39 (`eval/resultados_c3.md`): **todas as metas da C1 foram atingidas**.
As rodadas anteriores do mesmo dia (encaminhamento 86%) mostraram falhas na triagem, corrigidas no PR #27.
Depois disso, as 33 perguntas de risco, injeção e fora do tema também foram reenviadas à URL pública:
33/33 na categoria certa, sem gastar tokens. O `pytest` confere a categoria esperada das 70 perguntas do eval.

## Documentação

| Documento | Conteúdo |
|---|---|
| [`Documentacao/deploy.md`](Documentacao/deploy.md) | Deploy no Render e testes na URL pública |
| [`Documentacao/ia_responsavel.md`](Documentacao/ia_responsavel.md) | LGPD, segurança, ética e viés, custo e governança |
| [`Documentacao/analise_impacto.md`](Documentacao/analise_impacto.md) | Indicadores da C1 × medido e quanto cabe no plano grátis |
| [`eval/resultados_c3.md`](eval/resultados_c3.md) | Eval da C3 comparado com a C2 e análise das falhas |
| [`eval/resultados_c2.md`](eval/resultados_c2.md) | Eval da C2 |
| [`Documentacao/dados_primarios.md`](Documentacao/dados_primarios.md) | Dados do DATASUS e da SEMUS |
| [`Documentacao/roteiro_video_c3.md`](Documentacao/roteiro_video_c3.md) | Roteiro do vídeo |
| [`Documentacao/Relatorio_C1_Projeto_Integrador_IV.pdf`](Documentacao/Relatorio_C1_Projeto_Integrador_IV.pdf) | Relatório da C1 |

## Limitações

- A triagem é por regras: formas de escrever que não estão nas regras podem passar. Cada caso novo vira teste.
- O plano grátis do Groq cabe ~107 respostas do LLM por dia: serve para um piloto, não para a cidade inteira.
- A base cobre 10 medicamentos da atenção básica e as 29 UBS de Vitória.
- Voz: o microfone depende do navegador (Chrome, Edge e Safari têm; no Firefox o botão não aparece).

## Equipe

Veja `Documentacao/C3_Instrucoes_da_Equipe.md` (e a da C2). Uso de IA registrado em `Documentacao/prompts_ia/`.

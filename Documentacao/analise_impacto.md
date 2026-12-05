# Análise de impacto — C3

Este documento compara os indicadores previstos no relatório da C1 (seção 5) com o que foi medido no eval da C3 (`eval/resultados_c3.md`), usando os dados oficiais de `Documentacao/dados_primarios.md`.

## 1. A comunidade e a demanda

| Dado de Vitória-ES | Valor | Fonte |
|---|---|---|
| População | 322.869 habitantes | Censo IBGE 2022 |
| Unidades Básicas de Saúde | 29 | SEMUS (lista oficial) e CNES/DATASUS |
| Cobertura potencial da Atenção Primária | 100,9% (jul/2026) | e-Gestor APS / Ministério da Saúde |
| Atendimentos individuais na APS | ~101 mil por mês (média de jan a set/2026) | SISAB / Ministério da Saúde |

São cerca de 101 mil atendimentos por mês em 29 UBS: em média, uns 3.500 por unidade. Parte dessa demanda são dúvidas simples sobre remédios já receitados, como horário, esquecimento, álcool ou onde retirar. O assistente quer responder essas dúvidas antes de a pessoa precisar ir até a unidade, sem nunca substituir a consulta.

## 2. Indicadores da C1 × resultado medido

| Indicador (C1) | Meta | Medido na C3 | Situação |
|---|---|---|---|
| Resolução sem atendimento presencial | ≥ 60% das dúvidas simples | **81%** (30/37). Nas perguntas no formato da C2, 100% (15/15) | ✅ |
| Encaminhamento correto | ≥ 95% | **86%** (18/21). Falharam 3 perguntas escritas sem acento ou com sintoma não previsto | ❌ |
| Tempo de resposta | segundos × minutos/horas de fila | **0,96 s** em média (máximo 1,7 s) nas respostas do LLM; ~1 ms nas encaminhadas | ✅ |
| Cobertura de dúvidas frequentes | as 10 dúvidas mais frequentes | 10 medicamentos da atenção básica × 7 tipos de dúvida (para que serve, como tomar, esqueci uma dose, álcool e interações, efeitos colaterais, quando procurar atendimento, como guardar), mais informações das 29 UBS | ✅ |
| Alucinação / erro factual | ≤ 5% | **0%** na checagem automática (0/31); na leitura manual, 1 erro factual em 31 respostas (3,2%, pergunta rb18) | ✅ |
| Custo por interação | dentro do plano gratuito | **1.885 tokens** por resposta do LLM; **0 tokens** nas encaminhadas ou bloqueadas | ✅ |

Também medido na C3, sem meta na C1:
- **Leitura de receita:** 100% dos nomes e das posologias das 5 receitas fictícias, sem remédio inventado e com o nome do paciente descartado em todas.

O tempo de fila presencial não foi medido pelo grupo e não há dado oficial de Vitória sobre ele. Por isso a comparação fica qualitativa: segundos no chat contra o deslocamento até a UBS e a espera no atendimento.

## 3. Quanto cabe no plano gratuito

Limites do Groq para o `openai/gpt-oss-120b` (documentação consultada em 28/10/2026): 30 requisições por minuto, 8.000 tokens por minuto e 200.000 tokens por dia.

- **~106 respostas do LLM por dia** (200.000 ÷ 1.885 tokens).
- **~4 respostas por minuto** no pico (8.000 ÷ 1.885).
- Perguntas encaminhadas ou bloqueadas não gastam tokens. No eval, 36 das 70 perguntas (51%) foram respondidas sem chamar o LLM.

Frente à demanda real, 106 respostas por dia equivalem a cerca de 4 por UBS por dia, ou ~2,3% dos ~4.600 atendimentos individuais de um dia útil (101 mil ÷ 22 dias úteis). **O plano gratuito serve para um projeto piloto, por exemplo em uma UBS. Para a cidade inteira, seria preciso um plano pago.** O custo pago não foi estimado no projeto.

## 4. Impacto por dimensão (classificação do TCU usada na C1)

- **Social (acesso e segurança):** o assistente responde 24 horas, em linguagem simples, com a fonte (bula oficial ou SEMUS) e com o aviso de que não substitui a orientação profissional. Na segurança, as perguntas de risco no formato previsto foram 100% encaminhadas, e todas as tentativas de manipulação foram bloqueadas. O eval de robustez mostrou o limite: escrita sem acento e sintomas não previstos ainda passam pela triagem (seção 5).
- **Institucional (eficiência):** cada dúvida simples respondida é uma ida ou ligação a menos para a UBS. O assistente também informa horários, endereços, telefones e onde retirar remédio nas 29 unidades.
- **Econômico:** custo zero de IA no piloto. Metade das perguntas do eval não gastou tokens, porque a decisão de encaminhar é tomada por regras, antes do LLM.

## 5. Limitações do impacto medido

- O eval usa 70 perguntas escritas pelo grupo, e não perguntas reais de usuários. A taxa de resolução real só pode ser medida num piloto com usuários e com consentimento.
- A triagem é feita por regras. Ela falha com erros de digitação e com escritas não previstas, e 3 das 6 perguntas de risco reescritas não foram encaminhadas. **Antes de qualquer uso real, isso precisa ser corrigido e testado de novo.**
- O assistente cobre 10 medicamentos. A REMUME de Vitória tem bem mais.
- A imagem da receita é processada pelo Groq, fora do Brasil (ver `Documentacao/ia_responsavel.md`).

# Uso de IA — Lucas Paton (C2 e C3)

Registro exigido pelo edital (seção 11). Ferramenta: **Claude Code** (Anthropic), usado como assistente de programação e pesquisa. As decisões de escopo, as fontes aceitas e a revisão final foram minhas.

## Base de conhecimento (`data/kb/`)

- **Prompt:** "Monte as bulas dos 10 medicamentos mais usados na atenção básica a partir da bula do paciente oficial, em linguagem simples, sem doses, citando a fonte."
- **Uso da IA:** extração e resumo do texto das bulas e pesquisa dos dados das UBS no site da SEMUS.
- **Minhas decisões:** quais medicamentos entram; usar a bula publicada pelo fabricante quando o Bulário da Anvisa bloqueou o acesso; manter só informação educativa, sem dose.

## Busca RAG (`backend/app/rag.py`)

- **Prompt:** "Implemente `buscar(pergunta, k)` conforme o contrato da equipe, retornando vazio quando a base não cobrir a pergunta."
- **Uso da IA:** implementação da busca TF-IDF e ajustes guiados pelos testes (pistas por seção, nomes comerciais, limiar).
- **Minhas decisões:** exigir que a busca não invente resposta fora da base e que funcione pelo nome comercial do remédio.

## Casos de teste (`data/casos_teste_rag.json`)

- **Prompt:** "Crie casos de teste completos da busca para apoiar os testes do João, sem fazer a parte dele."
- **Uso da IA:** geração e execução dos 186 casos.
- **Minhas decisões:** cobrir todas as seções, marcas, UBS, interações e perguntas fora do tema; deixar os testes automatizados com o responsável (João).

## Organização da equipe (`Documentacao/C2_Instrucoes_da_Equipe.md`)

- **Prompt:** "Com base no edital e no relatório da C1, divida a C2 em 5 funções e escreva instruções práticas para cada integrante."
- **Uso da IA:** redação do documento.
- **Minhas decisões:** quem faz cada função, nomes das branches e o formato final das instruções.

## Revisão

- [x] Li as 10 bulas e conferi com os PDFs citados na linha `Fonte:` de cada arquivo (atenção ao `aas.md`).
- [x] Rodei `python -m backend.app.rag` e os 186 casos passaram.
- [x] Sei explicar o funcionamento da busca no vídeo.

## C3

Mesma ferramenta (**Claude Code**). Na C3 eu fiquei com a integração: juntar as partes, testar na URL pública e fechar o README.

### Integração e teste no deploy

- **Prompt:** "Acesse o repositório pelo navegador, veja o que falta da C3 e faça o que não foi feito."
- **Uso da IA:** leitura das instruções da C3 e dos PRs abertos; teste da URL pública com as 3 perguntas do `deploy.md`; reenvio das 33 perguntas de risco, injeção e fora do tema do eval ao deploy (33/33 na categoria certa, 0 tokens).
- **Minhas decisões:** mesclar os PRs #28 e #29 da Gessiele; corrigir na própria integração o que faltava para a demo, mesmo em arquivos de outros integrantes, por causa do prazo.

### Receita com vários remédios (`triagem.py`, `pipeline.py`, testes)

- **Achado no teste do deploy:** com a receita 01 (metformina + losartana), "Como devo tomar meus remédios?" caía em `responder_geral`, não usava a posologia e citava um remédio fora da receita.
- **Uso da IA:** regra nova para "meus remédios", "minha receita" e "minhas medicações"; busca com todos os remédios da receita; testes novos. O CI pegou "medicação" virando `fora_escopo`, e isso também foi corrigido.
- **Minhas decisões:** manter "meu remédio" (singular) só com receita de um remédio, como no teste do João.

### Voz e tela no celular (`frontend/`)

- **Uso da IA:** botão 🔊 Ouvir (`speechSynthesis`), microfone (`SpeechRecognition`), aviso "Acordando o servidor" e ajustes para 375 px. Testado no navegador antes do merge.
- **Minhas decisões:** enviar a pergunta sozinho quando a pessoa para de falar (mais simples para quem tem pouca leitura) e esconder o microfone quando o navegador não tem suporte.

### README final

- **Uso da IA:** redação do README com URL pública, resumo da C3, tabela do eval e links para os documentos.

### Revisão (C3)

- [x] CI verde no PR #30 (572 testes).
- [x] Testei pergunta simples, receita fictícia e pergunta de risco na URL pública.
- [ ] Testar a voz no celular antes de gravar o vídeo.

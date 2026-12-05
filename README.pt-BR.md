<div align="center">

# ⚔️ RuneScribe

[Español](README.md) · [English](README.en.md) · **Português (Brasil)**

**HUD local de OSRS, consultas à Wiki e acompanhamento de objetivos.**

Um assistente para **Old School RuneScape**, com interface local no estilo OSRS e console, desenvolvido em Python,
com dados exportados pelo plugin **Character Snapshot** do RuneLite, memória
local e ferramentas que o modelo pode consultar durante a conversa.

![Status](https://img.shields.io/badge/status-prot%C3%B3tipo-orange)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![Plataforma](https://img.shields.io/badge/plataforma-Windows-0078D4)
![Memória](https://img.shields.io/badge/mem%C3%B3ria-SQLite%20FTS5-003B57?logo=sqlite&logoColor=white)

[Início rápido](#-início-rápido) · [Funcionamento](#-como-funciona) · [Ferramentas](#-ferramentas-do-agente) · [Próximos passos](#-próximos-passos)

</div>

---

## 🎮 O que você pode fazer?

Converse sobre seu progresso e mantenha suas preferências entre sessões:

> “Lembre que quero conseguir a Quest Cape e prefiro evitar a Wilderness.”
>
> “Confira minhas habilidades e missões. Qual objetivo devo completar a seguir?”
>
> “O que eu tinha salvo sobre Dragon Slayer?”
>
> “Consulte o preço de Abyssal whip e verifique os requisitos de Dragon Slayer II na wiki.”

- **Estado atualizado e filtrado:** acompanha o JSON do **Character Snapshot** com `watchdog` e consulta apenas os dados necessários.
- **Memória persistente:** salva metas e preferências no SQLite FTS5, com busca flexível por tokens.
- **Sete ferramentas:** consultas específicas do personagem, preços do Grand Exchange, OSRS Wiki e memória persistente.
- **Sign in with ChatGPT:** autenticação OAuth local com PKCE, renovação de tokens e armazenamento criptografado pelo Windows DPAPI.
- **Responses API:** transporte HTTP/SSE com `store: false` e `stream: true`.

**O aplicativo roda no seu PC; a inferência acontece na OpenAI.** O estado e as
memórias consultados pelo modelo são enviados como contexto dessas solicitações.
As ferramentas do personagem enviam resultados filtrados, nunca o JSON completo.
Buscas na wiki e nomes de itens são enviados às APIs públicas da OSRS Wiki.

Esta tradução abrange a documentação. A interface web e as respostas do agente
suportam `es`, `en` e `pt-BR` por meio de `#language-select` (`POST /api/language`,
salvo em `.auth/settings.json`); os comandos do console e o idioma padrão
continuam em espanhol.

## 🚀 Início rápido

### Requisitos

- Windows e Python **3.11 ou posterior**.
- Node.js **24** e npm para compilar o frontend a partir das fontes; dispensáveis para executar uma wheel com o bundle.
- Git para clonar o projeto.
- Uma conta elegível do ChatGPT com permissão para usar o plano por meio de SIWC.
- RuneLite com o plugin **Character Snapshot** instalado e ativado. Este repositório não instala o plugin.
- O JSON do personagem gerado pelo Character Snapshot na pasta que você escolher.

### Instalação

No PowerShell:

```powershell
git clone https://github.com/mauricio-castano-dev/osrs-gpt-companion.git
Set-Location osrs-gpt-companion

python -m venv .venv
Push-Location frontend
npm ci
npm run build
Pop-Location
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe main.py --install-path
```

Não é necessário ativar o ambiente nem configurar `OPENAI_API_KEY`.

### Inicie de qualquer pasta

Depois de instalar os lançadores, **abra um novo terminal** para que o Windows
carregue o PATH atualizado. De qualquer pasta, use:

```powershell
osrs-companion
osrs-companion-ui
osrs-companion --cli
```

`osrs-companion` abre uma janela nativa por padrão; `--browser` força o navegador. `--cli` mantém o chat
de console disponível. Você também pode clicar duas vezes em `osrs-companion-ui.cmd`
na pasta do projeto. Os lançadores usam caminhos absolutos para o Python de
`.venv` e `main.py`, e também são instalados em `%LOCALAPPDATA%\OSRSGPTCompanion\bin`.
O instalador adiciona essa pasta ao PATH do usuário sem duplicatas e preserva
as outras entradas. Se mover o projeto, execute a instalação novamente.

### Configure o Character Snapshot e conecte seu personagem

1. Instale e ative o plugin **Character Snapshot** no RuneLite.
2. Quando o plugin solicitar a pasta de exportação, selecione a que deseja usar. **Você escolhe a pasta**; não presuma uma localização automática dentro de `.runelite`.
3. Localize o JSON exportado. O nome do arquivo é **o nome do personagem seguido de `.json`**, e não um nome fixo do projeto.
4. Inicie o assistente com `--state-file`, informando o caminho completo desse arquivo.

Por exemplo, se você escolher `C:\OSRS\Snapshots` e seu personagem se chamar
`ExamplePlayer`, o arquivo será `C:\OSRS\Snapshots\ExamplePlayer.json`:

```powershell
osrs-companion --state-file 'C:\OSRS\Snapshots\ExamplePlayer.json'
```

Substitua a pasta e `ExamplePlayer` pelos valores da sua exportação. O nome do
arquivo não é derivado do usuário do Windows, do usuário do GitHub nem do nome
do repositório. Para vários personagens, informe o JSON desejado em cada sessão.
Mantenha as aspas quando o caminho ou o nome tiver espaços.

No primeiro uso, o navegador será aberto para entrar na conta e autorizar o uso
do plano. Elegibilidade, modelos e limites dependem da conta e das permissões concedidas.

Para verificar a instalação com **dados fictícios**, sem entrar na conta:

```powershell
osrs-companion --check-state --state-file .\examples\player.example.json
```

`examples/player.example.json` contém dados fictícios apenas para verificar a
instalação. Para usar seu estado real pela primeira vez, passe `--state-file`
apontando para `<nome_do_personagem>.json` na pasta escolhida no Character Snapshot.
O último caminho válido selecionado explicitamente fica salvo para as próximas sessões.

## 🧭 Como funciona

```mermaid
flowchart LR
    R[Character Snapshot · JSON do personagem] --> W[Monitor watchdog]
    W --> C[Estado em memória]
    U[Sua pergunta] --> A[Chat UI ou console · Responses API]
    A --> T[Ferramentas locais]
    T --> C
    T <--> M[(SQLite FTS5)]
    T --> E[OSRS Wiki · preços e busca]
    T --> A
    A --> F[Resposta e tempo relativo discreto]
```

1. O Character Snapshot exporta os dados para a pasta escolhida. O monitor carrega o JSON indicado e atualiza o cache ao detectar alterações, inclusive substituições completas do arquivo.
2. Sua mensagem é enviada ao modelo com instruções e esquemas de ferramentas.
3. O modelo pode solicitar uma ou mais funções. O Python valida os argumentos e executa somente as funções permitidas.
4. Resultados filtrados, memórias ou dados externos retornam por `function_call_output`, associado ao `call_id` original. O JSON completo do personagem nunca é enviado ao modelo.
5. O ciclo continua até uma resposta final, com limites de **8 rodadas** e **24 chamadas** por turno.

As alterações do arquivo atualizam o cache; as consultas ao modelo acontecem
durante seus turnos de conversa. O monitor acompanha a última exportação
disponível do Character Snapshot, sem verificar por conta própria se o RuneLite
continua conectado.

## 🛠 Ferramentas do agente

As funções ficam no namespace `osrs`, com esquemas JSON estritos.

| Ferramenta | Finalidade |
| --- | --- |
| `query_player_stats` | Habilidades, mundo, quick prayers e estado vital; extras opcionais de farming ativo, birdhouses, orações desbloqueadas, KC, POH, transporte e minijogos. |
| `query_player_bank` | Buscar itens e consultar equipamento e liquidez; `source=all` ou `bank` inclui até oito ofertas pessoais do GE. |
| `query_quests_and_diaries` | Missões, diários e `combat_achievements`: resumo por nível e até 25 tarefas de combate somente com uma busca específica. |
| `check_ge_price` | Consultar preços observados do Grand Exchange e a data de cada observação. |
| `search_osrs_wiki` | Buscar páginas da OSRS Wiki e consultar uma introdução verificável com seu link. |
| `save_agent_memory` | Salvar metas, preferências e planos expressos pelo usuário. |
| `recall_agent_memory` | Recuperar memórias por palavras-chave, primeiro com AND e depois com OR. |

A busca de memória usa **tokens Unicode seguros**. Primeiro exige todos
os termos (`AND`); sem resultados, procura qualquer termo (`OR`). As palavras
não precisam estar juntas. Retorna até oito memórias por relevância e data;
o agente deve verificar a pertinência das correspondências parciais.

As consultas do personagem usam o cache em RAM. Os resultados incluem `ok`,
datas de atualização e limites: até **30 itens do banco**, **40 missões** e
**30 tarefas por região**. Uma busca vazia não lista o banco. Diários sem busca
mostram apenas o estado dos níveis. Valores ausentes são distintos de zero conhecido.

Os preços vêm da API da OSRS Wiki, com até cinco correspondências e suas datas.
O catálogo de itens fica em RAM por **seis horas**. A busca na wiki retorna até
três links e a introdução da primeira página em texto simples, com um orçamento
total de **2.500 bytes**. Segue redirecionamentos; introduções com menos de
250 caracteres geram uma consulta adicional às primeiras seções. O extrato ainda
pode omitir requisitos ou tabelas de drops. As chamadas usam um `User-Agent` descritivo e uma sessão sem credenciais da OpenAI.


### Farming e progresso adicional

Com `include_slayer_and_timers=true`, farming filtra os canteiros ativos antes
de aplicar o limite: omite `EMPTY`, `Weeds` e `Compost Bin`, retornando até
**25 canteiros** com `active_count`, `empty_omitted_count`, `total_patches` e
`truncated`. Plantações `HARVESTABLE`, `DEAD` ou `GROWING` deixam de ficar ocultas
atrás de canteiros vazios. Até oito birdhouses estruturadas são preservadas
integralmente. Formatos antigos de timers mantêm o resumo genérico de até 12 entradas.

Os extras incluem `killCounts`, `activityCounts`, `minigamePoints`, `house`,
`transport` e `location`. Orações desbloqueadas aparecem em `prayers`, fora de
`player`. As ofertas do GE pertencem ao personagem e são exportadas pelo
Character Snapshot; não substituem a consulta de preços atuais do mercado.

Para Combat Achievements, use `category="combat_achievements"`. Sem `search_term`,
apenas o resumo dos seis níveis e os pontos são retornados. Uma busca por tarefa,
monstro ou nível retorna até **25 tarefas**, respeitando `status_filter`.
`category="all"` também inclui o resumo. O catálogo completo nunca é enviado.

## ⌨️ Comandos

| Comando | Ação |
| --- | --- |
| `/salir` | Fecha o console e mantém a sessão de autenticação. |
| `/estado` | Mostra um resumo local do personagem, atualização, GP e canteiros ativos, sem consultar o modelo. |
| `/memorias` | Lista as últimas 20 memórias com IDs e datas, sem consultar o modelo. |
| `/olvidar ID` | Exclui uma memória local pelo ID e informa se existia; sem chamada ao modelo. |
| `/limpiar` | Limpa o histórico em memória; preserva as memórias do SQLite. |
| `/uso` | Abre os controles de uso do ChatGPT. |
| `/logout` | Tenta revogar a sessão e remove os tokens locais. |

```powershell
# Entrar ou autorizar novamente
osrs-companion --login

# Listar os modelos disponíveis para sua conta
osrs-companion --models

# Escolher um modelo e o arquivo do personagem
osrs-companion --model SLUG --state-file 'C:\OSRS\Snapshots\ExamplePlayer.json'

# Validar o JSON sem consultar o modelo
osrs-companion --check-state --state-file 'C:\OSRS\Snapshots\ExamplePlayer.json'
```


### Comandos locais e preferências de inicialização

`/estado` mostra cinco linhas com `ok`, `lastUpdated`, nome, nível de combate,
mundo, GP equivalentes no banco/inventário e quantidade de canteiros ativos.
Se o estado estiver indisponível, informa isso sem apresentar valores antigos
como atuais. `/memorias` mostra `[#id] (created_at) tema: contenido`;
`/olvidar 3` exclui a memória com ID 3 ou informa que ela não existe. Esses
comandos não geram inferências nem entram no histórico enviado ao modelo.
O catálogo de modelos e a autenticação ainda podem acessar a rede ao iniciar.

As opções explícitas `--state-file` e `--model` têm prioridade sobre os valores
salvos em `.auth/settings.json`. Um caminho só é salvo após o JSON carregar
corretamente; `--check-state --state-file ...` também permite salvá-lo sem
consultar a OpenAI. O modelo é salvo após validação no catálogo. Se o caminho
salvo não existir mais, usa-se o caminho padrão de compatibilidade. Se o modelo
salvo não estiver disponível, seleciona-se o primeiro do catálogo. Esses valores
de fallback não substituem suas escolhas salvas. Configurações corrompidas são
ignoradas e podem ser substituídas por opções válidas.

Depois de escolher o caminho e o modelo, você pode iniciar com:

```powershell
osrs-companion
```

### Visibilidade de ferramentas e gancho para interface

O console mostra `[Consultando herramienta: query_player_stats]` com o nome
validado de cada chamada nova. `answer(question, model, history, router,
on_tool_call=None)` aceita um observador opcional que recebe `(tool_name,
ok_status)` após a execução. Erros estruturados informam `False`; um salvamento
duplicado já satisfeito continua sendo sucesso. Nomes desconhecidos usam o rótulo
de ferramenta local e informam `local`. Os argumentos não são registrados.
Chamadas repetidas com o mesmo ID não são executadas nem notificadas novamente.
Falhas do observador são informadas sem interromper o turno. A interface OSRS
usa esse gancho para os chips de ferramentas de cada resposta.

### Interface OSRS e idade do reporte

O HUD mostra personagem, combate, mundo, Quest Points, GP, habilidades, farming
e birdhouses. Atualiza a cada **3 segundos** pela API local, sem consultar o
modelo. Plantações prontas aparecem em verde, crescendo em âmbar e mortas em
vermelho. A aba de memórias permite esquecer um registro com `✕`.

O chat oferece formatação simples, links, blocos de código, chips de ferramentas,
Enter para enviar e Shift + Enter para outra linha. Limpar o chat preserva as
memórias SQLite. As respostas devem ser concisas; timestamps ficam fora do texto
do modelo, exceto quando você perguntar ou o estado estiver indisponível. O
console adiciona um rodapé discreto `↳ Instantánea: hace 8 s`; a UI usa texto
pequeno com 50–55 % de opacidade.

O endereço padrão é `http://127.0.0.1:8765`; se estiver ocupado, usa uma porta
livre. Escolha com `--port 9000` ou use `--port 0` para alocação automática.
O servidor aceita apenas conexões loopback, valida Host e Origin, exige token
CSRF de sessão em POST/DELETE e não habilita CORS externo. Não exponha esta
interface de desktop por redirecionamento de portas.

| Endpoint local | Ação |
| --- | --- |
| `GET /api/status` | Estado filtrado em RAM, modelo, idioma (`language`), caminho e tempo relativo; sem inferência. |
| `GET /api/memories` | Últimas 30 notas; com `?q=...`, até oito resultados FTS5. |
| `POST /api/memories` | Salva `{ "tema": "...", "contenido": "..." }`, com CSRF. |
| `GET /api/ge?q=...` | Preços GE diretos, sem modelo. |
| `GET /api/wiki?q=...` | Extrato e links da Wiki, sem modelo. |
| `POST /api/memories/update` | Edita `{ "id": 3, "tema": "...", "contenido": "..." }`, com CSRF e detecção de duplicatas. |
| `POST /api/memories/delete` | Exclui `{ "id": 3 }`, com token CSRF. |
| `GET /api/conversations` | Lista conversas (fixadas primeiro, busca opcional `?q=...`) e mensagens do fio ativo ou `?thread_id=N`. |
| `POST /api/conversations` | Cria uma nova conversa persistente, com CSRF. |
| `POST /api/conversations/draft` | Entra em modo rascunho limpo (`active_id: null`, histórico vazio) sem criar linha vazia no SQLite, com CSRF e bloqueio `409`. |
| `POST /api/conversations/rename` | Renomeia uma conversa existente (`{ "id": 1, "title": "..." }`), com CSRF e bloqueio `409`. |
| `POST /api/conversations/pin` | Fixa ou desafixa uma conversa (`{ "id": 1, "pinned": true }`), com CSRF e bloqueio `409`. |
| `POST /api/conversations/select` | Alterna para a conversa `{ "id": 1 }` e recarrega seu contexto em RAM. |
| `POST` / `DELETE /api/conversations/delete` | Exclui uma conversa e suas mensagens em cascata (`{ "id": 1 }`), com CSRF. |
| `GET /api/backup/export` | Exporta uma cópia JSON (`schema_version: 1`) de notas, conversas, metas e `ge_watchlist`, sem credenciais nem caminhos; sem inferência. |
| `POST /api/backup/import` | Importa uma cópia JSON de até 512 KiB em transação atômica ignorando duplicatas, com CSRF e bloqueio `409`. |
| `GET /api/session` | Resumo de progresso da sessão em RAM (tempo, XP/h, níveis, GP, QP e KC); sem inferência. |
| `POST /api/session/reset` | Reinicia a linha de base da sessão em RAM (`{}`), com CSRF; funciona durante o chat. |
| `GET /api/watchlist` | Lista até 20 itens em `ge_watchlist` sem rede; com `?refresh=1` consulta preços, imposto GE de 2 %, margem, High Alch e alertas. |
| `POST /api/watchlist` | Adiciona `{ "item_name": "...", "target_buy": ..., "target_sell": ... }`, com CSRF e bloqueio `409`. |
| `POST` / `DELETE /api/watchlist/delete` | Remove um item monitorado (`{ "id": 1 }`), com CSRF e bloqueio `409`. |
| `GET /api/alch?q=...` | Calcula lucro de High Alch por lançamento, ROI %, limite de 4 h e GP/h (1.200/h), com `&nature=...` opcional; sem modelo. |
| `GET /api/item-icon/<id>` | Proxy/cache local de ícones PNG de itens do OSRS (`1..99999`, máx. 64 KiB, LRU RAM + `.auth/icon-cache/`); sem inferência. |
| `GET /favicon.ico` / `GET /icon.svg` | Ícone nativo e favicon local do RuneScribe (`ui/runescribe.ico` e `ui/runescribe.svg`); sem inferência. |
| `GET /api/goals` | Avalia metas salvas em RAM contra o snapshot ativo (8 presets e 23 habilidades); sem inferência. |
| `POST /api/goals` | Salva uma meta `preset` ou `skill` (máx. 50) em `memories.sqlite3`, com CSRF e bloqueio `409`. |
| `POST` / `DELETE /api/goals/delete` | Exclui uma meta salva (`{ "id": 1 }`), com CSRF e bloqueio `409`. |
| `GET /api/state-files` | Lista o snapshot ativo, caminhos recentes e arquivos vizinhos válidos; sem inferência. |
| `POST /api/state-files/select` | Troca para `{ "path": "..." }`, valida o snapshot JSON e salva `recent_state_files` em `.auth/settings.json`, com CSRF e bloqueio `409`. |
| `POST /api/language` | Salva `{ "language": "es" \| "en" \| "pt-BR" }` em `.auth/settings.json`, com CSRF e bloqueio `409`. |
| `POST /api/chat/stream` | Envia `{ "message": "..." }` via SSE (`delta`, `tool`, `done`, `error`); o frontend usa `POST /api/chat` como fallback em `404`/`405`. |
| `POST /api/chat` | Envia `{ "message": "..." }`; recebe resposta, ferramentas, `metrics`, `thread` e idade do reporte. |

O histórico do chat é serializado com um lock; uma segunda consulta simultânea
retorna 409. Na interface web, as conversas persistem em `memories.sqlite3`
(até 60 mensagens por fio, enviando as últimas 12 ao modelo); o modo `--cli`
mantém o histórico apenas em memória. APIs e
páginas usam `Cache-Control: no-store`. Tokens da OpenAI não chegam ao navegador;
o token CSRF é independente e existe apenas durante a sessão local do servidor.


### Equipamento, progresso e ferramentas em tempo real

No desktop, o HUD tem três abas: **Habilidades & Runs**, **Equipo & Progreso** e **Memorias**.
A aba de progresso mostra slots ocupados de equipamento, ofertas pessoais do GE
com quantidades/preços, mestre/tarefa/sequência/pontos de Slayer, contagens de
missões, níveis de Combat Achievements e KC destacados. Dados ausentes são
indicados sem inventar valores; snapshots indisponíveis não exibem valores
antigos como atuais. As abas aceitam setas, Home e End do teclado.

Durante uma consulta, `POST /api/chat/stream` transmite ao vivo os trechos de texto (`delta`) e eventos `tool` pós-execução via SSE, enquanto `GET /api/status` (com polling de 600 ms durante o turno) expõe `busy` e `active_tools` para manter o HUD sincronizado e apoiar o fallback `POST /api/chat`. O progresso é limpo ao terminar, falhar ou limpar o histórico; os chips da resposta final permanecem.

O chat agrupa itens com `-`, `*` ou números em listas HTML, reconhece títulos
`#`/`##`/`###`, preserva blocos de código e ignora linhas vazias redundantes.
O conteúdo é criado com nós DOM e texto, nunca com `innerHTML` para dados do
personagem ou do modelo. As proteções CSP e CSRF/origem são preservadas.

### Busca instantânea no banco e troca de modelo

Em **Equipo & Progreso**, busque por nome ou itemId em **Banco & Inventario**.
Após 180 ms sem digitação, `GET /api/bank?q=...` consulta o snapshot em RAM:
não lê o JSON do disco nem chama a OpenAI, portanto não consome tokens do modelo.
Exibe quantidades, correspondências e total de objetos do banco, até 30 resultados
do banco e o inventário filtrado. As consultas aceitam até 100 caracteres; snapshots
indisponíveis não mostram dados antigos. A velocidade depende do computador;
o debounce e o transporte HTTP acrescentam latência.

O seletor no cabeçalho do chat consulta uma vez o catálogo da conta por
`GET /api/models`, mantendo-o em cache durante a sessão do servidor.
`POST /api/model` valida a seleção e salva o modelo em `.auth/settings.json`
para os próximos turnos e reinícios, preservando a conversa. A troca é bloqueada
durante uma resposta e protegida por CSRF. Se a gravação falhar, o modelo anterior
é mantido. Se o catálogo não carregar, o seletor fica oculto e o chat continua
disponível com o modelo atual. Recarregue a página para tentar novamente.

Durante o envio de uma mensagem, o estado é consultado a cada **600 ms**;
o temporizador rápido é removido tanto no sucesso quanto em caso de erro.
Fora do turno, permanece a atualização habitual a cada três segundos.

### Explorador de missões, diários e conquistas em RAM

Em **Equipo & Progreso → Misiones & Logros**, busque por missão, região ou tarefa
de diário, chefe ou tier de combate. Selecione `all`, `quests`, `diaries` ou
`combat_achievements` e filtre por `all`, `in_progress`, `incomplete` ou
`completed`. A digitação aguarda 180 ms; alterar um seletor consulta imediatamente.
Sem texto e com filtros padrão, nenhuma consulta é enviada. Respostas fora de ordem
são descartadas para manter o filtro mais recente.

`GET /api/progress?q=...&category=...&status=...` usa somente o monitor em RAM:
não lê disco, não chama o modelo nem altera o histórico. Aceita até 100 caracteres
após remover espaços externos; filtros inválidos retornam 400. Mostra até 40 missões,
30 tarefas por diário e 25 tarefas de combate, com contagens e avisos de limite.
O resumo dos diários conta tiers concluídos em relação aos tiers booleanos
exportados e mostra cada região. Snapshots indisponíveis limpam o resumo;
novas consultas não apresentam dados antigos como atuais.

As regras do monitor são preservadas: detalhes de diários exigem texto que
corresponda a região/tarefa; tarefas de combate exigem busca por nome, chefe,
ID ou tier. Selecionar apenas a categoria de combate não baixa seu catálogo.
`in_progress` se aplica a missões; diários e tarefas de combate usam concluído/pendente.
Os tiers dos diários mantêm o contexto completo mesmo com tarefas filtradas.
Resultados anteriores não são atualizados automaticamente; altere um filtro
para consultar novamente o snapshot em RAM.

### Interface retrô moderna e filtros rápidos (0.5.0)

O tema Obsidian Runic Slate & Amber Gold combina ardósia escura com dourado,
ciano, verde e violeta. Pixelify Sans e Chakra Petch dão estilo retrô aos títulos
e ao HUD; Plus Jakarta Sans mantém chat e memórias legíveis. As fontes vêm do
Google Fonts; sem conexão, há alternativas Segoe UI, Consolas e fontes do sistema.
Essas solicitações ao Google são independentes das ferramentas do agente e não
enviam o JSON do personagem nem as memórias para carregar fontes.

Há 39 sprites SVG originais de inspiração RPG integrados ao CSS por `data:`,
abrangendo as 24 habilidades, equipamento e recursos do HUD. Não são arquivos
oficiais baixados da Jagex. As habilidades usam `data-skill` e níveis de 99 ou
mais recebem `.skill-max`. Diários e tiers de combate ocupam duas colunas;
o layout se adapta a telas estreitas e respeita movimento reduzido.

**Misiones & Logros** fica logo após o banco e antes do equipamento. Os botões
**En curso**, **Misiones pendientes**, **Misiones completadas** e **Diarios pendientes**
aplicam categoria/estado imediatamente, preservando o texto da busca. Missões
mantêm os estados exportados com cores por estado; títulos de categorias vazias
são omitidos quando há resultados em outra categoria.

Os filtros sempre tentam `/api/progress`. Se falhar, uma cópia válida de
`/api/status` recebida anteriormente pode ser filtrada na memória do navegador,
com aviso visível de **respaldo parcial** e idade do reporte. A cópia dura até
recarregar a página e não usa armazenamento persistente. Ela contém no máximo
as primeiras 40 missões do reporte e resumos de diários/combate que podem omitir
tarefas. Um resultado vazio do respaldo não prova ausência de correspondências;
consulte novamente com o servidor disponível para obter o filtro completo.
Sem cópia válida, permanece o erro local habitual. Um novo snapshot inválido
desativa o respaldo anterior.

A CSP permite somente Google Fonts para estilos/fontes externos e sprites
`data:`, mantendo `script-src 'self'`, `connect-src 'self'` e nenhum `unsafe-inline`.
Os ícones usam spans/pseudoelementos; nomes continuam como texto seguro, nunca HTML.

### RuneScribe (0.5.1)

A interface se identifica como **RuneScribe · OSRS HUD & Wiki**, com rótulos
funcionais para consultas, notas, objetivos e estado. O modelo ativo aparece
como `Modelo: <slug>`. A instalação, o repositório e os comandos `osrs-companion`
/ `osrs-companion-ui` mantêm seus nomes atuais. Esta revisão altera textos e
apresentação, preservando autenticação, APIs, ferramentas, persistência e o formato
do Character Snapshot.

### Timers, dailies, notas e consultas diretas (0.6.0)

**Habilidades & Runs** mostra as etapas exportadas (`stage/stages`) e atualiza
a contagem regressiva a cada segundo quando `readyAt` é uma data de texto válida.
Ao vencer, a ficha fica verde com «Listo para recoger», mesmo se o reporte ainda
indicar `GROWING`; `DEAD` mantém o estado sem contador. Sem data válida, aparecem
somente estado e etapas disponíveis. O contador é uma estimativa baseada no reporte
e relógio local; não consulta o jogo nem calcula horário a partir das etapas.
**Dailies** inclui somente entradas com `unlocked: true`, distingue pendente/reclamado
e mostra `claimedCount / max` quando disponível. Não calcula resets pelo calendário:
depende da próxima exportação do Character Snapshot.

Em **Memorias**, crie notas com tema de até 200 caracteres e conteúdo de até 8000.
`POST /api/memories` salva no SQLite, rejeita texto vazio/nulo e evita duplicatas
exatas. Exige CSRF; durante um turno de chat retorna 409. O filtro usa
`GET /api/memories?q=...`, até 300 caracteres, FTS5 por tokens (AND com alternativa
OR), retornando até oito correspondências. Sem filtro, mostra as últimas 30 notas.
A digitação aguarda 180 ms e respostas atrasadas são descartadas. Rascunhos são
preservados se o salvamento falhar. Salvar, buscar e excluir manualmente não
chama o modelo nem altera o histórico. As ferramentas do agente continuam podendo
recuperar as notas salvas.

**Equipo & Progreso → Oráculo GE & Wiki** consulta diretamente `GET /api/ge?q=...`
ou `GET /api/wiki?q=...` com texto de 1 a 100 caracteres. Usa as APIs públicas da
OSRS Wiki pelo cliente existente, sem enviar turno ao modelo. Preços incluem
compra/venda instantânea observada, idade, limite de 4 h e High Alch quando
disponíveis; campos ausentes aparecem como «—». Não são ofertas garantidas.
A Wiki mostra extrato de texto e links HTTPS restritos ao domínio exato da OSRS Wiki.
É necessária conexão; erros externos retornam 502 sem detalhes internos.
O navegador consulta apenas o servidor loopback, mantendo `connect-src 'self'`.

### Painel animado de conversas, rascunho limpo, fixação e busca (0.17.0)

`memory_db.py` adiciona migração idempotente da coluna `pinned` em `chat_threads`, prévia `last_message` em linha única (até 90 caracteres), títulos locais inteligentes com `derive_thread_title` (removendo saudações e prefixos em `es`/`en`/`pt-BR` com corte por palavra em `<= 48` caracteres), busca parametrizada via `GET /api/conversations?q=...` (`LIKE ? ESCAPE '\'` em títulos e mensagens), renomeação (`POST /api/conversations/rename`), fixação (`POST /api/conversations/pin`) e modo rascunho sem linhas vazias (`POST /api/conversations/draft`), com CSRF, bloqueio `409`, compatibilidade de `pinned` em backups `schema_version: 1` e zero chamadas ao modelo.

No frontend, `ConversationPanel.tsx` e `ChatView.tsx` substituem o seletor básico por um painel animado `.thread-panel` (CSP estrita, zero `style=` inline e zero `<img>`) com busca instantânea `#thread-search`, grupos **Fixadas** e **Recentes**, prévias, contagem de mensagens, horários relativos, renomeação inline e confirmação em 2 etapas ao excluir. Versão `0.17.0` alinhada em `pyproject.toml` e `frontend/package.json`.

### Ícones de itens do OSRS e ícone nativo do aplicativo (0.16.0)

`item_icons.py` (`ItemIconCache`) busca ícones PNG de itens do OSRS de forma isolada (`trust_env=False`, sem credenciais, `allow_redirects=False`), valida inteiros estritos `1..99999`, assinatura PNG e limite de 64 KiB, e mantém uma LRU em RAM (512 entradas), cache negativo (300 s) e gravação atômica em `.auth/icon-cache/` (limite de 1.000 arquivos). `web_app.py` serve os ícones em `GET /api/item-icon/<id>` preservando `img-src 'self' data:`, `nosniff` e zero chamadas ao modelo, além de servir `ui/runescribe.ico` e `ui/runescribe.svg` em `/favicon.ico` e `/icon.svg` (vinculados em `frontend/index.html`) e configurar `SetCurrentProcessExplicitAppUserModelID('RuneScribe.OSRSCompanion')` junto com `webview.start(..., icon=...)` no Windows.

No frontend, `ItemIcon` (`frontend/src/components/ui/item-icon.tsx`, zero `style=` inline e fallback em `onError`) exibe ícones locais no Banco, Inventário, Equipamento (com fallback `GameIcon`), Ofertas GE, Oráculo GE, High Alch e Monitoramento GE (usando `item_id` do OSRS sem colidir com o `id` de linha SQLite em `market.py`, `osrs.ts` e `MarketPanel.tsx`). A versão `0.16.0` fica alinhada em `pyproject.toml` e `frontend/package.json`.

### Polimento visual OSRS, ordem 3×8 de habilidades e terminologia em inglês (0.15.0)

`section.tsx`, `dropdown-menu.tsx`, `button.tsx` e `globals.css` unificam transições suaves de *hover* (`180 ms`), seções recolhíveis animadas (`Section` mantendo `forceMount` com `.collapsible-inner` via `grid-template-rows`, além de `<details>` nativos com rotação de seta), menu suspenso escuro animado sem borda branca com cabeçalhos dourados e anéis de foco apenas em `:focus-visible` (sem contornos azuis ao clicar), respeitando `prefers-reduced-motion: reduce`.

Em **Habilidades & Runs**, `SkillsGrid.tsx` ordena as habilidades na ordem exata **3×8** do OSRS com 23 emblemas redesenhados em `sprites.css` (mantendo os 39 sprites SVG `24×24` distintos com `stroke="#090d16"` e zero tags `<img>`), enquanto `RunsTracker.tsx` e `i18n.ts` separam **Árvores frutíferas** (`Fruit trees` / `Árboles frutales`) de `Tree patches` regulares e `Outros cultivos`. Em `inference.py`, `SYSTEM` exige manter nomes próprios do OSRS sempre em inglês original sem alterar o protocolo SIWC, com a versão `0.15.0` alinhada em `pyproject.toml` e `frontend/package.json`.

### Persistência de janela nativa e cópias de segurança JSON (0.14.0)

`main.py` e `web_app.py` salvam de forma atômica `window_always_on_top` e `window_mode` (`compact`/`wide`) em `.auth/settings.json` (ignorando valores corrompidos). Ao abrir a janela `pywebview` em `serve()`, o tamanho e o estado de fixação são restaurados automaticamente; `POST /api/window` continua disponível durante o chat e reverte em caso de `OSError`.

Em **Memorias**, `BackupPanel.tsx` (`<details>` nativo, zero `style=` inline, zero tags `<img>`) exporta (`GET /api/backup/export`) e importa (`POST /api/backup/import`, limite de 512 KiB com drenagem limitada em `413`, CSRF e bloqueio `409`) uma cópia JSON `schema_version: 1` com notas, conversas, metas e `ge_watchlist`, validada antes da gravação em transação atômica no `memory_db.py`, ignorando duplicatas e respeitando os limites de 50 metas e 20 itens no GE. Credenciais, tokens e caminhos locais nunca são exportados. Versão `0.14.0` alinhada em `pyproject.toml` e `frontend/package.json`.

### Monitoramento GE, calculadora de High Alch e progresso da sessão (0.13.0)

Em **Equipo & Progreso**, `MarketPanel.tsx` reúne duas ferramentas locais sem chamadas ao modelo: **Monitoramento GE** (`ge_watchlist` em `memories.sqlite3`, até **20 itens** com unicidade sem distinção de maiúsculas e alertas opcionais `target_buy`/`target_sell`, além de botão de 1 clique em `DirectOracle.tsx`) e a **Calculadora de High Alch** (`GET /api/alch?q=...&nature=...`). `market.py` calcula o imposto de 2 % do GE (isento `< 50 GP`, teto `5.000.000 GP`), margem líquida, alertas de compra/venda, lucro por lançamento, ROI %, lucro por limite de 4 h e GP/h a **1.200 lançamentos/h** com o preço observado de Nature rune ou valor manual (`1..10000`). `GET /api/watchlist` não consulta o provedor de preços, exceto com `?refresh=1`.

Em **Habilidades & Runs**, `SessionProgressCard.tsx` e `session_tracker.py` acompanham em RAM (sem leituras de disco) tempo decorrido, XP ganha, XP/h, níveis ganhos, delta líquido de GP (moedas + platinum tokens), Quest Points, deltas por habilidade e abates de chefes (até 12) a partir de `StateMonitor.snapshot()`, reiniciando automaticamente ao trocar `state_file` ou manualmente via `POST /api/session/reset` (inclusive durante o chat). A interface usa `<details>` nativo, zero `style=` inline, zero tags `<img>`, CSP estrita e versão `0.13.0` alinhada em `pyproject.toml` e `frontend/package.json`.

### Planejador de metas em RAM e code-splitting do Vite (0.12.0)

Em **Equipo & Progreso**, `GoalsPlanner.tsx` permite fixar qualquer uma das **8 metas predefinidas** de OSRS ou adicionar metas personalizadas para as **23 habilidades canônicas** (`2..99`), salvas na tabela `goals` de `memories.sqlite3` (até **50 metas**, com índices únicos parciais e verificação transacional de duplicatas). `goals.py` avalia cada meta em RAM usando `StateMonitor.snapshot()` —cobrindo >40 missões, aliases (`Desert Treasure` / `Monkey Madness`), diários e snapshots indisponíveis— sem leituras de disco nem chamadas ao modelo. A interface usa `<progress>` e `<details>` nativos (zero `style=` inline e zero tags `<img>`), consome `GET /api/goals`, `POST /api/goals` e `POST`/`DELETE /api/goals/delete` (com CSRF, validação `400` e bloqueio `409`) e inclui um botão de 1 clique (**Pedir rota**) para enviar os requisitos pendentes ao chat.

`frontend/vite.config.ts` configura `rolldownOptions.output.codeSplitting.groups` (`react-vendor`, `markdown-vendor`, `ui-vendor`), emitindo 5 chunks JS em `frontend/dist/assets/*.js`, todos abaixo de **500 kB** sem avisos do Vite, preservando pré-renderização síncrona, CSP estrita, bundles JS sem token CSRF e alinhamento da versão `0.12.0` em `pyproject.toml` e `frontend/package.json`.

### Alertas ao vivo de Farming/Birdhouses e seletor multi-personagem (0.11.0)

**Farming & Birdhouses** exibe um emblema verde (`.ready-pill`) quando há plantações ou birdhouses prontos e adiciona o botão opcional `#run-alerts-toggle`, salvo em `localStorage` em `runescribe.run_alerts` (desativado por padrão). Quando ativado, cada novo item pronto dispara uma única vez por arquivo um toque sintetizado via Web Audio API (`frontend/src/lib/alerts.ts`, sem assets externos e com CSP intacta), um banner descartável `.run-alert-banner` e uma notificação opcional via `Notification` caso o navegador já tenha permissão—tudo localmente e sem chamadas ao modelo.

O menu superior (`TopAppBar.tsx`) permite trocar de personagem em tempo real sem reiniciar a aplicação via `GET /api/state-files` (combinando o arquivo ativo, até 10 rotas em `recent_state_files` de `.auth/settings.json` e até 20 arquivos `.json` vizinhos validados na pasta ativa, excluindo arquivos de configuração) e `POST /api/state-files/select` (protegido por CSRF e bloqueio `409` durante o chat). `is_character_snapshot_file` e `StateMonitor.switch_path` validam o JSON (`.json` regular de até 1 MiB, `utf-8-sig`, chaves do Character Snapshot e `allow_nan=False`), redirecionam o `watchdog` ao mudar de pasta e revertem para o arquivo anterior em caso de falha de carregamento ou gravação, atualizando imediatamente `GET /api/status` no HUD.

### Sprites 24×24, streaming SSE ao vivo e internacionalização (0.10.0)

`frontend/src/styles/sprites.css` refina os **39 sprites SVG originais** (`data:image/svg+xml`, `viewBox="0 0 24 24"`, contornos escuros `#090d16` em 45 seletores `.icon-*` com aliases) e remove `image-rendering: pixelated` em `globals.css`, mantendo zero tags `<img>` e a política CSP intacta.

`POST /api/chat/stream` transmite tokens ao vivo a partir de `response.output_text.delta` em `inference.py` via SSE (`text/event-stream; charset=utf-8` com eventos `delta`, `tool`, `done` persistido com `tools_used`/`metrics`/`thread_id`/`threads` e `error` sanitizado). Valida origem, CSRF, payload e bloqueio não bloqueante `409` antes de enviar cabeçalhos SSE, limpando `active_tools` e liberando o lock em `finally`. Se o servidor retornar `404` ou `405`, o frontend recorre automaticamente a `POST /api/chat`.

A interface React e as respostas do modelo suportam **es**, **en** e **pt-BR** por meio de `#language-select` (`frontend/src/lib/i18n.ts`), `POST /api/language` (com CSRF e bloqueio `409`), gravação atômica em `.auth/settings.json`, exposição de `language` em `GET /api/status` e `LANGUAGE_DIRECTIVES` em `inference.py`, preservando espanhol como padrão e o protocolo SIWC.

### Conversas persistentes, edição de notas e métricas (0.9.0)

A interface web persiste múltiplas conversas em `memories.sqlite3` por meio de
`chat_threads` e `chat_messages` (`PRAGMA foreign_keys = ON` e exclusão em
cascata `ON DELETE CASCADE`). Ao iniciar, o servidor restaura a conversa mais
recente e carrega até **12 mensagens** no contexto enviado ao modelo, retendo
até **60 mensagens** por conversa. Pela barra de conversas do chat é possível
alternar fios, criar um novo (`Nueva`, com título automático a partir da
primeira mensagem) ou excluir o atual (`Eliminar`); `/limpiar` limpa as
mensagens da conversa ativa.

Em **Memorias**, cada nota conta com edição direta *inline* (`Editar`,
`Guardar cambios`, `Cancelar`) via `POST /api/memories/update`, com detecção
de duplicatas e reindexação FTS5. Mutações de persistência retornam `409`
enquanto houver um turno de chat em andamento.

Cada resposta do assistente inclui métricas discretas dentro do bloco recolhível
fechado por padrão em `MessageBubble.tsx`: duração (`ms` ou `s`), número de
rodadas e contagem de tokens (`Entrada`, `Salida`, `Total`) capturados de
`response.completed` quando disponíveis, mantendo intacto o protocolo SIWC.

### Polimento de UX, legibilidade e seções recolhíveis (0.8.1)

A interface React substitui `Pixelify Sans` por **Chakra Petch** em títulos,
níveis e controles do HUD, mantendo **Plus Jakarta Sans** no corpo e no chat sem
alterar a política CSP. Os textos visíveis omitem detalhes internos (`RAM`,
`FTS5`, `SQLite` ou identificadores crus de funções): durante um turno o
indicador exibe um status geral, e cada resposta agrupa as ferramentas executadas
em um bloco recolhível fechado por padrão (`Consultas realizadas (N)`) com
rótulos legíveis em espanhol, sprites e aviso `· sin datos` em caso de falha.

As cinco seções principais (**Habilidades**, **Farming & Birdhouses**,
**Misiones & Logros**, **Oráculo GE & Wiki** e **Notas y objetivos**) são
recolhíveis, abrem por padrão e mantêm seu conteúdo montado (`forceMount`) para
preservar os IDs semânticos pré-renderizados. **Farming & Birdhouses** separa os
canteiros ativos em **Herb patches**, **Tree patches** e **Otros cultivos**
(quando presentes), além de um bloco próprio para **Birdhouses**. Botões, fichas,
linhas e ícones de seta incluem transições suaves e estados *hover*, desativados
automaticamente com `prefers-reduced-motion: reduce`.

### Janela nativa e controles ao vivo (0.8.0)

No Windows, `osrs-companion` abre uma janela própria com **pywebview e Microsoft
Edge WebView2**. Instale o runtime WebView2 da Microsoft se estiver indisponível.
A janela inicia em **440×860**, permite redimensionamento e tem mínimo de
360×580. **Pin** a mantém sempre visível ao lado do RuneLite. O menu alterna
entre **Vista Sidekick móvil (440px)** e **Vista Escritorio (1180px)**, ambas
com altura de 860. Os controles funcionam durante o chat e não invocam o modelo.
Pin e modo de visualização são salvos em `.auth/settings.json` (`window_always_on_top` e `window_mode`); as dimensões informadas correspondem
à visualização escolhida, não ao redimensionamento manual.

`osrs-companion --browser` força o navegador externo. Se pywebview ou WebView2
não puderem iniciar, o navegador abre automaticamente e os controles de janela
ficam desabilitados. Fechar a janela nativa encerra o servidor HTTP e libera a
porta. No modo navegador, encerre o servidor com Ctrl+C. Esta versão abre uma
janela nativa pelo Python; não inclui um `.exe` independente.

`GET /api/window` retorna `window` com `native`, `always_on_top`, `mode`, `width`
e `height`; `/api/status` também o inclui. `POST /api/window` aceita, por exemplo,
`{"always_on_top": true}` ou `{"mode": "wide"}`, mantendo as verificações de
loopback, Host, Origin, Sec-Fetch-Site e CSRF. Seu lock é independente do chat.

### Interface React modular e layout Sidekick (0.7.0)

A interface principal fica em `frontend/src/`: React 19, TypeScript estrito,
Vite, Tailwind v4 e componentes shadcn/ui gerados com a CLI oficial, usando Radix
UI e Vaul. Preserva 39 sprites SVG em `styles/sprites.css` e separa API, tipos,
hooks, layout, chat, personagem, progresso, oráculo e notas.

Janelas com menos de 1024 px mostram cinco acessos inferiores: **Chat**,
**Personaje**, **Progreso**, **Oráculo** e **Notas**. No desktop permanecem três
abas à esquerda e chat à direita. O banco abre em drawer modal; equipamento,
ofertas, Slayer, diários e tiers são recolhíveis. O menu superior abre banco,
oráculo e notas e mostra o arquivo conectado. Modelo e limpeza do chat mantêm
os contratos de API. Não é um aplicativo móvel remoto: o servidor continua
restrito ao computador local.

`npm run build` verifica TypeScript, compila em `frontend/dist/` e pré-renderiza
o HTML inicial com React. O navegador hidrata esse HTML e preserva formulários
ao navegar. Vaul é ativado após a hidratação. O chat usa Markdown seguro, sem HTML
cru nem imagens. Consultas cancelam solicitações anteriores; o estado atualiza a
cada 3 s ou 600 ms durante o chat. O respaldo do navegador continua parcial.

Python serve `/assets/*.js`, `.css` e `.svg` somente após resolver os caminhos
e verificar que ficam dentro de `frontend/dist/`. MIME seguro, CSP, CSRF, origem
e `no-store` permanecem. `/app.js`, `/app.css` e `ui/` mantêm compatibilidade e
os 34 testes DOM antigos. Sem build completo, a interface anterior é usada.
Uma wheel criada após o build inclui assets compilados e dispensa Node para uso.
Ao instalar de um clone, compile o frontend antes.

Desenvolvimento preservando a origem Python e CSP:

```powershell
Push-Location frontend
npm ci
npm run build
npm test
# Opcional: recompilar e pré-renderizar ao salvar arquivos
npm run dev
Pop-Location
```

`npm run dev` observa e recompila; continue abrindo o endereço loopback do Python.
Não inicia servidor Vite HMR para a API nem altera verificações de origem.
Recarregue a página após o build.

O `.mcp.json` local (ignorado pelo Git) contém:

```json
{"mcpServers":{"shadcn":{"command":"npx","args":["shadcn@latest","mcp"]}}}
```

Ative em um cliente MCP compatível; não é necessário para executar RuneScribe.
Foi usada a CLI porque não havia conexão MCP de shadcn disponível. Aliases ficam
em `components.json` e `tsconfig.json`. Referências:
[MCP oficial](https://ui.shadcn.com/docs/mcp),
[shadcn com Vite](https://ui.shadcn.com/docs/installation/vite).

## 🗂 Estrutura do projeto

```text
osrs-gpt-companion/
├── auth.py              # OAuth, PKCE, identidade, DPAPI e renovação
├── web_app.py           # Loopback API + CSRF
├── launcher.py          # Windows PATH
├── pyproject.toml       # Console entry points
├── frontend/            # React + TypeScript + Vite + shadcn/ui
│   ├── src/             # API, types, components, features, styles
│   ├── package-lock.json
│   └── dist/            # Production bundle (generated)
├── ui/                  # Legacy compatibility HTML / CSS / JS
├── test_frontend.py     # Optional JS rendering tests
├── tests/ui.test.cjs     # Synthetic DOM, no browser
├── test_web_app.py      # Local API tests
├── test_app_shell.py    # Freshness + launchers
├── main.py              # Console e ciclo de vida do monitor
├── inference.py         # Responses API, SSE e ciclo de ferramentas
├── state_monitor.py     # Cache do JSON e eventos de arquivos
├── memory_db.py         # Memória persistente SQLite FTS5
├── goals.py             # Avaliação de metas em RAM (8 presets e 23 habilidades)
├── market.py            # Imposto GE (2 %), High Alch e avaliação de watchlist
├── session_tracker.py   # Progresso de sessão em RAM (XP/h, GP, QP e KC)
├── tools.py             # Esquemas e execução das sete ferramentas
├── wiki_client.py       # Preços, busca e cache do catálogo
├── osrs_reader.py       # Leitor anterior mantido por compatibilidade
├── test_agent.py        # Testes do agente e do monitor
├── test_queries.py      # Filtros, limites, rotas e busca FTS5
├── test_goals.py        # Testes do planejador de metas
├── test_market_session.py # Testes de watchlist GE, High Alch e sessão em RAM
├── test_backup_window.py # Testes de persistência de janela e cópias JSON
├── test_wiki_client.py  # APIs simuladas, cache e User-Agent
├── test_companion.py    # Testes de autenticação e compatibilidade
├── examples/
│   └── player.example.json
├── requirements.txt
├── README.md            # Espanhol
├── README.en.md         # Inglês
├── README.pt-BR.md      # Português do Brasil
└── CHANGELOG.md
```

## 🔐 Dados locais

| Localização | Conteúdo |
| --- | --- |
| `.auth/host.json` | Identificador persistente da instalação. |
| `.auth/profile.dpapi` | Credenciais criptografadas para o usuário atual do Windows. |
| `.auth/settings.json` | Último caminho de estado válido, `recent_state_files` (até 10 caminhos `.json`), modelo, idioma (`es`, `en`, `pt-BR`), `window_always_on_top` e `window_mode`; gravação atômica. |
| `memories.sqlite3` | Metas, preferências, metas salvas do planejador (até 50), `ge_watchlist` (até 20 itens) e conversas da interface web (até 60 mensagens por fio); **sem criptografia**. |
| Cache do catálogo | Mapping de itens da OSRS Wiki em RAM; expira após seis horas. |
| `<nome_do_personagem>.json` | Dados exportados pelo Character Snapshot na pasta escolhida. |

O Git exclui credenciais, bancos de dados locais, arquivos dos personagens,
ambientes Python e backups. Os exemplos publicados são fictícios. No modo `--cli`,
o histórico mantém as últimas seis trocas apenas em memória; na interface web,
as conversas persistem em `memories.sqlite3` (até 60 mensagens por fio, com as
últimas 12 enviadas ao modelo). A memória persistente armazena o que é enviado
à ferramenta ou anotado manualmente; não grava automaticamente uma transcrição
de todas as conversas.

`store: false` é um parâmetro da API. Isso não significa que a inferência aconteça
offline ou que os resultados das ferramentas permaneçam exclusivamente no seu PC.

## 🧪 Testes

```powershell
.\.venv\Scripts\python.exe -m unittest -v
```

Os testes usam arquivos temporários, tokens fictícios e respostas simuladas.
Não precisam de uma sessão do ChatGPT nem consomem seu plano. Verificam o monitor,
SQLite FTS5 por tokens, filtros e limites de resultados, autenticação, argumentos
de ferramentas, limites de execução e SSE. As APIs externas são simuladas para
verificar `User-Agent`, cache, datas, extratos e erros sem acesso à rede.
Os testes de DPAPI precisam de acesso ao perfil de criptografia do usuário do Windows.

O cliente aceita conexões que omitem `Content-Type` quando o corpo contém eventos
SSE válidos. Rejeita eventos malformados e respostas sem confirmação de conclusão;
chamadas incompletas de ferramentas não são executadas.

Node é necessário para compilar o frontend a partir das fontes. `npm test`
em `frontend/` executa 32 testes React com Vitest e DOM simulado. Os 34 testes
DOM antigos permanecem em `tests/ui.test.cjs` e também são chamados por Python
quando Node está disponível. A suíte Python tem 142 testes; a verificação do
bundle exige executar `npm run build` antes.

## 📌 Alcance atual

- Interface local no estilo OSRS e console para Windows; um perfil do ChatGPT por instalação.
- O arquivo deve conter um objeto JSON de até **1 MiB**.
- As ferramentas expõem resultados filtrados. `snapshot()` permanece disponível para verificações locais e não é exposto ao modelo. Os resultados necessários continuam sendo reenviados durante o turno com `store: false`.
- Mudanças de preferência são salvas como novos registros com data.
- Consultas com falha não são repetidas automaticamente; memórias já salvas são preservadas.
- As descrições orientam o modelo sobre quando consultar o estado, mas não garantem que ele faça isso em toda resposta.
- As ferramentas de consulta externa se limitam à OSRS Wiki e à sua API de preços; não há navegação web geral nem controle do jogo.
- Falhas de API retornam erros explícitos; o agente deve reconhecer que não conseguiu verificar o dado.

## 🗺 Próximos passos

- [x] Consultas específicas de habilidades, itens e missões para reduzir o contexto.
- [x] Integração de consultas à OSRS Wiki e aos preços do Grand Exchange.
- [x] Seleção do arquivo do personagem pela CLI e persistência de caminho/modelo.
- [x] Listagem e exclusão local de memórias por ID.
- [x] Edição direta de memórias existentes.
- [x] Nomes das ferramentas executadas, callback para UI e consulta local do estado.
- [x] Métricas detalhadas de consumo por consulta.

As tarefas marcadas estão implementadas; as pendentes são melhorias planejadas.

## 🤝 Desenvolvimento e documentação

Mudanças de comportamento devem incluir testes relevantes e atualizações das
três versões do README e do [histórico de mudanças](CHANGELOG.md), atualmente
mantido em espanhol. O README em espanhol é a versão de referência. Cada
tradução deve descrever o funcionamento atual; propostas ficam na lista de
próximos passos.

Ao relatar um problema, informe o comando, a mensagem de erro e a versão do
Python. Compartilhe apenas exemplos fictícios ou dados que deseja tornar públicos.

## 📚 Referências

- [Sign in with ChatGPT: registro e autenticação](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)
- [SIWC: modelos e inferência](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)
- [SIWC: limitações atuais](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)
- [Responses API: function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [watchdog](https://python-watchdog.readthedocs.io/en/stable/quickstart.html)
- [SQLite FTS5](https://www.sqlite.org/fts5.html)
- [OSRS Wiki: Real-time Prices](https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices)

---

Projeto independente, sem afiliação oficial com a Jagex ou a OpenAI.

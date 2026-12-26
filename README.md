# Seu Mundo Neste Momento

© 2026 VDMTX. Direitos reservados sobre os componentes originais de titularidade de VDMTX. Projeto sem licença de código aberto. Consulte [Direitos autorais / Copyright](COPYRIGHT.md).

Monitor global estático para GitHub Pages. O projeto consulta fontes públicas, mostra origem e horário de cada leitura e nunca substitui uma fonte indisponível por valores aleatórios.

## O que está funcional

- Globo 3D com mapa 2D automático para aparelhos sem WebGL.
- Ícones vetoriais próprios e consistentes no mapa 2D, no globo 3D, na lista de categorias e no feed; o desenho identifica a situação e a borda colorida identifica a gravidade. Em escala global, ocorrências próximas da mesma categoria são agrupadas para reduzir sobreposição e preservar desempenho.
- Temas claro e escuro com preferência salva no navegador; o mapa 2D troca de cartografia e contraste conforme o tema.
- Campo térmico contínuo no mapa 2D e no globo 3D, derivado da grade NOAA/NCEP GFS 0,25° obtida pelo NOMADS. A textura usa a grade nativa; a leitura interativa usa uma redução de 1°, com escala em Celsius e horário da rodada.
- Terremotos, anéis sísmicos, eventos naturais, desastres GDACS e alertas ativos de tsunami.
- Posição e trilha recente da ISS.
- Índice Kp, Bz, vento solar e previsão NOAA OVATION de auroras.
- Camadas opcionais de temperatura global e qualidade do ar.
- Linha astronômica aproximada de dia/noite.
- Imagem diária VIIRS do NASA GIBS, carregada somente quando solicitada.
- 4.589 estados, províncias e subdivisões do Natural Earth, representados por pontos administrativos carregados sob demanda; um clique filtra o cache recente de notícias e oferece busca externa quando não há correspondência.
- Camada opcional “Conflitos na imprensa”, limitada a manchetes das últimas 24 horas no idioma selecionado e geolocalizada somente quando há menção explícita a um estado, província ou país. Seus pontos são referências editoriais, não coordenadas militares.
- Clima pontual, diretório externo de câmeras públicas e alertas críticos locais do navegador enquanto o site está aberto.
- Indicador de frescor por fonte, distinguindo horário de publicação e horário da última consulta do monitor.
- Página permanente de metodologia e integridade, em português, inglês e espanhol, com intervalos, limitações, critérios de risco, regras para conflitos e incidentes sensíveis, privacidade e canal público de correções.
- “Meu Mundo” local e sem cadastro: até 20 estados, províncias ou países de referência, categorias prioritárias, filtro opcional no mapa e preferência entre mapa 2D e globo 3D. As escolhas ficam somente no navegador.
- Ficha detalhada de cada ocorrência com categoria, indicador, fonte, horário, coordenadas e link original.
- Compartilhamento contextual com fonte e horário, usando o menu nativo do aparelho ou cópia para a área de transferência.

## Fontes e intervalos

- USGS: terremotos de magnitude 2,5 ou maior nas últimas 24 horas; navegador a cada 5 minutos.
- NASA EONET: eventos naturais abertos; navegador a cada 5 minutos.
- GDACS: ciclones, inundações, vulcões, secas e incêndios; snapshot do GitHub Actions a cada 15 minutos.
- NOAA Tsunami Warning Centers: somente Warning, Watch, Advisory ou Threat ativos; snapshot a cada 15 minutos.
- NOAA SWPC: Kp, Bz, vento solar e OVATION; navegador a cada 5 minutos e snapshot de contingência.
- Where The ISS At: posição da ISS a cada 10 segundos.
- NOAA/NCEP NOMADS: temperatura do ar a 2 m da rodada GFS 0,25° mais recente disponível, usando a hora de previsão válida mais próxima do momento da atualização. O campo é processado aproximadamente quatro vezes ao dia e identificado como estimativa de modelo meteorológico.
- Open-Meteo: clima pontual, temperatura sob demanda, contingência térmica quando o NOMADS estiver indisponível e grade de qualidade do ar atualizada no snapshot a cada 15 minutos.
- Google News RSS: cache de manchetes públicas em português, inglês e espanhol, reconstruído pelo GitHub Actions a cada 15 minutos. A busca do site filtra esse conjunto e não promete cobertura completa de todos os estados.
- Google News RSS — conflitos: consulta temática separada, também a cada 15 minutos. Ela indica cobertura jornalística e não confirma de forma independente o conteúdo publicado.
- NASA GIBS: imagem VIIRS do dia anterior, sob demanda.
- Natural Earth Admin-1: pontos administrativos estáticos, compactados para desempenho. Dados em domínio público.

O GitHub Actions consolida e republica o snapshot a cada 15 minutos sem criar commits automáticos no histórico. Cada provedor tem sua própria latência; “tempo quase real” significa a leitura mais recente efetivamente publicada por ele.

## Limites e segurança

O GitHub Pages não executa um servidor. APIs podem impor limites, bloquear CORS ou ficar temporariamente fora do ar. Notícias não garantem cobertura uniforme nem representam confirmação independente. Câmeras podem atrasar, sair do ar ou não mostrar o evento selecionado.

O monitor não calcula nem publica trajetória de armamentos, previsão própria de impacto de míssil ou autoria não confirmada. A camada jornalística de conflitos permanece visualmente e textualmente separada dos eventos confirmados. Incidentes nucleares, radiológicos e biológicos/químicos só devem ser incorporados como ocorrências a partir de alertas civis ou autoridades reconhecidas, com localização compatível com o que a fonte tornou público.

As categorias nuclear/radiológica e biológica/química permanecem invisíveis quando não há ocorrência oficial ativa. Se uma fonte oficial vier a alimentar um evento nuclear, a categoria surge automaticamente e o mapa adota o estado visual vermelho; um evento biológico/químico confirmado ativa um estado âmbar. A interface já aplica essas regras, mas nenhum agregador foi habilitado sem um feed oficial global suficientemente confiável.

Alertas do navegador funcionam enquanto o site está aberto. E-mail, Telegram e WhatsApp exigem um serviço externo e credenciais guardadas em GitHub Secrets; nenhuma chave deve ser colocada em `index.html` ou `app.js`.

## Barreira de qualidade

Antes de cada publicação, `node scripts/validate-site.mjs` verifica sintaxe JavaScript, arquivos essenciais, IDs críticos da interface, referências locais, equivalência das traduções, categorias, fontes sensíveis, coordenadas, horários e dimensões das grades ambientais. Uma inconsistência interrompe a publicação do GitHub Pages.

Alterações de código também executam o workflow independente “Validar estabilidade do site”. A validação local pode ser repetida com:

```sh
node scripts/validate-site.mjs
```


## Cobertura brasileira — fase 1

Coleta dedicada a 26 estados e Distrito Federal, com até cinco manchetes por UF das últimas 24 horas. Filtro temático conservador, confirmação textual da UF, prioridade a manchetes com indicadores de impacto e remoção de duplicatas exatas. O marcador representa a unidade federativa, não a cidade ou as coordenadas do evento. Alertas oficiais continuam separados. Falhas individuais de RSS são registradas em `brazilNewsSources`; ausência de notícia não significa ausência de evento. Manchetes permanecem em português original, com contexto editorial traduzido na interface PT/EN/ES. Ainda não há tradução automática integral, resumo de artigo, verificação de vídeo/câmera ou destaques municipais jornalísticos; não se afirma cobertura completa. Nenhuma API paga nova. Testes: `node --test scripts/brazil-news.test.mjs`.


## Fase 2 — observatório ISS e contexto audiovisual

Painel ISS por clique no globo/mapa ou botão próprio: transmissão oficial NASA em player externo acionado pelo usuário, links para últimas fotografias publicadas, mapa de fotos por coordenadas e tours gravados ESA. Trajetória opcional e desligada inicialmente. Fotografias não são garantidas para a passagem atual. A API NASA de fotografia requer chave; não foi usada.

Fichas de ocorrências e notícias: origem, data, resumo mínimo atribuído à manchete, link do veículo quando fornecido pelo RSS, indicação de matérias cujo título menciona vídeo, links diretos quando o RSS fornece URL de vídeo, busca externa contextualizada e diretórios de câmeras para eventos naturais de fontes oficiais. USGS Kilauea e Visit Reykjanes têm links específicos. Não se declara que busca externa é câmera ou reportagem confirmada. Não há câmeras de conflitos. Tradução sob demanda usa Translator/LanguageDetector do navegador quando disponível; não há API paga ou tradução garantida em todos os dispositivos. Resumo de texto integral ainda exige fonte licenciada e acesso ao artigo.

Destaques municipais brasileiros: base de municípios com licença MIT, coordenadas de referência, duas fontes com títulos semelhantes, categoria não sensível e sinal de impacto elevado, máximo 12; não constituem alertas oficiais nem posição exata da ocorrência. A base está fixada no commit de terceiros documentado em data/br-municipios-LICENSE.txt. O filtro conservador pode omitir notícias. Nenhuma credencial ou custo novo.

A galeria ISS também tenta coletar miniaturas reais e datas do catálogo público NASA, sem chave, com validação do identificador e data de captura. O catálogo não é transmissão ao vivo; se indisponível, os links oficiais permanecem. O layout da fonte pode mudar.


## Fase 3 — coleta audiovisual automática

Feeds Atom públicos de TV Jovem Record (TO), TV Brasil, Jornalismo TV Cultura, Reuters, BBC News e DW News, e RSS da Agência Brasil e G1. Os canais são identificados pelos IDs de origem; são consultados sem chave. Somente publicações recentes, com tópico em escopo e alta semelhança lexical são associadas. Notícias estaduais exigem também menção explícita da UF ou município identificado; ausência de associação é informada, não substituída por vídeo aleatório. Reprodutor externo sob demanda. As associações são sugestões editoriais automáticas, não confirmação independente do conteúdo; transmissões podem estar indisponíveis. A coleta de notícias usa somente manchete, data, URL, e trecho breve (máximo 18 palavras) publicado no RSS da fonte; não reproduz artigos inteiros nem simula resumo de texto não acessado. Tradução local sob demanda inclui esses trechos quando disponíveis. Câmeras individuais adicionais do USGS para Kīlauea e Yellowstone, apenas quando o evento natural menciona o local; nenhuma câmera próxima para conflitos. Fotos NASA de arquivo até 500 km da posição consultada são priorizadas quando disponíveis, com distância aproximada e data. Cobertura audiovisual ainda não é universal; APIs comerciais requerem autorização e credenciais. O workflow imprime o resultado de fontes reais, sem bloquear fontes oficiais quando mídia externa está indisponível.


Correção de visualização: removidas as esferas ambientais do globo e os marcadores circulares de qualidade do ar do mapa. Os dados AQI/PM2.5 são exibidos ao selecionar uma coordenada, com distância da grade e aviso de estimativa. Botões VÍDEOS e ISS / NASA diretamente na barra principal do mapa. Catálogo recente de vídeos independente da associação editorial. O workflow aguarda o artefato aparecer na API de Actions antes da publicação e verifica também os arquivos públicos de interface e mídia após publicar.

Correção editorial: removida a central genérica de vídeos. A ficha aberta pelo marcador mostra somente vídeos associados ao ID do evento, com filtros de localidade explícita, categoria e tempo; para terremotos, magnitude compatível. A busca externa é identificada como alternativa, nunca como vídeo encontrado. Conflitos permanecem referências jornalísticas regionais, sem coordenadas táticas. A associação por metadados não certifica o local exato da filmagem.

Links Windy: a ficha utiliza coordenadas da fonte da ocorrência, query de mapa separada por vírgulas e marcador; referências municipais são explícitas e aproximadas. Matérias sem localização confirmada não recebem link específico. Não são usadas coordenadas herdadas de outra matéria, nem links de câmeras de conflitos. O mapa externo pode não disponibilizar câmeras.

Correção de interação 3D: os marcadores HTML habilitam explicitamente pointer-events, bloqueiam a propagação de gestos iniciados no ícone e usam a mesma seleção para ocorrências, grupos, notícias, conflitos e ISS. A rotação automática foi desativada para permitir seleção estável, preservando rotação e zoom manuais. O teste de regressão exercita a lógica de cliques e toques com DOM simulado; a verificação pós-publicação inclui o CSS dos marcadores.

Revisão 3D: camada de botões independente do renderizador WebGL/CSS2D, projeção pela API getScreenCoords, ocultação da face traseira pela geometria da câmera, área de toque 44px, manutenção da identidade do botão durante atualizações, controles manuais e abertura de notícia ao clicar no marcador regional. Teste de integração em Chromium real com WebGL, mouse e toque em desktop e viewport móvel, verificação do alvo DOM, abertura dos quatro tipos de ficha e retorno ao mapa 2D. Dados de teste são isolados na sessão de navegador, nunca publicados como ocorrências reais.

O primeiro teste Chromium abriu a ficha real, mas detectou sobreposição do botão de tradução ao botão de fechar; os controles de fechamento foram corrigidos para permanecer acima do conteúdo e com área de toque adequada.

Revisão móvel: o consentimento de medição foi colocado no fluxo da página em telas pequenas, sem sobrepor o globo; o teste Chromium cobre mouse, toque em retrato e toque em paisagem (856×384), com diagnóstico do elemento que intercepta a seleção.


## Revisão de integridade — versão 36

Validação compartilhada de números, datas, coordenadas e registros: ausência não é zero nem horário atual. Fallback USGS/EONET limitado a 45 minutos da última coleta, identificado como contingência, sem novos alertas críticos vindos de dados em cache. Snapshot expirado não fornece alertas ativos. Posição ISS vencida ou inválida não é exibida. O clima ignora respostas anteriores à seleção atual. Notícias sem local comprovado permanecem na cobertura editorial, sem criar marcadores de desastre em centroides nacionais. Ambos os pipelines executam testes antes da publicação e conferem os arquivos de interface e de dados no Pages. O monitor permanece informativo, não um sistema certificado de alerta emergencial.


## Versão 37 — experiência cidadão e avançada

Modo cidadão padrão, preferência armazenada localmente. Modo avançado preserva controles e dados técnicos; a troca não modifica camadas ou visualização 2D/3D selecionadas. Notícias regionais são habilitadas na inicialização do modo cidadão e abrem uma ficha em ambos os mapas. A ficha explica a categoria e, quando disponível, a magnitude ou o nível de alerta oficial. Não infere número de vítimas, danos ou previsões; separa a descrição original das explicações gerais. Detalhes técnicos são expansíveis. Leitura em voz alta usa a API SpeechSynthesis do navegador sob demanda, sem API paga, com voz/idioma conforme disponibilidade. Notícias e conflitos leem a manchete original; a ocorrência lê a explicação no idioma escolhido. Tradução e cobertura audiovisual conservam as limitações anteriores. Textos em português, inglês e espanhol. Os testes Chromium verificam alternância, persistência e fichas em mouse e toque.


## Versão 38 — boletins falados e mapa em primeiro plano

Modo cidadão com filtros recolhidos, mapa ampliado, menos controles técnicos e ações maiores. Boletins usam manchete, autoria, data disponível, referência regional explícita e até um pequeno trecho já coletado de fonte relacionada, sempre atribuído. Sem trecho, o boletim informa a limitação, não inventa detalhes. O áudio usa o texto exibido, no idioma original da notícia; o tempo é aproximado e depende da voz do navegador. O modo avançado mantém os controles. Nenhum novo serviço ou custo.


## Revisão 38.1 — leitura sem sobreposição

As fichas de ocorrências, notícias, conflitos e ISS utilizam cabeçalho reservado ao fechamento, corpo com rolagem independente e controles no fluxo normal. Áudio e fonte original ficam em faixa de ações separada do texto. Botões de mídia não usam posicionamento absoluto. Os testes de navegador verificam ausência de sobreposição, estabilidade do botão de fechamento durante a rolagem e alvo clicável em desktop e celular.


## Versão 39 — descoberta e boletim de destaques

O mundo hoje apresenta uma seleção limitada dos registros das últimas 24h, diversificando categorias e estados brasileiros. O boletim sintetizado utiliza somente os dados já disponíveis, com transcrição e duração variável; não é uma transmissão de rádio nem promete cinco minutos. Meu entorno usa autorização explícita do navegador ou uma cidade de referência, calcula distâncias localmente. A referência escolhida manualmente é salva no navegador; GPS não é persistido, e as coordenadas consultadas são transmitidas ao Open-Meteo para previsão. Notícias regionais são separadas de ocorrências por distância. Busca local combina municípios brasileiros, regiões administrativas, países, ocorrências e manchetes, com tolerância a acentos e vocabulário básico multilíngue. Não depende de IA ou de geocodificação externa. Centros administrativos são referências aproximadas. Novos testes cobrem seleção temporal, duplicidade, distâncias, busca e fluxos em Chromium.


## Mapa térmico do ar e oceanos
Selecione **Ar a 2 m**, **Superfície do oceano** ou (modo Especialista) **Anomalia oceânica** no mapa. O toque/click mantém uma leitura pontual; a temperatura do ar continua sendo uma estimativa GFS, não medição de estação. A leitura de ar usa a grade nativa de 0,25° em `data/air-thermal-native.json` apenas quando corresponde à validade e rodada da grade ativa; caso contrário mantém 1° (ou a resolução real da contingência) e a identifica. SST e anomalia são a análise diária interpolada de observações NOAA/NCEI OISST v2.1, grade nativa de 0,25° (aprox. 28 km no Equador), com data do dia UTC, publicação preliminar/final, dado desatualizado após 72h e procedência explícita. OISST preliminar geralmente tem latência de 1–2 dias e não é uma previsão instantânea. A anomalia NOAA usa climatologia 1971–2000. Terra, células com concentração positiva de gelo (proxy térmico) e lacunas permanecem transparentes/sem leitura, sem interpolar através da costa. O Especialista pode comparar SST com média histórica aproximada (SST menos anomalia) na célula e consultar o boletim ENSO NOAA; isso não atribui toda anomalia a El Niño.

O coletor `scripts/update-ocean-thermal.py` roda na automação GFS existente; mantém os dados anteriores quando a NOAA está indisponível. O manifesto público `data/ocean-thermal.json` compartilha com o APK os mesmos arquivos gzip versionados por hash: grade 720×1440, centros (89,875° N; −179,875°), passo lat −0,25° e lon +0,25°, linhas norte-sul, colunas oeste-leste, inteiro assin. LE 16 bits ×0,01°C; -32768 significa sem dado. Download apenas sob demanda. Os novos arquivos binários passam de uma publicação à próxima por manifesto público validado e cache de Actions; não são adicionados automaticamente ao histórico Git. Se a leitura da última publicação falhar, a próxima publicação é interrompida em vez de regredir. O seed inicial é uma leitura NOAA autêntica. Nenhuma API paga ou credencial nova.

## Continuidade da localidade, estados e navegação
A busca geográfica usa o índice municipal brasileiro e as referências Natural Earth com prioridade para correspondência exata da cidade (e UF quando informada), distingue homônimos e complementa a busca global com o geocodificador Open-Meteo quando necessário. Selecionar explicitamente uma referência de cidade salva somente nome/UF/país e o centro público localmente no navegador; limpar em Meu entorno apaga a preferência. A localização GPS continua efêmera, não é persistida. Inspecionar uma ocorrência não substitui o clima e as notícias da cidade escolhida. Tocar explicitamente outro ponto ou marcador regional abre uma consulta meteorológica temporária claramente identificada, com retorno ao clima salvo; o resumo da cidade permanece no topo e os dados térmicos do ponto permanecem disponíveis. Notícias estaduais aparecem explicitamente identificadas quando faltam manchetes específicas da cidade.

A contagem é provisória durante a consulta e quando fontes de ocorrências não respondem; um filtro vazio não prova ausência de risco. Os indicadores diferenciam coleta, cobertura parcial, ausência no filtro e indisponibilidade. O mapa mantém a camada base existente, informa erros de mosaicos e permite tentar novamente sem fabricar cartografia. O boletim exibe a janela móvel das últimas 24h e data/fuso. Um link de evento fora da lista informa que o registro não foi localizado, sem reproduzir o evento nem confirmar expiração; quando possível oferece consulta do identificador na fonte. A URL de entrada com UTM é mantida para a medição quando consentida. A prévia social continua estática; visual específico de evento não é garantido pelo GitHub Pages.

A regressão `scripts/browser-gates.mjs` utiliza Chromium, índices geográficos reais e respostas de teste explícitas apenas no servidor local para reproduzir falhas e estados controlados; não há injeção de dados simulados na publicação. O teste `scripts/browser-globe.mjs` permanece exercitando APIs reais e as camadas existentes.

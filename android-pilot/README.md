# Seu Mundo Neste Momento · Android Piloto 0.1.4

APK independente, feito com views Android e desenho 2D via Canvas. Não usa WebView, não é um lançador do site e não altera o GitHub Pages. Requer Android 6.0 ou mais recente (API 23 definida no manifesto; não é uma alegação de teste em todos os aparelhos).

- **Cidadão:** abre com o mapa NOAA de temperatura e marcadores de ocorrências clicáveis. Toque num ícone/grupo ou em **Ocorrências** para abrir a lista. A qualidade do ar não é exibida. O cartão mostra só um resumo e **Ver no site**, apontando ao evento se ele ainda estiver disponível no mapa público.
- **Especialista:** abre o mapa 2D global com marcadores, lista e filtros por tipo e prioridade. **Globo 3D** gira com o arrasto e tem marcadores tocáveis; **Mapa 2D** volta ao modo plano. O renderizador nativo trabalha apenas quando necessário, sem WebView e sem SDK gráfico externo. **Baixar ficha (.txt)** salva um resumo em um local escolhido pelo usuário. O cartão nativo reúne origem, horário, descrição, classificação, coordenadas e indicador quando a fonte fornece essas informações. Todas as funções da demonstração estão liberadas, sem login, assinatura ou cobrança.
- **Meu entorno:** selecione um município brasileiro, como Palmas · TO. Não usa permissão de localização. Exibe a estimativa térmica e registros disponíveis até 300 km.
- Use dois dedos para zoom e arraste para navegar. Toque na camada térmica para consultar uma estimativa a 2 m.
- Camada térmica do NOAA GFS via acervo SMNM. Ocorrências com falhas de fonte sinalizadas: USGS, NASA EONET e boletim SMNM (quando recente). A tela funciona offline com a última leitura validada armazenada ou os dados de arquivo embutidos. A data aparece na interface. Não use o piloto como substituto de alertas oficiais.
- Fichas incluem destinos oficiais identificados e opção de copiar. Dados técnicos não abrem no navegador. Havendo uma página de leitura, o aplicativo verifica o destino; caso contrário, mantém a ficha local.
- Base cartográfica Natural Earth 1:110m, domínio público. Índice municipal e licença em `data/br-municipios-LICENSE.txt`. Sem analytics ou publicidade.

O APK desta versão está em `downloads/SMNM-Android-Piloto-0.1.4.apk`, com SHA-256 em `downloads/SHA256.txt`. Assinatura de teste dedicada, não Play Store. A chave privada não faz parte do repositório.

## Compilar localmente

Na raiz do repositório, com Java/JDK, Python 3, zip, curl, Android SDK Platform 35 e Build Tools 35.0.0:

```sh
export ANDROID_SDK_ROOT=/caminho/do/sdk
export SMNM_SIGNING_KEY=/caminho/seguro/piloto.p12
# Defina SMNM_SIGNING_PASSWORD por um método seguro.
bash android-pilot/build.sh
```

Use uma chave de teste com alias `smnm-pilot`. Não armazene chaves ou senhas no Git. O script gera a base offline com Natural Earth 5.1.2 e JSONs do repositório. Para build em ambiente sem internet, forneça o GeoJSON local em `SMNM_COUNTRIES`. Confira manifesto, assinatura, SHA-256 e tamanho; depois teste a instalação, navegação e desempenho no aparelho.

## Checagens automatizadas sem emulador

Com JDK disponível, na pasta `android-pilot`:

```sh
mkdir -p /tmp/smnm-smoke
javac -d /tmp/smnm-smoke src/br/com/vdmtx/smnm/{PinIndex,SourceLinks,GlobeMath,EventExport,CardPolicy}.java tests/PilotSmoke.java
java -cp /tmp/smnm-smoke br.com.vdmtx.smnm.PilotSmoke
```

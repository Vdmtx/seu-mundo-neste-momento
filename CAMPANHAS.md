# SMNM — divulgação e medição

Copie o endereço como texto puro para o Status, sem encurtador e sem abrir em outro aplicativo antes de copiar. Use o endereço do Instagram apenas no sticker correspondente.

WhatsApp Status

```text
https://vdmtx.github.io/seu-mundo-neste-momento/?utm_source=whatsapp&utm_medium=social&utm_campaign=lancamento&utm_content=status
```

Instagram Stories

```text
https://vdmtx.github.io/seu-mundo-neste-momento/?utm_source=instagram&utm_medium=social&utm_campaign=lancamento&utm_content=stories
```

No GA4, em Aquisição de tráfego, compare Origem / mídia da sessão e Campanha da sessão. O compartilhamento genérico de um evento usa smnm / share e campanha evento porque o navegador não informa qual app o usuário escolheu. Não atribua visitas diretas ao WhatsApp. Os relatórios não identificam os contatos que viram o Status.

## Revisão sem gerar visitas

Abra a página com `?teste=1` antes dos testes. A coleta fica suspensa na aba até sair pelo botão ou abrir `?teste=0`. Com armazenamento bloqueado, mantenha o parâmetro nas páginas de teste. A preferência de consentimento é preservada. O modo não exclui visitas anteriores.

Execute `node scripts/analytics.test.cjs` na raiz. O teste simula o DOM e inspeciona a fila de eventos sem transmitir dados. Não verifica entrega no Google ou abertura pelo WhatsApp.

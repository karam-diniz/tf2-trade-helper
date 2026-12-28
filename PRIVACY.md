# Política de Privacidade — TF2 Trade Helper

O **TF2 Trade Helper** respeita integralmente a sua privacidade:

- **Zero coleta de dados pessoais:** a extensão não coleta, registra, rastreia nem envia dados pessoais, inventários, histórico de trocas ou informações de conta para servidores externos.
- **Armazenamento estritamente local:** utiliza apenas `browser.storage.local` no seu navegador para salvar a última cotação da chave (`keyPrice`) e transferir temporariamente os dados do anúncio clicado no `backpack.tf` / `next.backpack.tf` para a aba de troca da Steam (`pendingTrade`), apagando esse dado logo após o uso.
- **Requisições realizadas:**
  - `https://backpack.tf/`: apenas quando você clica em **Atualizar** para ler a cotação pública da *Mann Co. Supply Crate Key* (sem enviar cookies).
  - `https://steamcommunity.com/tradeoffer/new/*`: consulta apenas o inventário de Team Fortress 2 necessário para preencher a oferta de troca que você mesmo abriu, usando a sua sessão ativa da Steam.
- **Sem ações automáticas de envio:** a extensão apenas seleciona e posiciona os itens na janela de oferta. A confirmação e o envio final da troca são sempre feitos manualmente por você.

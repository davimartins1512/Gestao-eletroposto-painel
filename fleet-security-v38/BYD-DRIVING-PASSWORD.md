# BYD — senha de condução: investigação de compatibilidade

Data: 14/12/2026. Escopo imediato: Yuan Plus 2023 como referência e Dolphin Mini como alvo. Geely e MG fora desta etapa.

## Evidências
- Operador confirma a presença da função nativa no Yuan Plus 2023 e ausência do menu nos Dolphin Mini utilizados. Não houve homologação independente de atuação. Versão Yuan previamente observada: 13.1.32.2507250.1.
- Manual oficial europeu Seal 6, seção Driving Password: a autorização local está vinculada à disponibilidade de seleção de marcha; prevê recuperação por fluxo oficial e atendimento autorizado. Isso descreve aquele modelo, não comprova implementação idêntica no Yuan.
- A documentação secundária de atualização europeia de maio de 2025 relata introdução da função em alguns modelos Dolphin, Seal e Seal U. Dolphin Mini não é listado. Atualização de veículo não implica que apenas a multimídia mudou.
- Manual brasileiro do Dolphin Mini disponibilizado em novembro de 2026, seção 2-18: antifurto convencional. Nenhuma função de senha de condução localizada no texto consultado. A ausência no manual não comprova impossibilidade de hardware. A extração textual foi acessível; a renderização de páginas falhou.

## Gate de compatibilidade
Para cada modelo/ano/versão, registrar presença do menu original, documentação oficial aplicável, disponibilidade de atualização oficial específica, suporte autorizado dos controladores e existência de interface de integração de terceiros. Não coletar PIN, credenciais, VIN ou identificadores pessoais. Não transferir firmware entre modelos, investigar interfaces privadas para atuação, reproduzir comandos internos ou forçar permissões. A interface de gestão Fleet permanece indisponível para atuação até homologação do fabricante/parceiro e confirmação do estado físico com recuperação segura.

## Próxima evidência
Uma foto do menu original de senha de condução do Yuan e seu texto de ajuda, sem mostrar ou digitar PIN, com carro em P. Para o Mini: versão do sistema e disponibilidade de atualização no menu oficial, sem instalar nada. Solicitar à BYD confirmação da função por modelo/firmware e possibilidade de integração oficial, sem necessidade de módulo externo. Testes de atuação somente conforme procedimento do fabricante por profissional qualificado, com veículo estacionado e plano de recuperação.

## Fontes
- https://www.byd.com/material/byd-site/eu/support/service/manual/20251013/SEAL%206%20Owner%27s%20Manual-TOURING-Left-hand%20Drive-EN.pdf (p. 33)
- https://bydlab.dev/ota/multi-model-2025-05/ (fonte secundária; tradução de boletim europeu)
- https://www.byd.com/br/manual-proprietario (manual Dolphin Mini, seção 2-18)

Nenhuma alteração de APK, firmware, produção ou custo. Nenhuma capacidade de bloqueio remoto comprovada.

## Evidência de campo — Yuan Plus, 14/12 às 18:39
Foto do menu original mostra a função Senha para dirigir ativada. O texto informa que a senha de condução é a mesma senha de operação definida no aplicativo BYD e que é solicitada no contexto de desbloqueio com chave física. A FAQ oficial BYD Europa (https://www.byd.com/eu/ownership/app-community) confirma que a senha de operação também autoriza funções remotas. Não comprova armazenamento, protocolo de sincronização, API de terceiros, ativação remota do recurso ou suporte no Mini. Não usar a senha de operação como credencial de locatários nem armazená-la no Fleet. Próxima verificação: observar somente menus de configurações e autorizações no app oficial, sem coletar credenciais ou realizar alterações. Solicitar documentação de autorização delegada por veículo, segregada da credencial de proprietário, e atualização homologada específica para Dolphin Mini. Nenhuma alteração de APK ou veículo.

## Correção do operador
Ao ativar Senha para dirigir no Yuan, o proprietário relata que escolhe e cria a senha diretamente na multimídia, sem usar a senha de acesso ao aplicativo. O texto da tela menciona senha de operação, que não deve ser confundida com senha de login. A eventual relação ou sincronização entre as credenciais permanece indeterminada. A observação não demonstra armazenamento local exclusivo, funcionamento offline ou interface de controle por terceiros. Não solicitar PIN, desativar proteção, contornar autenticação ou testar comandos privados. Nenhuma alteração no veículo ou APK.

## Comportamento confirmado pelo proprietário — Yuan Plus 2023
O proprietário relata criação de PIN ao ativar a função, veículo liga normalmente e permanece em P, sem seleção de D/R até autorização, inclusive com franquia de navegação esgotada. Isso é evidência de uso relatada, não teste independente de engenharia. Não comprova operação sem conectividade OEM, mecanismo de armazenamento, interface de terceiros, possibilidade de ativação remota ou compatibilidade Mini. Critério de produto: inibição de nova condução apenas a partir de estacionamento, preservando acessórios e recuperação oficial. Próxima etapa: identificar atualização oficial aplicável ao Mini e solicitar interface de integração autorizada por modelo e firmware; nenhum comando de marcha, alteração de firmware ou APK de atuação. Sem deploy ou custo.

## Investigação independente — sem contato externo, por decisão do operador
SDK público BYD v1.0.5 (2018), documento https://oip.byd.com/uploads/20210824/46cd2d7c2e878b0a1c6b066967e7f6fd.pdf : texto extraído descreve interfaces por categoria, permissões e requisito de assinatura de sistema naquela versão. Busca pelo termo chinês de senha (密码) não retornou correspondências; não é prova de ausência em SDKs atuais. Renderização das páginas falhou. Referências de manuais europeus Dolphin Surf em https://www.manuals.co.uk/byd/dolphin-surf/manual?p=121 e https://www.notice-facile.com/en/manual/1492483/byd%2Bdolphin-surf mencionam driving password em contexto de disponibilidade regional; cópias de terceiros não confirmam suporte efetivo nem equivalência de firmware brasileiro. Priorizar documentação oficial de versão e configuração do Dolphin Mini, sem instalar firmware de outros modelos. Demonstração de interface local aprovada no Yuan; não repetir como evidência de bloqueio. Nenhuma API pública específica de autorização de condução localizada; integração física permanece indisponível. Nenhum contato externo, custo, APK novo, deploy ou atuação.

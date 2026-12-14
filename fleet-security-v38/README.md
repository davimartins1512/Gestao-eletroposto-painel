# ANDREAO Fleet v3.8 — segurança primeiro (14/12/2026)

## Ponto de retomada
Base v3.7: 4d2409dc73bd65ecb768b4f9b173ed13a13ce6f3. O workflow v3.7 reconstrói servidor v3.5 + patches v3.6/v3.7, preservando o APK v3.6. O histórico de execução da revisão v3.7 não foi retornado pela consulta atual; não declarar homologação física. Gravação manual OEM e GPS local no Dolphin Mini foram relatados como testados. Yuan Plus/Dolphin Plus não homologados. O código de telemetria v3.3 é somente leitura; não prova acesso BMS, READY ou freio confiáveis. O painel atual declara imobilização indisponível. Servidor remoto persistente, acesso permanente e coexistência de câmera não validados.

## Escopo comercial
Dolphin Mini primeiro, depois compatibilidade por modelo/ano/firmware. Separação de empresas, proprietários e veículos; operador autorizado, autenticação reforçada, histórico de solicitações e resultados, revogação de credenciais e suporte de recuperação. Não ligar a inadimplência automaticamente ao veículo nesta etapa. Não alterar locação, recarga, Electro ou produção. Não contratar infraestrutura ou equipamentos sem aprovação.

## Bloqueio: definição e critério de entrega
Impedir nova partida de veículo comprovadamente estacionado, não interromper condução. Usar somente interface autorizada/documentada pelo fabricante ou módulo automotivo homologado para o modelo, instalado por profissional qualificado. Não modificar CAN, firmware, proteções de assinatura ou sistemas de tração. Trancar portas não é imobilizar. Exigir recuperação local segura, proteção de ocupantes e procedimento de emergência. Em caso de furto em curso, priorizar autoridades e segurança das pessoas. Não ativar por perda de sinal, bateria baixa ou telemetria antiga. Não executar comando vencido após reconexão.

## Estado do código
security-policy.mjs é uma função pura de avaliação, sem rede, credenciais, API ou comando físico. dispatch é sempre false. As entradas autenticadas são contratos para o futuro backend, não provas criptográficas produzidas por este módulo. Exige empresa/veículo autorizados, MFA recente, pedido curto com motivo, adaptador aprovado, estado recente e estacionado, ausência de emergência e condição segura de ocupação. securityDisplay não apresenta confirmação física sem evidência recente do adaptador aprovado. 23 testes sintéticos executados sobre os arquivos salvos por harness JavaScript; não é execução do CI, teste de hardware ou certificação. Ainda não há painel integrado, persistência, assinatura de comandos, provisionamento de dispositivos ou adaptador real.

## Próximas entregas
1. Identificar interface de imobilização suportada e canal remoto autorizado que permaneça acessível com multimídia desligada. Não assumir que a rede privada BYD é acessível ao APK. Vídeos continuam locais e sincronizados em Wi-Fi autorizado; comando remoto exige canal de comunicação próprio ou autorizado, com consumo e custo medidos.
2. Definir contrato de adaptador e ambiente simulado; implementar autorização server-side, identidade individual de dispositivo, anti-replay, registro de eventos, cancelamento/expiração e confirmação de estado físico. Validação local independente no dispositivo obrigatório.
3. Integrar painel de segurança com estados distintos: indisponível, aguardando, expirado, confirmado, desconhecido. Nenhuma ação real antes de homologação do adaptador.
4. Homologação por técnico em ambiente controlado, com veículo estacionado, recuperação local e testes de perda de rede/energia. Só depois piloto consentido e integração ao sistema principal.

## Pesquisa inicial
App BYD AUTO anuncia trancar/destrancar remotamente, mas isso não demonstra bloqueio de nova partida ou API de terceiros. A VAI anuncia bloqueio remoto de EVs parados; isso é declaração comercial, não verificação de compatibilidade, API, homologação ou preço para Dolphin Mini. Investigar parceria/integração autorizada antes de escolher arquitetura.
- https://play.google.com/store/apps/details?gl=br&hl=pt-br&id=com.byd.bydautolink
- https://vai.com.vc/carros-eletricos

## 14/12 — somente APK, integridade de comunicação e SIM

O operador confirmou que o Electro usado na frota foi instalado somente na multimídia, sem dispositivo físico. Requisito obrigatório: não cortar fiação, instalar módulos externos, modificar firmware ou contornar proteções. Priorizar interface de software autorizada; a existência do Electro não comprova que nosso APK tenha os mesmos privilégios ou que a garantia esteja preservada. Bloqueio continua sem implementação física.

FleetSimStatus.java lê apenas o estado do SIM padrão exposto pelas APIs públicas Android; a Central de Dados mostra esse resultado junto à rede ativa. Sem coleta de ICCID/IMSI, sem permissões privilegiadas e sem transmissão nova. Ausência reportada não prova retirada física; o T-Box/modem BYD pode não estar exposto à multimídia. A correspondência com o SIM original precisa ser validada por modelo/firmware. Referência: https://developer.android.com/reference/android/telephony/TelephonyManager#getSimState()

connectivity-policy.mjs separa último contato autenticado, transporte, internet validada e estado do SIM. Valores iniciais configuráveis: heartbeat 30s, atraso 60s, urgência 120s. São parâmetros de software propostos, não latência garantida. Ausência reportada com Wi-Fi disponível abre incidente urgente; silêncio abre perda de comunicação, não afirma remoção. Deduplicação e resolução por evidência nova; incidente de SIM persiste durante silêncio/estado desconhecido. Nenhum incidente dispara bloqueio automático. 15 testes sintéticos passaram (38 somando a política anterior). Ainda não há serviço de heartbeat, fila persistente, ingestão autenticada, agendador de verificação, integração de painel ou entrega de alertas. O Java não foi compilado nem testado no BYD nesta etapa.

Próxima entrega: canal de segurança separado do vídeo, com autorização explícita para tráfego celular mínimo, identidade individual, autenticação, replay protection, orçamento de bytes, armazenamento de incidentes, alerta no painel e canal de notificação independente do carro. Validar suspensão da multimídia, boot e visibilidade do modem. Não confundir perda de contato com furto; mostrar último contato e última localização autorizada com horário, não como posição atual. O monitoramento depende de rede/energia e não pode garantir comandos quando offline. Nenhum serviço pago ou alteração de produção autorizado.

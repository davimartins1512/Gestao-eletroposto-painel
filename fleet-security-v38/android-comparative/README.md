# ANDREÃO Fleet — comparativo v1

Projeto Android isolado, sem acesso à rede, sem comandos de atuação, sem coleta de PIN/IDs. Consultas únicas a dois getters documentados no SDK oficial BYD v1.0.5 (seção 6.1.4 e 6.1.9). O SDK antigo não comprova compatibilidade com Yuan Plus Android 10. Ambas as permissões de leitura precisam estar concedidas pelo Android; sem isso não é realizada nenhuma consulta. Não tenta obter permissões privilegiadas nem usa alternativas de acesso se negado.

Fonte: https://oip.byd.com/uploads/20210824/46cd2d7c2e878b0a1c6b066967e7f6fd.pdf

Uso somente estacionado em P. Não desative uma proteção existente para criar amostra. Registre os estados normalmente observáveis, sem mudar marcha e sem interferir na tela original. Se o estado B impedir acesso ao app, pule-o. A é opcional. C é registrado após a autorização normal na interface original, sem informar o PIN ao app. O relatório compara apenas amostras com o mesmo estado de energia. Se o acesso for negado, encerre o teste; não repita nem tente alterar permissões.

A comparação não demonstra acesso à senha nativa ou capacidade de imobilizar o veículo. Os rótulos são observações do operador. Se houver diferença, não se pode atribuí-la automaticamente à senha de condução. Não instalar em veículos de clientes. Nenhum firmware, fiação ou produção alterado.

Compilação: Android SDK 35, JDK 17 e Gradle 8.9; `gradle :app:assembleDebug`. Código-fonte não é APK. A compilação e execução física devem ser verificadas separadamente.

## Teste físico — Yuan Plus 2023, 14/12/2026 às 20:38
Foto do operador: Android API 29, COMMON e GET não concedidas, amostra C SEM_ACESSO_AUTORIZADO; A e B não registradas. O gate local interrompeu a coleta antes de chamar o SDK. Portanto, a existência e compatibilidade das classes e métodos no firmware, o motivo preciso das permissões não concedidas e a eventual relação do estado geral com a senha não foram determinados. Não repetir A/B/C neste APK nem tentar elevar permissões. Encerrar este caminho com o APK e as autorizações atuais. Nenhum comando veicular executado ou alteração no firmware. Bloqueio e desbloqueio remotos não demonstrados.

## Revisão do resultado
O APK declara as permissões no manifesto e verifica concessão, mas não solicita permissões em tempo de execução. O SDK público v1.0.5, seção 2.1, menciona concessão dinâmica para algumas categorias; seção 5 menciona assinatura de sistema. Isso não comprova o nível de proteção das duas permissões no firmware atual nem que uma solicitação comum seria suficiente. O getter de estado geral, seção 6.1.4, não é documentado como estado específico de senha de condução. Fonte: https://oip.byd.com/uploads/20210824/46cd2d7c2e878b0a1c6b066967e7f6fd.pdf (texto consultado; captura das páginas indisponível). Referência sobre categorias de permissão: https://developer.android.com/guide/topics/manifest/permission-element. Não repetir o teste, não modificar permissões, não executar comandos privados. Nenhuma alteração no APK ou veículo. A integração de imobilização permanece sem evidência de interface suportada.

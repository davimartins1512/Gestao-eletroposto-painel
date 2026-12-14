# ANDREÃO Fleet — comparativo v1

Projeto Android isolado, sem acesso à rede, sem comandos de atuação, sem coleta de PIN/IDs. Consultas únicas a dois getters documentados no SDK oficial BYD v1.0.5 (seção 6.1.4 e 6.1.9). O SDK antigo não comprova compatibilidade com Yuan Plus Android 10. Ambas as permissões de leitura precisam estar concedidas pelo Android; sem isso não é realizada nenhuma consulta. Não tenta obter permissões privilegiadas nem usa alternativas de acesso se negado.

Fonte: https://oip.byd.com/uploads/20210824/46cd2d7c2e878b0a1c6b066967e7f6fd.pdf

Uso somente estacionado em P. Não desative uma proteção existente para criar amostra. Registre os estados normalmente observáveis, sem mudar marcha e sem interferir na tela original. Se o estado B impedir acesso ao app, pule-o. A é opcional. C é registrado após a autorização normal na interface original, sem informar o PIN ao app. O relatório compara apenas amostras com o mesmo estado de energia. Se o acesso for negado, encerre o teste; não repita nem tente alterar permissões.

A comparação não demonstra acesso à senha nativa ou capacidade de imobilizar o veículo. Os rótulos são observações do operador. Se houver diferença, não se pode atribuí-la automaticamente à senha de condução. Não instalar em veículos de clientes. Nenhum firmware, fiação ou produção alterado.

Compilação: Android SDK 35, JDK 17 e Gradle 8.9; `gradle :app:assembleDebug`. Código-fonte não é APK. A compilação e execução física devem ser verificadas separadamente.

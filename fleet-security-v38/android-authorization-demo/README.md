# ANDREÃO Fleet — demonstração de abertura por comando

Aplicativo independente, Android 10 compatível em código, sem permissões Android, Internet, PIN, acessibilidade, overlay, lock task ou integração veicular. Não imita tela BYD. Não coleta credenciais. Não substitui o Fleet existente.

Teste estacionado: abra o APK, toque em "Executar comando local de demonstração", confira a janela e feche. Para bancada com ADB já autorizado pelo proprietário, opcionalmente:
`adb shell am start -n br.com.andreao.fleetauthdemo/.DemoActivity -a br.com.andreao.fleetauthdemo.SHOW_DEMO`

O botão e o Intent explícito chamam a mesma rotina. Não há comando remoto via servidor. Não solicitar ativação de ADB no carro nem modificar suas configurações. Não testa invocação da tela original BYD, autorização real ou permanência em P. Critério: janela própria visível, cancelável, retorno normal. Nenhuma implantação de produção.

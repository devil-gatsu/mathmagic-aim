MathMagic Aim — treino e assistência de trajetória em partidas com bots ou jogadores humanos.
Ctrl fixa alvo e intercepta a tecla quando o alvo é válido; Esc limpa.
HUD removido. Marcador na barra nativa se localizada.
Sem novo atalho de carga: modo de entrada nativo ainda não identificado.
Sem colisão de terreno. Teste no jogo pendente.

V1.4: trajetória também fora do turno. Alt esquerdo substitui botão do mouse em Drag, com movimento manual do cursor, somente no turno local. Eventos PointerEvent sintéticos não validados no jogo. Perda de foco cancela tentativa. Barra depende da visibilidade do elemento nativo.

V1.6: antecipação inicial de 2 pontos de força; ajuste por erro do pacote fire enviado, ganho 0,45, limite 0–20 pontos. Apenas disparos assistidos válidos, sem aprender nos extremos. Persistência local. Não confirma aceitação pelo servidor. Console: [GBW Calibration]. Teste real pendente.

V1.7: espelho aleatorio normalizado; revisao climatica invalida cache; tornado reavaliado apos espelho; cor laranja para efeitos experimentais. Modelos fisicos anteriores mantidos. Interacoes multiplas e precisao ainda nao validadas.

V1.8: Armor S1 experimental: velocidade 9.2, vento e impulso vertical ajustados; tornado a 60 Hz com velocidade constante dentro da zona, tres travessias, entrada em qualquer direcao, voo ate 8 s. Espelho anterior mantido. Sem validacao no jogo.

V1.9.2: Drag automático. Marque o alvo com Ctrl, clique com o esquerdo e arraste: o botão é solto quando a força da cena chega na força calculada (erro alvo 0,3; não solta acima de 1). Somente no turno próprio. Esc desarma; soltar antes dispara manualmente. Eventos sintéticos podem ser rejeitados pelo jogo. Testado só em simulação.

V1.9.3: Trava de inimigo. Botão "Travar inimigo" no HUD marca o mais próximo e acompanha a posição dele; "Trocar alvo" passa ao próximo. Eliminado, passa ao mais próximo restante. Ctrl volta à mira manual; Esc limpa. Disponível em partidas com bots ou jogadores humanos. O alvo é a posição x/y do mobile no estado do jogo. Testado só em simulação.

V1.11.0: Detecção automática do inimigo, sem Ctrl. Ao começar a partida, trava no inimigo vivo mais próximo. Esc / "Limpar alvo" desliga nesta partida; "Travar inimigo" religa. Ctrl / "Marcar ponto" continuam como mira manual opcional. Detecção de alvos e assistência de disparo disponíveis em partidas com bots ou jogadores humanos; a ação continua limitada ao turno local.

V1.12.0: Leitor de cor no Drag automático. Além da força numérica da cena, o script lê a barra vermelha nativa (.pgauge): mede a borda do preenchimento vermelho e, quando ela atinge o marcador da força calculada, solta o botão esquerdo (pointerup/mouseup sintético) para disparar; em arraste rápido, reposiciona o ponteiro pela leitura da cor até a força alvo (erro 0,3; não solta acima de 1). A leitura numérica tem prioridade quando está viva; a cor é a reserva quando scene.power não chega ou fica travada. Se a barra não for localizada ou o preenchimento não for vermelho, nada é disparado pela cor. Console: [MathMagic Drag] informa a fonte usada. Testado só em simulação; eventos sintéticos podem ser rejeitados pelo jogo.

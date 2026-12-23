# MathMagic Aim

**Assistência experimental de mira e trajetória para GunBound World.**

O MathMagic Aim reúne ferramentas para acompanhar alvos, estimar trajetórias e auxiliar o controle da força do disparo. O projeto foi pensado para funcionar em partidas com **bots ou jogadores humanos**, respeitando o turno do jogador local nas ações automatizadas.

> ⚠️ **Projeto experimental:** os recursos foram desenvolvidos e verificados parcialmente em simulações. O comportamento dentro do jogo, especialmente eventos de mouse sintéticos e leitura da barra de força, ainda precisa ser validado em partidas reais. Use por sua conta e risco e confira sempre o disparo antes de executá-lo.

---

## ✨ Recursos

- **Detecção automática de inimigos:** identifica o inimigo vivo mais próximo no início da partida.
- **Trava e troca de alvo:** acompanha um alvo e permite alternar para o próximo inimigo.
- **Marcação manual:** use `Ctrl` para marcar um ponto ou ajustar manualmente a mira.
- **Limpeza da mira:** use `Esc` para limpar o alvo ou desarmar uma ação em andamento.
- **Assistência de trajetória:** calcula e acompanha a trajetória estimada do disparo.
- **Drag automático experimental:** durante o turno local, auxilia o arraste e tenta soltar o botão na força calculada.
- **Leitura da barra nativa:** utiliza a barra vermelha de força como alternativa quando a leitura numérica da cena não está disponível.
- **Calibração local:** ajusta gradualmente a estimativa de força com base nos disparos assistidos válidos.

## 🎮 Como utilizar

1. Instale/carregue a extensão no navegador conforme o formato do projeto.
2. Abra o GunBound World e entre em uma partida.
3. Aguarde a identificação dos jogadores e dos alvos.
4. Use a trava automática ou pressione `Ctrl` para marcar manualmente um ponto.
5. Para abandonar a marcação ou cancelar o Drag, pressione `Esc`.
6. Quando utilizar o Drag automático, acompanhe a barra de força e confirme o resultado do disparo.

Os controles visíveis podem variar conforme a versão do jogo e os elementos disponíveis na página.

## 🧭 Controles

| Controle | Ação |
| --- | --- |
| `Ctrl` | Marcar/ajustar alvo manualmente |
| `Esc` | Limpar alvo ou cancelar o Drag |
| Botão **Travar inimigo** | Ativar a trava automática |
| Botão **Trocar alvo** | Alternar para outro inimigo |
| Botão **Limpar alvo** | Desativar a marcação automática |

## ⚙️ Funcionamento e limitações

- A detecção de alvos e a assistência de mira consideram bots e jogadores humanos.
- As ações automatizadas de Drag continuam condicionadas ao turno do jogador local.
- A trajetória é uma estimativa: vento, terreno, efeitos especiais e diferenças na física do jogo podem afetar o resultado.
- A leitura por cor depende de a barra nativa estar visível e manter o preenchimento esperado.
- Eventos de mouse ou ponteiro sintéticos podem ser bloqueados ou ignorados pelo jogo.
- A calibração é armazenada localmente e não representa confirmação de que o servidor aceitou ou executou o disparo.
- Não há garantia de precisão, compatibilidade permanente ou funcionamento em todas as versões do jogo.

## 🧪 Estado do projeto

O MathMagic Aim está em desenvolvimento experimental. Antes de considerar qualquer recurso estável, é necessário testá-lo em partidas reais, com diferentes mobiles, mapas, condições de vento e situações de jogo.

Relatos de falhas e sugestões são bem-vindos. Ao reportar um problema, informe:
- navegador e versão;
- versão do jogo;
- recurso utilizado;
- comportamento esperado e comportamento observado;
- mensagens relevantes do console, especialmente as iniciadas por `[MathMagic Drag]` ou `[GBW Calibration]`.

## 📜 Licença

Este projeto é distribuído sob a licença **MIT**. Consulte o arquivo [LICENSE](./LICENSE) para ver os termos completos.

---

**MathMagic Aim** · Projeto independente e experimental.

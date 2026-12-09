# Gravidade
App pessoal de calistenia com duas abas: mapa de 19 habilidades e editor/cronômetro EMOM. Interface e dados locais. O APK embute a mesma interface, não pede acesso à internet e não sincroniza dados com o site.

- Web: sirva a pasta `dist/` como arquivos estáticos.
- Testes de lógica: `node --test tests/*.test.mjs`.
- Android (API 26 ou superior): `android/build-apk.sh` com JDK, SDK Android 35, build tools e uma chave de assinatura própria configurados conforme o script. Preserve a mesma chave para atualizar a instalação.

Referências de design: [Material Motion](https://developer.android.com/codelabs/material-motion-android), [caminho do Duolingo](https://blog.duolingo.com/pt/nova-pagina-inicial-duolingo/), cronômetros de intervalos com leitura imediata. Marca e ilustrações vetoriais originais.

## Direção visual 1.1
O mapa se inspira na clareza do [diagrama de metrô de Massimo Vignelli](https://www.moma.org/collection/works/89300): cor por linha, estações e uma baldeação que é um pré-requisito real. O relógio ganhou marcações e diferenciação de fases. Esta edição Android instala lado a lado com 1.0: seu identificador é br.app.gravidade.studio. O site usa o mesmo armazenamento local da versão anterior.

## Direção visual 1.2
Recriação dos padrões visuais observados nos frames da [demonstração do Easy Reps v3.13 no Twitter](https://x.com/Easy_Reps/status/1943771960951157242): lilás claro, exercícios agrupados, doses em cápsulas, controles de descanso compactos. Sem incorporar imagens, marca ou código do app de referência. A edição Android 1.2 atualiza a 1.1 no mesmo pacote.

## Direção visual 1.3
Adaptação visual do Atlas (telas Hoje, Treinar e Aprender observadas no app), com a mesma família Sora, navegação lateral/inferior, paleta índigo e brasa, cartão principal pêssego e anel de progresso próprio do Gravidade. Não usa contas, configurações nem dados do Atlas. Atualização Android da 1.1 e da 1.2.

## Comparação 1.4
A edição **Topo** segue o [mapa de Lorenzo Cabra](https://x.com/cabralorenzo/status/2127767768468430964) e o [medidor do Phantom de Nick Pyl](https://x.com/nickpyl/status/2127357423094731184). A edição **Atlas** usa a mesma estrutura e as mesmas interações, com a identidade do Atlas (Sora, roxo, pêssego e laranja). Sem imagens, logotipos ou código dos exemplos.

Na revisão 1.4, `android/build-comparison.sh DIRETÓRIO_DE_SAÍDA` gerava os dois APKs de comparação. A revisão 1.5 volta a ter um único APK principal. Cada edição é uma instalação de comparação independente, com dados locais separados; nenhuma sobrescreve o Gravidade 1.3.


## Gravidade 1.5
A navegação de 47 px no celular deixa mais espaço para a montanha. O mapa e a lista representam as mesmas habilidades e estados; o caminho registra a evolução local. No EMOM, **Seguir no meu ritmo** mantém o tempo total e deixa a passagem de exercício manual. O histórico registra apenas sessões reais, distinguindo sessão encerrada de treino concluído. O app não pede permissões ou manda dados para fora.

O APK 1.5, com a chave original, atualiza o Gravidade 1.3 e mantém seus dados. As instalações Topo e Atlas de comparação não são atualizadas por ele e têm dados separados.

### Para revisar
- Testes: `node --test tests/*.test.mjs`.
- Prévia: `python3 -m http.server 8787 --bind 127.0.0.1 -d dist`, então acesse `http://127.0.0.1:8787`. Não abra `index.html` diretamente via `file:`, pois ele usa módulos JavaScript.
- Confira na aba Habilidades: trocar a trilha, tocar no nome de uma etapa na montanha, marcar o progresso, recarregar e verificar que ficou salvo.
- Confira na aba EMOM: editar um treino de segundos e repetições; iniciar, pausar, retomar, trocar de aba e voltar; mudar para ritmo livre, marcar uma etapa e encerrar. O minuto não deve trocar o exercício em ritmo livre.
- Para compilar Android, passe `ANDROID_PLATFORM_JAR` (API 35), `ANDROID_BUILD_TOOLS`, `GRAVIDADE_KEYSTORE` e `GRAVIDADE_KEY_PASSWORD` a `android/build-apk.sh`. A chave original não acompanha este código; não é necessário ter uma chave para testar a interface na web.

## Gravidade 1.6
Recupera a linguagem de formas do Atlas: dock flutuante compacto com cápsula atrás do ícone, seletores preenchidos, montanha ampliada e cartão de próximo passo que acompanha a trilha. Progresso, editor, timer e histórico continuam nos mesmos dados locais.

## Gravidade 1.7
Revisão visual inteira a partir do código do Atlas, não de screenshots. Os estilos foram reescritos do zero: as seis camadas de override das versões anteriores deram lugar aos tokens e componentes do Atlas em `app.css` (cartão 26 px, pílulas, Sora com tracking −0,02em, cartão claro que redefine os próprios tokens). Regras e tokens em `DESIGN.md`.

- **Dock** curto e centrado; a cápsula ativa ocupa o item inteiro (ícone + rótulo) e desliza entre as abas. Some enquanto você digita no celular.
- **Habilidades**: seletor de trilha em pílula, montanha ~15% maior no mesmo espaço e com **luz de altitude** (os anéis abaixo da habilidade mais alta dominada acendem em brasa). O cartão claro de próximo passo agora age: "Começar a treinar" e "Marcar como dominada" direto dali, com o painel completo no botão de detalhes. O painel vira folha que sobe no celular.
- **Mascote**: um planetinha laranja, primo do mascote do Atlas, segurando a borda do cartão claro como numa barra.
- **EMOM**: cartão claro de volta, com selo, cápsulas numeradas na ordem do rodízio, a faixa minuto a minuto e "Duplicar"/"Editar" como botão com nome. Histórico e outros treinos em cartões. Excluir um treino passou para dentro do editor.
- **Editor**: campos maiores, seletor Reps/Segundos em pílula, botões [−]/[+] para duração e quantidade e a faixa do rodízio se atualizando enquanto você mexe.
- **Cronômetro**: relógio em cartão escuro com cor por fase, a faixa da sessão mostrando os minutos passados, e o exercício de agora no cartão claro com a ação principal.

- **AMRAP como formato próprio**: no editor, escolha EMOM ou AMRAP. O AMRAP começa direto no ritmo livre depois da contagem, você marca cada exercício e ele conta as voltas; o cartão mostra uma volta que se repete em vez da faixa minuto a minuto. Durante um EMOM, "Seguir em AMRAP" continua trocando de formato no meio da sessão. Treinos salvos antes continuam como EMOM. A aba passou a se chamar **Treinos** (o endereço continua `#emom`).

Lógica do relógio e armazenamento local inalterados; os testes ganharam o caso do formato (`node --test tests/*.test.mjs`). O APK 1.7 (versionCode 8) inclui o novo `dist/ui.js`.

## Gravidade 2.0 — atlas celeste
O sistema de habilidades foi refeito. A montanha linear (19 habilidades) deu lugar a um **atlas celeste**: cada capacidade é uma constelação, cada habilidade uma estrela, a altura no céu é a dificuldade e o brilho é o nível de domínio. A montanha das versões anteriores virou o horizonte de cada constelação.

- **75 habilidades em 6 constelações** (Puxar, Empurrar, Core, Pernas, Equilíbrio, Mobilidade) e 24 caminhos ramificados, com conexões entre constelações (o muscle-up pede dip na barra reta; a HSPU livre pede parada de mãos livre). Lista completa e critérios em `CATALOGO.md`.
- **Pré-requisitos necessários x recomendados.** Os necessários definem o que está "ao alcance"; nada impede registrar uma habilidade distante, e nada é marcado sozinho.
- **Níveis Bronze, Prata, Ouro e Mestre** com critérios por habilidade (repetições, tempo, séries, por lado, variações dentro do mesmo movimento), apresentados como marcos do app, não padrões oficiais.
- **Três escalas:** o céu inteiro → a constelação (com os caminhos, que se destacam ao tocar) → a página da habilidade (nível, marcas com gráfico de evolução, o que falta em ordem, preparatórios, técnica, erros e segurança).
- **Avaliação inicial** por constelação (uns 3 minutos), com a opção explícita de registrar os fundamentos anteriores.
- **Objetivos:** marque uma habilidade como objetivo e a rota até ela aparece no mapa e na página.
- **Integração com Treinos:** "Montar treino com estes" leva os preparatórios para o editor de EMOM/AMRAP; um treino montado assim oferece registrar a marca da habilidade no fim da sessão. A aba EMOM/AMRAP, o cronômetro e os treinos salvos continuam iguais.
- **Migração:** os dados da 1.x (`gravidade.skill.v1`) são lidos uma vez. "Dominada" vira Bronze, "em treino" continua em treino, e um aviso pede para revisar os níveis. A chave antiga não é apagada.
- **Voltar do Android** sobe um nível (habilidade → constelação → céu) em vez de fechar o app.

Arquitetura (cada parte num arquivo):
- `catalog.js`: definições, relações, critérios (dados puros + formatação).
- `progress.js`: estado do usuário, histórico de marcas e níveis, migração, alcance, rota até objetivo, recomendações (funções puras).
- `sky.js`: representação visual (SVG do céu, da constelação, da estrela de domínio).
- `skills.js`: telas, rotas e ações da aba.
- `emom.js`: treinos, com `openDraft()` e o campo `skill` para a integração.

Testes: `node --test tests/*.test.mjs` (catálogo sem ciclos e sem referências quebradas, migração, alcance, recomendações e os testes de EMOM).

# Izuna — Sua nova vida fala outro idioma.

Flashcards de inglês, espanhol e coreano para brasileiros.

Site estático de flashcards para brasileiros aprenderem inglês, espanhol e coreano
natural e útil, organizado pelos níveis A1–C2. Os níveis são estimativas
pedagógicas para organizar o estudo, sem certificação oficial.

Site publicado: https://izuna-flashcards.vercel.app/

## Páginas

| Página | Endereço |
|---|---|
| Início e apresentação | `index.html` |
| Inglês | `ingles.html` |
| Espanhol | `espanhol.html` |
| Coreano | `coreano.html` |
| Novidades | `novidades.html` |
| Exemplos públicos | `exemplos.html`, `exemplos-ingles.html`, `exemplos-espanhol.html`, `exemplos-coreano.html` |

Cada idioma tem página, progresso, favoritos, revisões e cards pessoais separados.
A página inicial apresenta o Izuna, mostra o progresso resumido de cada idioma e
permite continuar de onde a pessoa parou.

## Conteúdo e recursos

- **1.800 cards**: 600 por idioma, 100 por nível e 20 por categoria em cada nível.
- Categorias: Conversas do dia a dia · Planos e compromissos ·
  Comida, cafés e compras · Trabalho e mensagens · Ajuda e imprevistos.
- Frente do card: nos modos de produção (Como dizer?, Digitar, Falar), a
  situação vem com a tradução direta do que dizer (“Diga: …”), usando o campo
  de tradução de cada card; em Entender o idioma e Escutar, a tradução fica
  numa dica opcional para não entregar a resposta.
- Cada card tem situação prática, frase, tradução, explicação de uso,
  minidiálogo com tradução, tom, alternativa e observação quando úteis.
- Cinco modos: **Como dizer?**, **Entender o idioma**, **Escutar**, **Digitar**
  (escrever a frase com conferência tolerante a maiúsculas, acentos e
  pontuação, aceitando a alternativa do card) e **Falar** (reconhecimento de
  voz do navegador com comparação, ou gravar e ouvir a própria voz quando o
  navegador não tiver reconhecimento).
- Áudio em velocidade normal ou devagar, incluindo o minidiálogo, com
  preferência automática por vozes femininas naturais do aparelho e seletor
  de voz com teste em cada página de idioma (a mesma voz vale para cards
  pessoais). A qualidade depende das vozes instaladas no aparelho/navegador.
- Revisão inteligente com quatro avaliações — **Errei** (volta hoje e de novo
  na sessão), **Difícil**, **Bom** e **Fácil** — cada botão mostrando quando o
  card volta, intervalos crescentes a partir do progresso atual e fila de
  “revisar hoje”. Progresso antigo continua válido sem migração destrutiva.
- Desfazer avaliação, retomar sessão interrompida, sequência de dias e meta
  diária configurável (5, 10 ou 20 cards) com lembrete opcional com horário.
- Início guiado após o cadastro (idioma, objetivo, tempo por dia e teste
  rápido de nível, sem bloquear níveis) e painel Hoje na página inicial com
  revisões vencidas, meta, sequência, progresso dos três idiomas e frase do dia.
- Indicador de sincronização no topo: salvando, salvo na conta, offline ou erro.
  O topo é compacto em qualquer largura (logo, botão Menu e idiomas); conta,
  Novidades, tema, compartilhar, instalar e sincronização ficam no menu.
- **Trilhas por objetivo** nas páginas de idioma: Viagem, Restaurante e
  compras, Trabalho, Morar fora, Conversa do dia a dia e Imprevistos,
  juntando cards oficiais pelo tema (quatro trilhas são uma categoria
  inteira; Viagem e Morar fora usam palavras-chave na situação/tradução),
  com progresso por trilha e fila que prioriza vencidos. Cards pessoais não
  entram nas trilhas oficiais.
- Busca de frases, favoritos e botão para reportar erro em um card, com envio
  direto ao Firestore (`cardReports`, só criação por usuário logado e
  verificado; leitura só no Firebase Console), sem exigir conta no GitHub.
- Cards pessoais, backup privado do progresso e importação do backup.
- Tema escuro por padrão, com tema claro opcional e tamanho da fonte
  ajustável (padrão/grande/muito grande), salvo nas preferências da conta.
- Na área da conta: trocar nome de exibição e senha (com reautenticação
  quando o Firebase exige; conta só com Google é orientada sem erro confuso).
- Páginas públicas de exemplos por idioma para busca e divulgação, sem
  liberar o estudo sem cadastro.
- PWA: pode ser instalado na tela inicial e funciona offline depois da primeira visita.
- Cadastro obrigatório para estudar, com e-mail/senha ou Google via Firebase.
- Progresso, favoritos, preferências e cards pessoais sincronizados no Firestore.

## Estrutura de arquivos

```text
index.html                 página inicial
ingles.html                página de inglês
espanhol.html              página de espanhol
coreano.html               página de coreano
assets/ikasi.css           visual compartilhado
assets/ikasi-logo.svg      logo “Arcos trilíngues”
assets/common.js           tema, compartilhar, instalação, offline, meta/
                           lembrete, vozes, sincronização e início guiado
assets/home.js             progresso resumido e painel Hoje da página inicial
assets/firebase-config.js   configuração pública do Firebase
assets/account.js          conta, login e sincronização
privacidade.html           privacidade e uso dos dados
novidades.html             página pública de novidades
exemplos*.html             páginas públicas de exemplos por idioma
assets/language.js         lógica das páginas de idioma
data/cards-en.json         600 cards de inglês
data/cards-es.json         600 cards de espanhol
data/cards-ko.json         600 cards de coreano
cards.json                 cópia completa dos 1.800 cards
manifest.webmanifest       instalação como aplicativo
sw.js                      cache e funcionamento offline
icons/                     ícones do aplicativo
og-image.png               imagem de compartilhamento
```

A identidade visual usa a logo **Arcos trilíngues**: azul para inglês, laranja
para espanhol e violeta para coreano ao redor da letra “i”.

As páginas de idioma carregam apenas o arquivo de cards daquele idioma.
O `cards.json` completo é mantido como cópia de referência e compatibilidade.

## Publicar ou atualizar no GitHub Pages

1. Extraia o `izuna-site.zip`.
2. Copie **todos os arquivos e pastas** para a raiz do repositório, substituindo
   os arquivos antigos quando o sistema perguntar.
3. Confira se `index.html`, `ingles.html`, `espanhol.html`, `coreano.html`,
   `privacidade.html`, `novidades.html`, `exemplos.html`,
   `exemplos-ingles.html`, `exemplos-espanhol.html`, `exemplos-coreano.html`,
   `assets`, `data`, `icons`,
   `manifest.webmanifest` e `sw.js` ficaram na raiz.
4. No GitHub Desktop, faça commit e depois **Push origin**.
5. Aguarde o GitHub Pages atualizar e recarregue com **Ctrl+F5**.

Não coloque os arquivos dentro de uma pasta extra. O `index.html` precisa ficar
diretamente na raiz do repositório.

## Testar localmente

Abrir os arquivos direto do disco pode bloquear a leitura dos cards.
Na pasta do projeto, rode:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Cards pessoais e backup

No botão **“Adicionar cards”** de cada idioma:

- **Um card**: adiciona uma frase por vez.
- **Vários de uma vez**: cola uma lista simples ou JSON.
- **Meus cards**: edita ou exclui cards pessoais daquele idioma.
- **Meus dados**: exporta/importa backup privado e apaga dados locais.

O backup contém progresso, favoritos, preferências, atividade e cards pessoais.
Ele não publica nada. A opção avançada de baixar `cards.json` completo existe
apenas para quem quiser publicar cards pessoais no site.

## Formato dos cards

```json
{
  "id": "en-a1-conv-01",
  "idioma": "en",
  "nivel": "A1",
  "categoria": "Conversas do dia a dia",
  "frente": "Situação ou pergunta em português",
  "verso": "I'm running late. — Estou atrasado.",
  "situacao": "Você vai chegar depois do horário combinado. Como avisar?",
  "frase": "I'm running late.",
  "traducao": "Estou atrasado.",
  "explicacao": "Use para avisar que vai chegar depois do combinado.",
  "dialogo": [["I'm running late.", "Estou atrasado."]],
  "tom": "neutro",
  "alternativa": "",
  "nota": ""
}
```

`idioma`: `en`, `es` ou `ko`. `nivel`: `A1` a `C2`.

## Firebase

O login usa Firebase Authentication (e-mail/senha e Google) e o progresso usa
Cloud Firestore. As senhas não são salvas no Firestore. O projeto configurado é
`ikasi-b0f2e`, no plano Spark, com banco Standard `(default)` em São Paulo
(`southamerica-east1`), domínios `izuna-flashcards.vercel.app`,
`ikasi-flashcards.github.io` e `localhost` autorizados e regras de
`firebase/firestore.rules` publicadas em 2026-12-28.
Na fase 3 as regras ganharam a coleção `cardReports` (relatos de erro, só
criação); **Danilo precisa colar e publicar as regras novas no Firebase
Console para o envio direto de relatos funcionar**.
Detalhes em `firebase/PLANO-FIREBASE.md`.

## Meta, lembrete e vozes

A meta diária (5, 10 ou 20 cards), o lembrete, o início guiado e a voz
escolhida ficam nas preferências sincronizadas da conta. O lembrete aparece
dentro do Izuna quando ele está aberto ou instalado e, com permissão, também
como notificação do navegador. Sem um servidor de notificações push, o aviso
não é garantido com o site totalmente fechado.

A pronúncia usa a síntese de voz do aparelho/navegador, preferindo vozes
femininas naturais conhecidas (por exemplo Aria/Jenny/Samantha em inglês,
Dalia/Paloma/Sabina em espanhol e SunHi/Heami/Yuna em coreano, quando
existirem). Decisão de Danilo em 2026-12-28: por enquanto, só melhorar a voz do
aparelho. Nada de áudios pré-gerados nem de conta em serviço de voz agora.

No modo **Falar**, o reconhecimento de voz é do navegador/aparelho
(`SpeechRecognition`) e pode enviar o áudio ao serviço do navegador para
transcrever. O Izuna não guarda gravações nem transcrições na conta; a
gravação de reserva (ouvir a própria voz) fica só na memória da página. O
microfone só é pedido ao tocar em falar ou gravar.

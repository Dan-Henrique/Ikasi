# Ikasi — Flashcards EN / ES / KO

Site estático de flashcards para brasileiros aprenderem inglês, espanhol e coreano
natural e útil, organizado pelos níveis A1–C2 do CEFR (estimativas pedagógicas,
sem certificação). Interface em português brasileiro, funciona no celular e no computador.

## Conteúdo

- **1.800 cards iniciais**: 600 por idioma (inglês, espanhol, coreano),
  100 por nível (A1, A2, B1, B2, C1, C2), 20 por categoria em cada nível.
- Categorias: Conversas do dia a dia · Planos e compromissos ·
  Comida, cafés e compras · Trabalho e mensagens · Ajuda e imprevistos.
- Cada card: situação prática, frase, tradução natural, explicação de uso,
  minidiálogo com tradução, tom (neutro/informal/educado), alternativa e observação.
- Dois modos: **Como dizer?** e **Entender o idioma**. Sessões de 5, 10 ou 20 cards;
  cards marcados "Preciso revisar" voltam primeiro nas próximas sessões.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O site inteiro (visual + lógica). Não precisa editar para adicionar cards. |
| `cards.json` | A base de cards, carregada por caminho relativo (`./cards.json`). |

Formato de cada card no `cards.json` (campos `id`, `categoria`, `frente`, `verso`
sempre presentes; os demais enriquecem o verso do card):

```json
{
  "id": "en-a1-conv-01",
  "idioma": "en",
  "nivel": "A1",
  "categoria": "Conversas do dia a dia",
  "frente": "Situação/pergunta em português",
  "verso": "I'm running late. — Estou atrasado.",
  "situacao": "...", "frase": "I'm running late.", "traducao": "Estou atrasado.",
  "explicacao": "...", "dialogo": [["...","..."],["...","..."]],
  "tom": "neutro", "alternativa": "", "nota": ""
}
```

`idioma`: `en`, `es` ou `ko`. `nivel`: `A1`…`C2`.

## Publicar no GitHub Pages

1. Crie um repositório e envie `index.html` e `cards.json` para a raiz.
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. Pronto: o site abre em `https://SEU-USUARIO.github.io/SEU-REPO/`.

> Abrir o `index.html` direto do disco (`file://`) não carrega o `cards.json`
> (bloqueio do navegador). Para testar localmente: `python3 -m http.server`
> na pasta e abra `http://localhost:8000`.

## Adicionar cards novos (sem mexer no código)

Botão **"+ Adicionar cards"** no topo do site:

1. **Um por vez** — frente, verso, categoria, nível e idioma.
2. **Vários de uma vez** — cole CSV com ponto e vírgula
   (`frente;verso;categoria;nivel;idioma`, os três últimos opcionais)
   ou JSON (lista de objetos com `id`, `categoria`, `frente`, `verso` e,
   se quiser, `frase`, `traducao`, `explicacao`, `dialogo`, `tom`, `alternativa`, `nota`).
   Ideal para colar o que você gerar com IA.
3. Os cards novos ficam salvos no **localStorage** do navegador e entram nas
   sessões na hora (mesclados com o `cards.json`, sem duplicar pelo `id`).
4. **Sincronizar para todos os dispositivos**: clique em
   **"Baixar cards.json atualizado"** (cards antigos + novos) e substitua o
   arquivo no GitHub. Quem abrir o site passa a ver os cards novos.

Cards pessoais podem ser editados e excluídos no mesmo painel.
O progresso de estudo também fica no navegador, separado por idioma e nível
(site estático não tem contas — a sincronização é pelo `cards.json` baixado).

## Prompt para gerar cards novos com IA

```
Gere 20 flashcards de [inglês americano / espanhol neutro latino-americano /
coreano educado 해요체] nível [A1..C2] do CEFR, categoria [categoria],
para brasileiros. Frases naturais e úteis em situações reais, sem exercícios
artificiais nem tradução literal. Responda só com JSON: lista de objetos com
id, idioma, nivel, categoria, frente (situação em português), verso
(frase + tradução), frase, traducao, explicacao, dialogo (2 falas com tradução),
tom, alternativa, nota.
```

Cole o JSON no painel "Adicionar cards → Colar vários de uma vez".

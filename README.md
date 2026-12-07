# Diário da Tumba — extensão do Owlbear Rodeo

Diário da campanha, NPCs e missões da **Tumba da Aniquilação** (D&D 5e) dentro do Owlbear Rodeo.
Todo mundo na mesa lê e edita junto, em tempo real, e tudo fica salvo no Firebase (Firestore).

## O que tem

**Diário**
- Entradas por tipo: Sessão, Pista, Rumor, Tesouro e Nota, com número da sessão e dia em Chult.
- Formatação simples: `**negrito**`, `*itálico*`, `## subtítulo`, `- listas`, `> citação`.
- `[[Nome do NPC]]` vira um link que abre a ficha do NPC.
- Fixar no topo, busca, filtro por tipo, autor e "editado por".
- Quando alguém escreve, a mesa recebe um aviso do Owlbear.

**NPCs**
- Cartões com retrato, atitude (aliado → hostil) e situação (vivo, morto, desaparecido).
- Agrupados: Porto Nyanzaru, Guias, Facções, Selva de Chult, Omu e Fane, Tumba, Deuses Trapaceiros.
- "O que sabemos": texto que qualquer jogador edita.
- Anotações dos jogadores: cada um anota o que quiser sobre o NPC, com nome e hora.
- Retrato: escolher dos assets do Owlbear (mestre), usar a imagem do token selecionado ou colar um link.
- **Mostrar à mesa**: abre um cartão com o retrato e o nome no centro da tela de todos.
- **Vincular ao token**: depois, clique com o botão direito no token → *Ficha do NPC no diário*.
  O mestre também tem *Apresentar NPC à mesa* direto no token.

**Missões**: título, quem pediu, recompensa, detalhes e situação (ativa, em espera, concluída, falhou).

**Aba Mestre** (só o mestre vê)
- Contador de **dias em Chult** que aparece no topo para todos.
- **Catálogo secreto de NPCs** protegido por uma senha: NPCs ainda ocultos e o **segredo** de cada um.
  Toque em *Revelar* quando o grupo conhecer alguém; o segredo continua só com você.
- Importar catálogo em JSON.
- **Últimas edições** com *Desfazer* (cada edição guarda a versão anterior).
- **Lixeira**: nada é apagado de verdade pelos jogadores; o mestre restaura.

## Instalar no Owlbear

1. Perfil → **Extensions** → **Add Extension** → cole
   `https://lowalonso.github.io/tumba-diario-owlbear/manifest.json`
2. Ative a extensão na sala (para todos os jogadores).
3. O mestre abre o ícone do livro, cola a configuração web do Firebase (só uma vez por sala) e pronto:
   os jogadores recebem a conexão automaticamente.
4. Na aba **Mestre**, crie a senha do catálogo e importe o arquivo de NPCs.

## Firebase

- Projeto: `tumba-aniquilacao` (plano gratuito Spark), Firestore em `southamerica-east1`.
- Login: **Anônimo** (ativado em Authentication → Método de login).
- Regras: [`firestore.rules`](firestore.rules). Jogadores leem e editam diário, missões e NPCs revelados,
  mas não apagam nada. O catálogo do mestre fica em `campanhas/{campanha}/mestre/{sha256(senha)}/npcs`,
  um caminho que só quem sabe a senha consegue montar.
- A configuração web do Firebase (apiKey etc.) não é segredo; ela fica nos metadados da sala do Owlbear,
  não neste repositório.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `manifest.json` | Manifesto da extensão |
| `index.html`, `style.css`, `main.js` | Painel do diário |
| `db.js` | Firebase (login anônimo + Firestore em tempo real) |
| `background.js` | Menu de contexto nos tokens, cartão "Mostrar à mesa" e avisos |
| `card.html` | Cartão do NPC mostrado para a mesa |
| `util.js` | Constantes e formatação |

Site estático, sem build. Para testar fora do Owlbear: `npx serve .` e abra `http://localhost:3000/?mestre=1`.

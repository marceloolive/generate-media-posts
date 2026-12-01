# Estúdio de Conteúdo design plan

Status: approved on December 1, 2026, including the screens for the open source project.

The wireframes show the Portuguese interface. The [interface glossary](#interface-glossary) at the end lists the English text for every label.

## Product

- **What it is:** a studio for producing Instagram content in volume, for any niche.
- **Who it's for:** creators, small businesses and social media managers who handle several accounts, in teams of 1 to 5 people.
- **Main job:** review and approve generated posts, fast and in batches.
- **Distribution:** open source (MIT), installable by anyone.

Posts from each niche bring their own colors. That is why the interface is neutral and does not compete with the content.

## Concept: Grid

The interface is neutral, cool and quiet, so each client's content shows in its true colors. The memorable element is the Instagram profile grid. It appears as a calendar view and, in the queue, as "where it lands in the feed" next to every decision. Approvers judge how a post will look on the profile, not the post on its own.

## Palette

| Name | Hex | Role |
|---|---|---|
| Ice (Gelo) | `#F6F7F9` light, `#101114` dark | Background. Neutral and cool, so it does not shift the colors of photos. |
| Petrol (Petróleo) | `#1F2328` light, `#F1F3F4` dark | Text, structure, primary buttons and the approved status. The name is historical: it is now a neutral ink. |
| Lichen (Líquen) | `#5D6470` light, `#9AA0AA` dark | Secondary text, dividers and the generating status (outline only) |
| Signal (Sinal) | `#F5821F` | Waiting for you. Text on this color is always dark. |
| Mulberry (Amora) | `#B3215C` light, `#E0568A` dark | Rejected and errors |
| Leaf (Folha) | `#2F9E6A` light, `#3DBB83` dark | Published and connection OK |

The interface has no accent color, in the spirit of Google Flow (see [flow-reference.md](flow-reference.md)). These values are our approximation, not Google's, which are not published. Light and dark values come from `src/app/globals.css`.

- Status color appears as a 4px strip under the thumbnail, never on top of the image.
- Status colors are never used on buttons or decoration.

## Typography

One family: **Google Sans**, the family Google Flow uses. It has no width axis, so hierarchy comes from size and weight (400, 500 and 700), with normal letter spacing and a line height of 1.5 for text.

| Role | Size and weight | Use |
|---|---|---|
| Hook | 26px, 500, line height 1.2, up to 3 lines | What you judge first |
| Page title | 20px, 500 | Screen titles |
| Body | 16px, 400, line height 1.5, at most 70 characters per line | Interface, captions and notes |
| Small | 14px, 400 or 500, tabular numerals for dates, times and timecodes | Calendar, lists, metadata |
| Label | 12px to 14px, 500 | Buttons, badges |

- The scale follows the measurements published for Flow by a third party (16px body, 14px small, 500 for section headers). They are not official Google values.
- Posts rendered as Instagram images still use Archivo, because that is content and not interface.
- Labels in sentence case. No all caps, no monospace font, no metadata joined with " · ".

## Layout

**Alignment**
- Everything is left aligned.
- Numbers in columns are right aligned.
- The preview is centered in its area, on Ice, with no frame.

**Structure**
- Navigation rail on the left: Queue, Calendar, Reels and Accounts. On phones it becomes a bottom bar.
- Corner radius: 0 on the grid (as on Instagram), 8px on the preview and 6px on buttons.

**Legend**
- Status, shown as a strip under the thumbnail: ◐ Signal waiting for you, ● Petrol approved, ✕ Mulberry rejected, ✓ Leaf published, ◌ Lichen generating.
- Format: ▦ carousel, ■ single image, ▶ Reels.

### Calendar, agenda view

All 90 days on one screen: 13 weeks × 7 days × 2 slots.

```
┌────┬──────────────────────────────────────────────────────────────────────┐
│Fila│ Calendário   @padariaflor ▾    [Agenda] Feed    1 dez a 28 fev       │
│ 12 │                                                  Linha: todas ▾      │
│    ├──────────────────────────────────────────────────────────────────────┤
│Cal.│          seg     ter     qua     qui     sex     sáb     dom         │
│    │  1 dez   ●▦ ●■   ●▶ ●▦   ●■ ●▦   ◐▦ ◐▶   ◐■ ◐▦   ◌▶ ◐■   ◐▦ ◐■ ┌──────┐│
│Reel│  8 dez   ◐▶ ◐▦   ✕■ ◐▦   ◐▦ ◐■  [◐▶ ◐▦]  ◌▦ ◌■   ◌■ ◌▶   ◌▦ ◌■ │qui 11││
│  3 │ 15 dez   ◌▦ ◌▶   ◌■ ◌▦    ·  ·    ·  ·    ·  ·    ·  ·    ·  · │12h ▶ ││
│    │   ⋮                    13 semanas                             │Como  ││
│Con.│ 23 fev    ·  ·    ·  ·    ·  ·    ·  ·    ·  ·    ·  ·    ·  · │fazemo││
│ ✓  │                                                               │19h ▦ ││
│    │ 41 aprovados   22 esperando você   3 reprovados   114 vazios  └──────┘│
└────┴──────────────────────────────────────────────────────────────────────┘
```

- Choosing a content line fades the other slots to Lichen.
- Clicking a day opens a drawer with its two hooks.

### Calendar, feed view

```
┌────┬──────────────────────────────────────────────────────────────────────┐
│    │ Calendário   @padariaflor ▾    Agenda [Feed]   Mostrar: até 28 fev ▾ │
│    ├──────────────────────────────────────────────────────────────────────┤
│    │      ┌─────────┐┌─────────┐┌─────────┐   Topo = o que sai por último,│
│    │      │ ■       ││ ▦       ││ ▶       │   como no perfil.             │
│    │      │  foto   ││  foto   ││  capa   │                               │
│    │      │   3:4   ││   3:4   ││   3:4   │   Arraste para trocar a ordem │
│    │      └━━━◌━━━━━┘└━━━◐━━━━━┘└━━━◐━━━━━┘   de posts ainda não          │
│    │       13/12 19h  13/12 12h  12/12 19h     publicados.                │
│    │      ┌─────────┐┌─────────┐┌─────────┐                               │
│    │      │ ▦       ││ ■       ││ ▦       │                               │
│    │      └━━━◐━━━━━┘└━━━●━━━━━┘└━━━✓━━━━━┘                               │
│    │        ⋮   (rola até os posts já publicados, vindos do Instagram)    │
└────┴──────────────────────────────────────────────────────────────────────┘
```

- The top row is the post that goes out last, as on the profile.
- Unpublished posts can be dragged to change their order.
- Scrolling down reaches the posts already published, loaded from Instagram, so you can see where the real feed meets the planned one.

### Approval queue

```
┌────┬────────────────┬────────────────────────────┬────────────────────────┐
│    │ 12 esperando   │                            │ Quinta, 11 de dez, 19h │
│    │ ☑ ▦ 11/12 19h  │     ┌────────────────┐     │ Carrossel, 6 telas     │
│    │ ☑ ■ 12/12 12h  │     │                │     │ Linha: Bastidores      │
│    │▸☐ ▶ 12/12 19h  │     │  preview 4:5,  │     │ Versão 2               │
│    │ ☐ ▦ 13/12 12h  │     │  tamanho real  │     │                        │
│    │ ☐ ■ 13/12 19h  │     │                │     │ Como fazemos o pão     │
│    │   ⋮            │     └────────────────┘     │ de fermentação natural │
│    │                │       ◂  1 de 6  ▸         │ em 36 horas (Expanded) │
│    │ 2 selecionados │                            │                        │
│    │ Aprovar 2 (⇧A) │                            │ Onde entra no feed     │
│    │                │                            │ ┌───┬───┬───┐          │
│    │                │                            │ │ ■ │ ▦ │ ▶ │          │
│    │                │                            │ ├───┼───┼───┤          │
│    │                │                            │ │▒▦▒│ ■ │ ▦ │ ← este   │
│    │                │                            │ └───┴───┴───┘          │
│    │                │                            │ Você reprovou a v1:    │
│    │                │                            │ "gancho genérico"      │
│    │                │                            │ [Aprovar A][Reprovar R]│
├────┴────────────────┴────────────────────────────┴────────────────────────┤
│ J e K navegam, X seleciona, A aprova, R reprova, ⇧A aprova a seleção      │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Approve:** the thumbnail moves into its place in the mini grid and its strip turns Petrol. This is the only animation in the app, and it respects `prefers-reduced-motion`. The queue then moves to the next post and shows "Approved. Undo" for 10 seconds.
- **Reject:** opens an inline field with rejection reasons, configured per account, and an optional note. The message reads "Rejected. Generating a new version".
- **New versions:** show the note from the rejection that caused them, so you can check the problem was fixed.

Queue on a phone:

```
┌──────────────────────────┐
│ 3 de 12     qui 11, 19h ▦│
│ ┌──────────────────────┐ │
│ │     preview 4:5      │ │
│ └━━━━━━━━━◐━━━━━━━━━━━━┘ │
│ Como fazemos o pão de    │
│ fermentação natural      │
│ Ver no feed ▾            │
├──────────────────────────┤
│ [  Reprovar  ][ Aprovar ]│  ← within thumb reach
└──────────────────────────┘
```

### Post detail

```
┌────┬──────────────────────────────────────────────────────────────────────┐
│    │ ‹ Fila   Quinta, 11 de dez, 19h   Carrossel   Bastidores   ◐ Versão 3│
│    ├──────────────────────────────┬───────────────────────────────────────┤
│    │  ┌────────────────────────┐  │ Como fazemos o pão de fermentação     │
│    │  │                        │  │ natural em 36 horas                   │
│    │  │      preview 4:5       │  │ Na v2: "Nosso processo artesanal"     │
│    │  │                        │  │                                       │
│    │  └━━━━━━━━━━◐━━━━━━━━━━━━┘  │ Legenda ▾   Hashtags ▾   Texto alt. ▾ │
│    │  [1][2][3][4][5][6]          │                                       │
│    │                              │ Histórico                             │
│    │  [Aprovar A] [Reprovar R]    │ ◐ v3  hoje, 9h12     gerada           │
│    │                              │ ✕ v2  ontem, 18h40   Ana              │
│    │                              │      Gancho fraco: "falta um número   │
│    │                              │      ou um detalhe concreto"          │
│    │                              │ ✕ v1  ontem, 10h02   Bruno            │
│    │                              │      Visual: "capa escura demais"     │
└────┴──────────────────────────────┴───────────────────────────────────────┘
```

- Each version in the history shows its status, who decided and why.
- Clicking a version switches the preview to it.
- The previous hook appears right under the current one, for comparison.

### Reels pipeline

```
┌────┬──────────────────────────────────────────────────────────────────────┐
│    │ Reels em produção: 9                        ☐ Só os que esperam você │
│    ├────────────────┬─────────┬──────────┬──────────┬──────────┬──────────┤
│    │                │ Roteiro │ Vídeo    │ Áudios   │ Legenda  │ Vídeo    │
│    │                │         │ sem áudio│          │ sincron. │ final    │
│    ├────────────────┼─────────┼──────────┼──────────┼──────────┼──────────┤
│    │ 12/12 Do forn… │    ●    │    ●     │ ◐ você   │    ·     │    ·     │
│    │ 15/12 3 erros… │    ●    │    ◌     │    ·     │    ·     │    ·     │
│    │ 17/12 Antes e… │    ✕    │    ·     │    ·     │    ·     │    ·     │
│    ├────────────────┴─────────┴──────────┴──────────┴──────────┴──────────┤
│    │ Do forno para a mesa, etapa 3 de 5: enviar áudios                    │
│    │ ●━━━━━━━●━━━━━━━◐───────○───────○                                    │
│    │ ┌──────────────────────┐   Faltam 2 áudios, pedidos pelo roteiro:   │
│    │ │ vídeo sem áudio 9:16 │   ✓ narração 1       0:00 a 0:14           │
│    │ │                      │   ○ narração 2       0:14 a 0:31  Enviar   │
│    │ └──────────────────────┘   ○ trilha, opcional             Enviar   │
│    │ 0:00 ▁▃▅▂▁▆▃▁▂▅▃▁ 0:31     Ou arraste os arquivos para cá          │
└────┴──────────────────────────────────────────────────────────────────────┘
```

- Each row is a Reels and each column is a stage, so it is clear where each video is stuck.
- Stages that depend on a person, such as the audio upload, show a Signal marker with "you". Automatic stages show an outline.
- The five stages are a real sequence, so numbering them ("stage 3 of 5") is justified.
- The lower area changes with the stage: text for the script, a player for the video, the list of clips the script asks for during the audio upload, and a timeline for the synced captions.

## Screens for the open source project

### Demo mode

A fresh installation opens in this state. The data is sample data from three different niches, and generation is simulated. Nothing is published.

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Modo demonstração: os posts são exemplos e nada é publicado.              │
│                                          [Conectar uma conta de verdade]  │
├────┬──────────────────────────────────────────────────────────────────────┤
│Fila│ Fila   @padariaflor ▾                                                │
│ 12 │        ┌──────────────────────┐                                      │
│    │        │ @padariaflor     ✓   │   Contas de exemplo de três nichos,  │
│Cal.│        │ @clinicamovimento    │   para você ver o painel com         │
│    │        │ @atelielinho         │   conteúdos diferentes.              │
│Reel│        └──────────────────────┘                                      │
│    │  (o resto é igual à fila real)                                       │
└────┴──────────────────────────────────────────────────────────────────────┘
```

- The top bar stays on every screen: Petrol background with Ice text. It does not use a status color. Lichen with white text would fall below AA contrast.
- Approve and reject really work. Rejecting produces a sample "new version" within seconds, to show the full cycle.
- "Connect a real account" opens the first-run setup. Sample data can be deleted with one click in Settings.

### First-run setup

The setup is a real sequence, so its steps are numbered. The step shown is the hardest one: connecting Instagram.

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Configurar o Estúdio                              Usar o modo demonstração│
├─────────────────────────┬─────────────────────────────────────────────────┤
│ ✓ 1 Sua conta           │ Conectar o Instagram                            │
│ ▸ 2 Instagram           │                                                 │
│   3 Provedor de IA      │ Antes de começar, confira:                      │
│   4 Linhas de conteúdo  │ ✓ A conta do Instagram é profissional           │
│   5 Equipe (opcional)   │   (comercial ou de criador de conteúdo)         │
│                         │ ○ Você criou um app no Meta for Developers      │
│                         │   Como criar o app, passo a passo ↗             │
│                         │                                                 │
│                         │ Endereço de retorno para colar no app da Meta   │
│                         │ [ https://seu-dominio/auth/meta/callback ][Copiar]│
│                         │                                                 │
│                         │ ID do app                                       │
│                         │ [ 1234567890                              ]     │
│                         │ Chave secreta do app                            │
│                         │ [ ••••••••••••••••                        ]     │
│                         │ Fica criptografada e não é mostrada de novo.    │
│                         │                                                 │
│                         │ [Conectar com o Instagram]     Voltar           │
└─────────────────────────┴─────────────────────────────────────────────────┘
```

- Errors say what to do. Example: "Instagram refused the connection because the account is personal. Switch to a professional account in the Instagram app and try again."
- Step 3 follows the same model: choose the provider, paste the key and test the connection before moving on.
- Step 4 comes with suggested content lines and rejection reasons, which the person edits.

### Settings

```
┌────┬──────────────────────────────────────────────────────────────────────┐
│    │ Configurações                                                        │
│    ├──────────────────┬───────────────────────────────────────────────────┤
│    │ Contas           │ Contas do Instagram                [Conectar conta]│
│    │ Membros          │                                                   │
│    │ Linhas de conteúdo│ @padariaflor        Conectada       Reconectar    │
│    │ Motivos de       │                     Renova em 41 dias  Desconectar│
│    │  reprovação      │ @clinicamovimento   Expira em 5 dias   Reconectar │
│    │ Provedor de IA   │                     Reconecte para não parar as   │
│    │ Segurança        │                     publicações.                  │
│    │ Dados de exemplo │                                                   │
│    │                  │ Membros                            [Convidar]     │
│    │                  │ Ana     ana@exemplo.com     Administradora  ▾     │
│    │                  │ Bruno   bruno@exemplo.com   Aprovador       ▾     │
│    │                  │ Carla   carla@exemplo.com   Editora         ▾     │
│    │                  │                                                   │
│    │                  │ Provedor de IA                                    │
│    │                  │ Chave terminada em 3f2a   [Trocar chave]          │
└────┴──────────────────┴───────────────────────────────────────────────────┘
```

- "Expires in 5 days" gets a Signal marker, because it is work waiting for someone. "Connected" gets a Leaf marker. The text itself is always Petrol, because orange or green text on Ice fails AA contrast.
- Keys are never shown in full again, only their last 4 characters.
- Roles:
  - **Admin:** everything.
  - **Approver:** approves and rejects.
  - **Editor:** views, comments and uploads audio, but cannot approve.
- Security shows active sessions and the record of who approved what.

## Principles

1. **The content belongs to the client.** The interface is neutral, and color exists only as status.
2. **Boldness in one place: the grid.** Every decision can be seen in the context of the profile, and that is where the only animation happens.
3. **No niche built in.** Content lines, rejection reasons, tone and posting times are set per account.
4. **Many accounts, one gesture.** The account switcher is always at the top.
5. **Color is status, shape is format.**
6. **Type width has a job.** Expanded for what you judge, normal for what you read, condensed for what you scan.
7. **Keyboard first, thumb second.**
8. **Every rejection teaches, and every batch can be undone.** No "are you sure?": every action can be undone for 10 seconds.

## Quality floor

- Works on phones from 360px wide.
- Keyboard focus is always visible.
- Respects `prefers-reduced-motion`.
- Text contrast is at least AA.
- Interface in Portuguese and English. Labels must fit text up to 30% longer.

## Interface glossary

The Portuguese labels in the wireframes and their English versions.

| Portuguese | English |
|---|---|
| Fila | Queue |
| Calendário | Calendar |
| Contas | Accounts |
| Configurações | Settings |
| Membros | Members |
| Linha de conteúdo | Content line |
| Motivos de reprovação | Rejection reasons |
| Provedor de IA | AI provider |
| Segurança | Security |
| Dados de exemplo | Sample data |
| Agenda / Feed | Agenda / Feed |
| Esperando você | Waiting for you |
| Aprovado / Aprovar | Approved / Approve |
| Reprovado / Reprovar | Rejected / Reject |
| Publicado | Published |
| Gerando | Generating |
| Vazio | Empty |
| Desfazer | Undo |
| Gancho | Hook |
| Legenda | Caption |
| Texto alt. | Alt text |
| Histórico | History |
| Versão | Version |
| Carrossel | Carousel |
| Onde entra no feed | Where it lands in the feed |
| Reels em produção | Reels in production |
| Roteiro | Script |
| Vídeo sem áudio | Video without audio |
| Áudios | Audio |
| Legenda sincronizada | Synced captions |
| Vídeo final | Final video |
| Enviar | Upload |
| Modo demonstração | Demo mode |
| Conectar uma conta de verdade | Connect a real account |
| Configurar o Estúdio | Set up the Studio |
| Usar o modo demonstração | Use demo mode |
| Conectar com o Instagram | Connect with Instagram |
| Endereço de retorno | Callback URL |
| Chave secreta do app | App secret |
| Conectada | Connected |
| Renova em 41 dias | Renews in 41 days |
| Expira em 5 dias | Expires in 5 days |
| Reconectar / Desconectar | Reconnect / Disconnect |
| Convidar | Invite |
| Administrador / Aprovador / Editor | Admin / Approver / Editor |
| Trocar chave | Replace key |

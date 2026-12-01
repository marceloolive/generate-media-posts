/**
 * Interface text in every supported language.
 * When you add a key, add it to both languages. See docs/design.md for the glossary.
 */
const ptBR = {
  appName: "Estúdio de Conteúdo",
  nav: {
    queue: "Fila",
    calendar: "Calendário",
    reels: "Reels",
    accounts: "Contas",
    main: "Navegação principal",
  },
  demo: {
    banner: "Modo demonstração: os posts são exemplos e nada é publicado.",
    connectReal: "Conectar uma conta de verdade",
    connectRealSoon: "A conexão com o Instagram chega numa próxima etapa.",
    sampleAccount: "Conta de exemplo",
  },
  account: {
    switch: "Trocar de conta",
  },
  status: {
    generating: "Gerando",
    waiting: "Esperando você",
    approved: "Aprovado",
    rejected: "Reprovado",
    published: "Publicado",
    empty: "Vazio",
  },
  format: {
    carousel: "Carrossel",
    image: "Imagem",
    reels: "Reels",
  },
  queue: {
    title: "Fila",
    waitingCount: (n: number) => (n === 1 ? "1 esperando" : `${n} esperando`),
    empty: "Nada esperando aprovação. Os próximos posts aparecem aqui assim que forem gerados.",
    selectPost: "Escolha um post na lista para revisar.",
    slides: (n: number) => (n === 1 ? "1 tela" : `${n} telas`),
    line: "Linha",
    version: (n: number) => `Versão ${n}`,
    previousRejection: (author: string, version: number) =>
      `${author} reprovou a v${version}:`,
    whereInFeed: "Onde entra no feed",
    thisPost: "este",
    approve: "Aprovar",
    reject: "Reprovar",
    actionsSoon: "Aprovar e reprovar chegam na próxima etapa.",
    shortcuts: "J e K navegam, A aprova, R reprova",
    back: "Fila",
    caption: "Legenda",
    preview: "Prévia",
  },
  calendar: {
    title: "Calendário",
    range: (from: string, to: string) => `${from} a ${to}`,
    summary: "Resumo do trimestre",
    weekdays: ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"],
    noPost: "Vaga sem post",
  },
  reels: {
    title: "Reels em produção",
    stages: {
      script: "Roteiro",
      silent_video: "Vídeo sem áudio",
      audio: "Áudios",
      captions: "Legenda sincronizada",
      final_video: "Vídeo final",
    },
    stageStatus: {
      pending: "Não começou",
      working: "Em andamento",
      needs_person: "Esperando você",
      done: "Pronto",
      rejected: "Reprovado",
    },
    empty: "Nenhum Reels em produção nesta conta.",
  },
  accounts: {
    title: "Contas",
    posts: (n: number) => (n === 1 ? "1 post planejado" : `${n} posts planejados`),
  },
  home: {
    noAccounts:
      "Nenhuma conta encontrada. Rode pnpm db:setup para carregar os dados de demonstração.",
  },
  loading: "Carregando",
};

export type Messages = typeof ptBR;

const en: Messages = {
  appName: "Estúdio de Conteúdo",
  nav: {
    queue: "Queue",
    calendar: "Calendar",
    reels: "Reels",
    accounts: "Accounts",
    main: "Main navigation",
  },
  demo: {
    banner: "Demo mode: these posts are samples and nothing is published.",
    connectReal: "Connect a real account",
    connectRealSoon: "Connecting Instagram arrives in a later step.",
    sampleAccount: "Sample account",
  },
  account: {
    switch: "Switch account",
  },
  status: {
    generating: "Generating",
    waiting: "Waiting for you",
    approved: "Approved",
    rejected: "Rejected",
    published: "Published",
    empty: "Empty",
  },
  format: {
    carousel: "Carousel",
    image: "Image",
    reels: "Reels",
  },
  queue: {
    title: "Queue",
    waitingCount: (n: number) => `${n} waiting`,
    empty: "Nothing is waiting for approval. New posts show up here as soon as they are generated.",
    selectPost: "Choose a post in the list to review it.",
    slides: (n: number) => (n === 1 ? "1 slide" : `${n} slides`),
    line: "Line",
    version: (n: number) => `Version ${n}`,
    previousRejection: (author: string, version: number) => `${author} rejected v${version}:`,
    whereInFeed: "Where it lands in the feed",
    thisPost: "this one",
    approve: "Approve",
    reject: "Reject",
    actionsSoon: "Approve and reject arrive in the next step.",
    shortcuts: "J and K move, A approves, R rejects",
    back: "Queue",
    caption: "Caption",
    preview: "Preview",
  },
  calendar: {
    title: "Calendar",
    range: (from: string, to: string) => `${from} to ${to}`,
    summary: "Quarter summary",
    weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    noPost: "Empty slot",
  },
  reels: {
    title: "Reels in production",
    stages: {
      script: "Script",
      silent_video: "Video without audio",
      audio: "Audio",
      captions: "Synced captions",
      final_video: "Final video",
    },
    stageStatus: {
      pending: "Not started",
      working: "In progress",
      needs_person: "Waiting for you",
      done: "Done",
      rejected: "Rejected",
    },
    empty: "No Reels in production for this account.",
  },
  accounts: {
    title: "Accounts",
    posts: (n: number) => (n === 1 ? "1 planned post" : `${n} planned posts`),
  },
  home: {
    noAccounts: "No accounts found. Run pnpm db:setup to load the demo data.",
  },
  loading: "Loading",
};

const catalogs = { "pt-BR": ptBR, en } as const;
export type Locale = keyof typeof catalogs;

export function getLocale(): Locale {
  const value = process.env.APP_LOCALE;
  return value === "en" ? "en" : "pt-BR";
}

export function getMessages(locale: Locale = getLocale()): Messages {
  return catalogs[locale];
}

import { describe, expect, it } from "vitest";

import {
  buildSystemPrompt,
  buildUserPrompt,
  checkDraft,
  formatHashtags,
  type AccountProfile,
  type PostDraft,
} from "./prompt";

const account: AccountProfile = {
  displayName: "Padaria Flor",
  handle: "padariaflor",
  niche: "Padaria artesanal de bairro",
  audience: "Moradores do bairro",
  tone: "",
  language: "pt-BR",
  contentLines: [{ name: "Receitas", description: "receitas simples com pão" }],
};

const draft: PostDraft = {
  hook: "3 sinais de pão bem fermentado",
  caption: "Texto.",
  hashtags: ["pao", "#fermentacao"],
  alt_text: "Capa com o título.",
  slides: [],
  script: [],
};

describe("buildSystemPrompt", () => {
  it("includes the account profile and its content lines", () => {
    const prompt = buildSystemPrompt(account);
    expect(prompt).toContain("Padaria Flor (@padariaflor)");
    expect(prompt).toContain("- Receitas: receitas simples com pão");
    expect(prompt).toContain("language: pt-BR");
  });

  it("is identical for every post of the account, so it can be cached", () => {
    expect(buildSystemPrompt(account)).toBe(buildSystemPrompt({ ...account }));
  });

  it("tells the model not to invent facts", () => {
    expect(buildSystemPrompt(account)).toMatch(/Do not invent facts/);
  });
});

describe("buildUserPrompt", () => {
  const base = {
    scheduledAt: new Date(2026, 11, 10, 19),
    format: "carousel" as const,
    contentLine: { name: "Receitas", description: "" },
    recentHooks: ["Focaccia de domingo"],
  };

  it("asks for the format and lists recent hooks to avoid", () => {
    const prompt = buildUserPrompt(base);
    expect(prompt).toContain("A carousel of 4 to 8 slides");
    expect(prompt).toContain("- Focaccia de domingo");
  });

  it("passes the rejection reason and note when regenerating", () => {
    const prompt = buildUserPrompt({
      ...base,
      rejected: { hook: "Velho", caption: "", reason: "Gancho fraco", note: "falta número" },
    });
    expect(prompt).toContain("Its hook: Velho");
    expect(prompt).toContain("Gancho fraco. falta número");
  });
});

describe("checkDraft", () => {
  it("accepts a complete image post", () => {
    expect(checkDraft(draft, "image")).toEqual([]);
  });

  it("requires slides for carousels and a script for Reels", () => {
    expect(checkDraft(draft, "carousel")).toEqual(["carousel with 0 slides"]);
    expect(checkDraft(draft, "reels")).toEqual(["Reels without a script"]);
  });
});

describe("formatHashtags", () => {
  it("normalizes to one # per tag", () => {
    expect(formatHashtags(["pao", "#fermentacao", "##pão caseiro", " "])).toBe(
      "#pao #fermentacao #pãocaseiro",
    );
  });
});

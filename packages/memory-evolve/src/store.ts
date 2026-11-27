// Copyright (c) the project owner

import { randomUUID } from "node:crypto";
import {
  canonicalTokenSet,
  hasPolarityConflict,
  normalizeKey,
  normalizeText,
  tokenSimilarity,
} from "./arabic.js";
import type {
  AddFactInput,
  AddFactResult,
  ConversationTurn,
  CorrectFactInput,
  CorrectFactResult,
  DecayOptions,
  DecayReport,
  LearnReport,
  MemoryCategory,
  MemoryExtractor,
  MemoryFact,
  MemoryPersistenceBackend,
  MemoryQuery,
  MemorySource,
  MergeOptions,
  MergeReport,
  ScoredMemoryFact,
} from "./types.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const DEFAULT_SOURCE_CONFIDENCE: Readonly<Record<MemorySource, number>> = {
  user_correction: 1.0,
  owner_explicit: 0.9,
  tool_observation: 0.78,
  conversation_inferred: 0.65,
};

export const SOURCE_AUTHORITY_RANK: Readonly<Record<MemorySource, number>> = {
  user_correction: 4,
  owner_explicit: 3,
  tool_observation: 2,
  conversation_inferred: 1,
};

export const DEFAULT_HALF_LIFE_DAYS: Readonly<Record<MemoryCategory, number>> = {
  constraint: 365,
  profile: 365,
  relationship: 365,
  preference: 120,
  routine: 60,
  fact: 45,
};

export interface MemoryStoreOptions {
  backend?: MemoryPersistenceBackend;
  now?: () => Date;
  /** Similarity threshold [0, 1] used during `add()` to treat a statement as reinforcing an existing fact. Default: 0.88. */
  dedupeSimilarityThreshold?: number;
  /** Confidence boost formula parameter when a duplicate fact is observed again. Default: 0.25. */
  reinforcementRate?: number;
  /** Access count half-life stretch factor: effectiveHalfLife = halfLifeDays * (1 + accessStretch * ln(1 + accessCount)). Default: 0.35. */
  accessStretchFactor?: number;
  /** Default confidence threshold below which `decay()` archives facts. Default: 0.15. */
  archiveBelowConfidence?: number;
}

function clampConfidence(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0, Math.min(1, Number(value.toFixed(6))));
}

function uniqueStrings(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const norm = normalizeText(trimmed);
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(trimmed);
    }
  }
  return out;
}

/**
 * Compute decayed confidence at time `now` for a fact without mutating it.
 */
export function computeEffectiveConfidence(
  fact: MemoryFact,
  now: Date,
  accessStretchFactor = 0.35,
): number {
  if (fact.lockedByCorrection) {
    return 1.0;
  }
  const anchorMs = Date.parse(fact.lastAccessedAt || fact.updatedAt || fact.createdAt);
  if (!Number.isFinite(anchorMs)) {
    return clampConfidence(fact.confidence);
  }
  const elapsedDays = Math.max(0, (now.getTime() - anchorMs) / MS_PER_DAY);
  if (elapsedDays === 0 || fact.halfLifeDays <= 0) {
    return clampConfidence(fact.confidence);
  }
  const effectiveHalfLife =
    fact.halfLifeDays * (1 + accessStretchFactor * Math.log(1 + Math.max(0, fact.accessCount)));
  const factor = Math.pow(0.5, elapsedDays / effectiveHalfLife);
  return clampConfidence(fact.confidence * factor);
}

export class MemoryStore {
  private readonly backend?: MemoryPersistenceBackend;
  private readonly clock: () => Date;
  private readonly dedupeSimilarityThreshold: number;
  private readonly reinforcementRate: number;
  private readonly accessStretchFactor: number;
  private readonly defaultArchiveThreshold: number;
  private facts: Map<string, MemoryFact> = new Map();

  constructor(options: MemoryStoreOptions = {}) {
    this.backend = options.backend;
    this.clock = options.now ?? (() => new Date());
    this.dedupeSimilarityThreshold = options.dedupeSimilarityThreshold ?? 0.88;
    this.reinforcementRate = options.reinforcementRate ?? 0.25;
    this.accessStretchFactor = options.accessStretchFactor ?? 0.35;
    this.defaultArchiveThreshold = options.archiveBelowConfidence ?? 0.15;

    const loaded = this.backend?.load();
    if (loaded) {
      for (const f of loaded.facts) {
        this.facts.set(f.id, { ...f });
      }
    }
  }

  private persist(now: Date): void {
    if (!this.backend) return;
    this.backend.save({
      version: 1,
      savedAt: now.toISOString(),
      facts: Array.from(this.facts.values()),
    });
  }

  /** Return a defensive copy of a fact by ID. */
  get(id: string): MemoryFact | undefined {
    const f = this.facts.get(id);
    return f ? { ...f, tags: [...f.tags], supersedesIds: [...f.supersedesIds] } : undefined;
  }

  /** Return defensive copies of all stored facts (including superseded/archived if requested). */
  listAll(includeInactive = true): MemoryFact[] {
    const out: MemoryFact[] = [];
    for (const f of this.facts.values()) {
      if (!includeInactive && f.status !== "active") continue;
      out.push({ ...f, tags: [...f.tags], supersedesIds: [...f.supersedesIds] });
    }
    return out;
  }

  /**
   * Add a fact to the store, deduplicating against active facts in the same subject/category:
   * - If a `lockedByCorrection` fact already governs `(subject, normalizedKey)` with a different value,
   *   any non-correction `add()` is rejected (`action: "ignored_locked"`) so user corrections always win.
   * - If an active fact matches in value (exact normalized text or high token similarity without negation conflict),
   *   its confidence is reinforced (`c' = 1 - (1 - c) * (1 - rate)`) and tags are unioned (`action: "reinforced"`).
   * - If `source === "user_correction"`, delegates behavior to supersede conflicting facts on the same key.
   */
  add(input: AddFactInput): AddFactResult {
    const now = input.now ?? this.clock();
    const subject = normalizeKey(input.subject ?? "owner") || "owner";
    const category: MemoryCategory = input.category ?? "fact";
    const source: MemorySource = input.source ?? "conversation_inferred";
    const normKey = normalizeKey(input.key);
    const normValue = normalizeText(input.value);

    if (!normKey) {
      throw new Error("Memory fact key must not be empty");
    }
    if (!normValue) {
      throw new Error("Memory fact value must not be empty");
    }

    if (source === "user_correction") {
      const corrected = this.correct({
        subject,
        category,
        key: input.key,
        newValue: input.value,
        tags: input.tags,
        now,
      });
      return { fact: corrected.fact, action: "created" };
    }

    // Check active facts for this subject
    const activeForSubject = Array.from(this.facts.values()).filter(
      (f) => f.status === "active" && f.subject === subject,
    );

    // 1. User correction precedence guard: if an active locked correction exists for the same key,
    //    do not allow a conflicting inferred/explicit add() to override or coexist on that key.
    const lockedOnSameKey = activeForSubject.find(
      (f) => f.lockedByCorrection && f.normalizedKey === normKey,
    );
    if (lockedOnSameKey) {
      const sameMeaning =
        lockedOnSameKey.normalizedValue === normValue ||
        (!hasPolarityConflict(lockedOnSameKey.value, input.value) &&
          tokenSimilarity(lockedOnSameKey.value, input.value) >= this.dedupeSimilarityThreshold);

      if (!sameMeaning) {
        return {
          fact: {
            ...lockedOnSameKey,
            tags: [...lockedOnSameKey.tags],
            supersedesIds: [...lockedOnSameKey.supersedesIds],
          },
          action: "ignored_locked",
        };
      }
      // Same meaning as the locked correction: merge any new tags & update timestamps
      lockedOnSameKey.tags = uniqueStrings([...lockedOnSameKey.tags, ...(input.tags ?? [])]);
      lockedOnSameKey.updatedAt = now.toISOString();
      lockedOnSameKey.lastAccessedAt = now.toISOString();
      this.persist(now);
      return {
        fact: {
          ...lockedOnSameKey,
          tags: [...lockedOnSameKey.tags],
          supersedesIds: [...lockedOnSameKey.supersedesIds],
        },
        action: "reinforced",
      };
    }

    // 2. Deduplication check: same category + (exact normalized value OR high token similarity without polarity conflict)
    const sameKeyThreshold = Math.min(0.72, this.dedupeSimilarityThreshold);
    const duplicate = activeForSubject.find((f) => {
      if (f.category !== category) return false;
      if (f.normalizedValue === normValue) return true;
      if (hasPolarityConflict(f.value, input.value)) return false;
      const sim = tokenSimilarity(f.value, input.value);
      if (f.normalizedKey === normKey && this.dedupeSimilarityThreshold <= 0.9 && sim >= sameKeyThreshold) {
        return true;
      }
      return sim >= this.dedupeSimilarityThreshold;
    });

    const incomingBaseConf = clampConfidence(
      input.confidence ?? DEFAULT_SOURCE_CONFIDENCE[source],
    );

    if (duplicate) {
      const currentEff = computeEffectiveConfidence(duplicate, now, this.accessStretchFactor);
      const boosted =
        1 - (1 - Math.max(currentEff, incomingBaseConf)) * (1 - this.reinforcementRate);
      duplicate.confidence = clampConfidence(boosted);
      if (SOURCE_AUTHORITY_RANK[source] > SOURCE_AUTHORITY_RANK[duplicate.source]) {
        duplicate.source = source;
        duplicate.value = input.value.trim();
        duplicate.normalizedValue = normValue;
      }
      duplicate.tags = uniqueStrings([...duplicate.tags, ...(input.tags ?? [])]);
      duplicate.updatedAt = now.toISOString();
      duplicate.lastAccessedAt = now.toISOString();
      duplicate.accessCount += 1;
      this.persist(now);
      return {
        fact: {
          ...duplicate,
          tags: [...duplicate.tags],
          supersedesIds: [...duplicate.supersedesIds],
        },
        action: "reinforced",
      };
    }

    const iso = now.toISOString();
    const created: MemoryFact = {
      id: `mem_${randomUUID()}`,
      subject,
      category,
      key: input.key.trim(),
      normalizedKey: normKey,
      value: input.value.trim(),
      normalizedValue: normValue,
      confidence: incomingBaseConf,
      source,
      status: "active",
      lockedByCorrection: false,
      halfLifeDays: input.halfLifeDays ?? DEFAULT_HALF_LIFE_DAYS[category],
      createdAt: iso,
      updatedAt: iso,
      lastAccessedAt: iso,
      accessCount: 0,
      tags: uniqueStrings(input.tags ?? []),
      supersedesIds: [],
    };

    this.facts.set(created.id, created);
    this.persist(now);
    return {
      fact: { ...created, tags: [...created.tags], supersedesIds: [] },
      action: "created",
    };
  }

  /**
   * Apply an authoritative user correction:
   * - Marks matching active facts (by `targetId` or `(subject, normalizedKey)`) as `superseded`
   *   (even if an earlier user correction existed—the newer user correction wins!).
   * - Creates a fresh active fact with `source: "user_correction"`, `confidence: 1.0`,
   *   and `lockedByCorrection: true`.
   */
  correct(input: CorrectFactInput): CorrectFactResult {
    const now = input.now ?? this.clock();
    const normValue = normalizeText(input.newValue);
    if (!normValue) {
      throw new Error("Correction newValue must not be empty");
    }

    let targetFact: MemoryFact | undefined;
    if (input.targetId) {
      targetFact = this.facts.get(input.targetId);
    }

    const subject = normalizeKey(input.subject ?? targetFact?.subject ?? "owner") || "owner";
    const rawKey = input.key ?? targetFact?.key;
    if (!rawKey) {
      throw new Error("correct() requires either a valid targetId or a key");
    }
    const normKey = normalizeKey(rawKey);
    const category: MemoryCategory = input.category ?? targetFact?.category ?? "preference";

    const toSupersede: MemoryFact[] = [];
    for (const f of this.facts.values()) {
      if (f.status !== "active") continue;
      if (input.targetId && f.id === input.targetId) {
        toSupersede.push(f);
        continue;
      }
      if (f.subject === subject && f.normalizedKey === normKey) {
        toSupersede.push(f);
      }
    }

    const iso = now.toISOString();
    const newId = `mem_${randomUUID()}`;
    const supersededIds = toSupersede.map((f) => f.id);
    const inheritedTags = toSupersede.flatMap((f) => f.tags);

    for (const oldFact of toSupersede) {
      oldFact.status = "superseded";
      oldFact.supersededById = newId;
      oldFact.updatedAt = iso;
    }

    const replacement: MemoryFact = {
      id: newId,
      subject,
      category,
      key: rawKey.trim(),
      normalizedKey: normKey,
      value: input.newValue.trim(),
      normalizedValue: normValue,
      confidence: 1.0,
      source: "user_correction",
      status: "active",
      lockedByCorrection: true,
      halfLifeDays: DEFAULT_HALF_LIFE_DAYS[category],
      createdAt: iso,
      updatedAt: iso,
      lastAccessedAt: iso,
      accessCount: 0,
      tags: uniqueStrings([...inheritedTags, ...(input.tags ?? [])]),
      supersedesIds: supersededIds,
    };

    this.facts.set(replacement.id, replacement);
    this.persist(now);

    return {
      fact: {
        ...replacement,
        tags: [...replacement.tags],
        supersedesIds: [...replacement.supersedesIds],
      },
      supersededIds,
    };
  }

  /**
   * Query facts with bilingual (Arabic + English) normalization, confidence weighting,
   * source authority boost, and optional access-count touch.
   */
  query(q: MemoryQuery = {}): ScoredMemoryFact[] {
    const now = q.now ?? this.clock();
    const subjectFilter = q.subject ? normalizeKey(q.subject) : undefined;
    const tagFilters = q.tags?.map((t) => normalizeText(t)).filter(Boolean) ?? [];
    const minConfidence = q.minConfidence ?? 0;
    const queryNorm = q.text ? normalizeText(q.text) : "";
    const queryTokens = q.text ? canonicalTokenSet(q.text) : new Set<string>();

    const results: ScoredMemoryFact[] = [];

    for (const fact of this.facts.values()) {
      if (fact.status === "archived" && !q.includeArchived) continue;
      if (fact.status === "superseded" && !q.includeSuperseded) continue;
      if (subjectFilter && fact.subject !== subjectFilter) continue;
      if (q.category && fact.category !== q.category) continue;

      if (tagFilters.length > 0) {
        const factNormTags = new Set(fact.tags.map((t) => normalizeText(t)));
        const allMatched = tagFilters.every((tf) => factNormTags.has(tf));
        if (!allMatched) continue;
      }

      const effectiveConfidence = computeEffectiveConfidence(
        fact,
        now,
        this.accessStretchFactor,
      );
      if (effectiveConfidence < minConfidence) continue;

      let relevanceScore = 1.0;
      if (queryNorm) {
        const searchableText = `${fact.key.replace(/_/g, " ")} ${fact.value} ${fact.tags.join(" ")}`;
        const searchableNorm = normalizeText(searchableText);
        const factTokens = canonicalTokenSet(searchableText);

        let matchedTokens = 0;
        for (const qt of queryTokens) {
          if (factTokens.has(qt)) {
            matchedTokens++;
          } else {
            // Substring fallback for morphological prefixes/suffixes
            for (const ft of factTokens) {
              if ((ft.length >= 3 && qt.length >= 3) && (ft.includes(qt) || qt.includes(ft))) {
                matchedTokens += 0.75;
                break;
              }
            }
          }
        }

        const tokenRecall = queryTokens.size > 0 ? matchedTokens / queryTokens.size : 0;
        const substringBonus = searchableNorm.includes(queryNorm) ? 0.35 : 0;
        const keyExactBonus = fact.normalizedKey === normalizeKey(q.text ?? "") ? 0.4 : 0;

        relevanceScore = Math.min(1.5, tokenRecall + substringBonus + keyExactBonus);
        if (relevanceScore <= 0) continue;
      }

      const authorityMultiplier = 1 + (SOURCE_AUTHORITY_RANK[fact.source] - 1) * 0.08;
      const statusPenalty = fact.status === "active" ? 1.0 : 0.25;
      const combinedScore = Number(
        (effectiveConfidence * relevanceScore * authorityMultiplier * statusPenalty).toFixed(6),
      );

      results.push({
        fact: {
          ...fact,
          tags: [...fact.tags],
          supersedesIds: [...fact.supersedesIds],
        },
        effectiveConfidence,
        relevanceScore: Number(relevanceScore.toFixed(6)),
        combinedScore,
      });
    }

    results.sort((a, b) => {
      if (b.combinedScore !== a.combinedScore) return b.combinedScore - a.combinedScore;
      return b.fact.updatedAt.localeCompare(a.fact.updatedAt);
    });

    const sliced = typeof q.limit === "number" && q.limit >= 0 ? results.slice(0, q.limit) : results;

    if (q.touch && sliced.length > 0) {
      const iso = now.toISOString();
      for (const item of sliced) {
        const live = this.facts.get(item.fact.id);
        if (live && live.status === "active") {
          live.accessCount += 1;
          live.lastAccessedAt = iso;
          item.fact.accessCount = live.accessCount;
          item.fact.lastAccessedAt = iso;
        }
      }
      this.persist(now);
    }

    return sliced;
  }

  /**
   * Apply exponential time decay to all unlocked active facts, archiving any fact
   * whose decayed confidence drops below `archiveBelowConfidence`.
   * User corrections (`lockedByCorrection: true`) never decay or archive.
   */
  decay(options: DecayOptions = {}): DecayReport {
    const now = options.now ?? this.clock();
    const threshold = options.archiveBelowConfidence ?? this.defaultArchiveThreshold;
    const shouldPersist = options.persist ?? true;
    const iso = now.toISOString();

    let evaluatedCount = 0;
    let decayedCount = 0;
    const archivedIds: string[] = [];

    for (const fact of this.facts.values()) {
      if (fact.status !== "active") continue;
      evaluatedCount++;
      if (fact.lockedByCorrection) continue;

      const nextConf = computeEffectiveConfidence(fact, now, this.accessStretchFactor);
      if (nextConf < fact.confidence) {
        decayedCount++;
      }

      if (shouldPersist) {
        fact.confidence = nextConf;
        // Advance lastAccessedAt anchor so repeated calls at the same timestamp are idempotent!
        fact.lastAccessedAt = iso;
        fact.updatedAt = iso;
        if (nextConf < threshold) {
          fact.status = "archived";
          archivedIds.push(fact.id);
        }
      } else if (nextConf < threshold) {
        archivedIds.push(fact.id);
      }
    }

    if (shouldPersist && (decayedCount > 0 || archivedIds.length > 0)) {
      this.persist(now);
    }

    return {
      evaluatedCount,
      decayedCount,
      archivedIds,
    };
  }

  /**
   * Consolidate near-duplicate active facts within the same `(subject, category)`:
   * - Groups facts sharing identical `normalizedValue` or `tokenSimilarity >= similarityThreshold`
   *   (without negation polarity conflict), OR identical `normalizedKey` with compatible meaning.
   * - Picks the winner by: `lockedByCorrection` -> `SOURCE_AUTHORITY_RANK` -> `effectiveConfidence` -> newest `updatedAt`.
   * - Unions tags, sums `accessCount`, reinforces winner confidence, and marks losers `superseded`.
   */
  merge(options: MergeOptions = {}): MergeReport {
    const now = options.now ?? this.clock();
    const threshold = options.similarityThreshold ?? 0.85;
    const iso = now.toISOString();

    const active = Array.from(this.facts.values()).filter((f) => f.status === "active");
    const visited = new Set<string>();
    let mergedGroups = 0;
    const supersededIds: string[] = [];
    const survivingIds: string[] = [];

    for (let i = 0; i < active.length; i++) {
      const seed = active[i];
      if (!seed || visited.has(seed.id)) continue;

      const cluster: MemoryFact[] = [seed];
      visited.add(seed.id);

      for (let j = i + 1; j < active.length; j++) {
        const candidate = active[j];
        if (!candidate || visited.has(candidate.id)) continue;
        if (candidate.subject !== seed.subject || candidate.category !== seed.category) continue;
        if (hasPolarityConflict(seed.value, candidate.value)) continue;

        const sim = tokenSimilarity(seed.value, candidate.value);
        const sameKeyCompatible =
          seed.normalizedKey === candidate.normalizedKey && sim >= Math.min(0.65, threshold);

        if (seed.normalizedValue === candidate.normalizedValue || sim >= threshold || sameKeyCompatible) {
          cluster.push(candidate);
          visited.add(candidate.id);
        }
      }

      if (cluster.length <= 1) continue;

      cluster.sort((a, b) => {
        if (a.lockedByCorrection !== b.lockedByCorrection) {
          return a.lockedByCorrection ? -1 : 1;
        }
        const rankDiff = SOURCE_AUTHORITY_RANK[b.source] - SOURCE_AUTHORITY_RANK[a.source];
        if (rankDiff !== 0) return rankDiff;
        const confA = computeEffectiveConfidence(a, now, this.accessStretchFactor);
        const confB = computeEffectiveConfidence(b, now, this.accessStretchFactor);
        if (confB !== confA) return confB - confA;
        return b.updatedAt.localeCompare(a.updatedAt);
      });

      const winner = cluster[0]!;
      const losers = cluster.slice(1);

      let combinedFailureProb = 1 - computeEffectiveConfidence(winner, now, this.accessStretchFactor);
      for (const loser of losers) {
        const loserConf = computeEffectiveConfidence(loser, now, this.accessStretchFactor);
        combinedFailureProb *= 1 - loserConf * this.reinforcementRate;
      }

      winner.confidence = winner.lockedByCorrection
        ? 1.0
        : clampConfidence(1 - combinedFailureProb);
      winner.tags = uniqueStrings(cluster.flatMap((f) => f.tags));
      winner.accessCount = cluster.reduce((sum, f) => sum + f.accessCount, 0);
      winner.supersedesIds = uniqueStrings([
        ...winner.supersedesIds,
        ...losers.map((l) => l.id),
      ]);
      winner.updatedAt = iso;

      for (const loser of losers) {
        loser.status = "superseded";
        loser.supersededById = winner.id;
        loser.updatedAt = iso;
        supersededIds.push(loser.id);
      }

      mergedGroups++;
      survivingIds.push(winner.id);
    }

    if (mergedGroups > 0) {
      this.persist(now);
    }

    return {
      mergedGroups,
      supersededIds,
      survivingIds,
    };
  }

  /**
   * Learn facts and user corrections from a conversation transcript via a pluggable `MemoryExtractor`.
   */
  async learnFromConversation(
    turns: readonly ConversationTurn[],
    extractor: MemoryExtractor,
    now?: Date,
  ): Promise<LearnReport> {
    const ts = now ?? this.clock();
    const candidates = await extractor.extract(turns);

    const createdIds: string[] = [];
    const reinforcedIds: string[] = [];
    const correctedIds: string[] = [];
    let ignoredLockedCount = 0;

    for (const c of candidates) {
      if (c.kind === "correction") {
        const res = this.correct({
          subject: c.subject,
          category: c.category,
          key: c.key,
          newValue: c.value,
          tags: c.tags,
          now: ts,
        });
        correctedIds.push(res.fact.id);
      } else {
        const res = this.add({
          subject: c.subject,
          category: c.category,
          key: c.key,
          value: c.value,
          confidence: c.confidence,
          source: "conversation_inferred",
          tags: c.tags,
          now: ts,
        });
        if (res.action === "created") createdIds.push(res.fact.id);
        else if (res.action === "reinforced") reinforcedIds.push(res.fact.id);
        else ignoredLockedCount++;
      }
    }

    return {
      extractedCount: candidates.length,
      createdIds,
      reinforcedIds,
      correctedIds,
      ignoredLockedCount,
    };
  }

  /**
   * Render active owner facts into a clean Markdown digest compatible with Open Instinct's
   * prompt builder (with a dedicated `## Preferences` section so non-owner tier slicing works).
   */
  renderMarkdownDigest(options: { subject?: string; minConfidence?: number; now?: Date } = {}): string {
    const now = options.now ?? this.clock();
    const scored = this.query({
      subject: options.subject ?? "owner",
      minConfidence: options.minConfidence ?? 0.25,
      now,
    });

    if (scored.length === 0) return "";

    const prefs = scored.filter((s) => s.fact.category === "preference");
    const others = scored.filter((s) => s.fact.category !== "preference");

    const sections: string[] = ["# Memory"];
    if (prefs.length > 0) {
      sections.push(
        "## Preferences\n" +
          prefs.map((p) => `- ${p.fact.value}`).join("\n"),
      );
    }
    if (others.length > 0) {
      sections.push(
        "## Facts\n" +
          others.map((o) => `- [${o.fact.category}] ${o.fact.value}`).join("\n"),
      );
    }
    return sections.join("\n\n") + "\n";
  }
}

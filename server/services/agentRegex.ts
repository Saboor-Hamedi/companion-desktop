/**
 * @file server/services/agentRegex.ts
 * Centralized regular expressions for the Companion AI agents (Code Studio
 * Gaming Agent, Writing Agent, and their streaming XML/Markdown parsers).
 * Keeping all patterns in one audited module keeps agent services clean,
 * easy to maintain, and free of duplicated inline regexes.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

// ---------------------------------------------------------------------------
// Model capability detection
// ---------------------------------------------------------------------------

/** Matches reasoning/thinking models whose `max_tokens` covers both thoughts and final output. */
export const REASONING_MODEL_RE = /reasoner|flash|v4|r1|thinking/i;

// ---------------------------------------------------------------------------
// Lightweight intent & deterministic command detection
// ---------------------------------------------------------------------------

/** Pure greetings / acknowledgements that never need file edits or full-project builds. */
export const GREETING_ONLY_RE =
  /^(hi|hello|hey|yo|sup|salam|assalamualaikum|halo|thanks|thank you|thx|ok|okay|cool|nice|great|awesome|good morning|good afternoon|good evening)[!.\s]*$/i;

/** Explicit user request to discard existing Code Studio files and build fresh from scratch. */
export const REBUILD_FROM_SCRATCH_RE =
  /\b(start over|from scratch|new game|new app|new project|new slide\s*deck|new deck|new presentation|new worksheet|new quiz|new website|rebuild from scratch|completely replace|rewrite everything|build a new|create a new|make a new)\b/i;

/** Detects a request to generate a brand-new standalone deliverable (deck, worksheet, game, quiz, site) without referencing the current project. */
export const FRESH_DELIVERABLE_BUILD_RE =
  /^\s*(?:please\s+)?(?:build|create|make|generate|design)\s+(?:me\s+)?(?:an?\s+)?(?:\w+\s+){0,5}?(?:slide\s*deck|slides|presentation|powerpoint|pptx|worksheet|exam|handout|printable|flashcards?|quiz|runner|platformer|arcade|puzzle|memory\s+game|game|simulator|simulation|landing\s+page|website|calculator|timer|dashboard)\b/i;

/** Detects references to modifying the currently open project so we don't mistakenly wipe it. */
export const REFERENCES_EXISTING_PROJECT_RE =
  /\b(this|current|existing|the\s+game|the\s+app|the\s+deck|the\s+slides?|the\s+worksheet|the\s+quiz|the\s+page|my\s+game|my\s+app|above|here|it)\b/i;

/** Explicit user request to discard existing Write draft and write a fresh post from scratch. */
export const REWRITE_DRAFT_FROM_SCRATCH_RE =
  /\b(from scratch|start over|new post|new article|rewrite all|rewrite the whole|completely rewrite)\b/i;

/** Fast 0-token deterministic command to wipe the Write editor title & body. */
export const CLEAR_DRAFT_COMMAND_RE =
  /^\s*(clear|reset|empty|wipe)(\s+(the\s+)?(post|draft|editor|all|everything))?\s*$/i;

/** Detects when a Code Studio prompt references the linked Write post/notes/material. */
export const REFERENCES_POST_RE =
  /\b(post|article|notes?|material|content|draft|write tab|written|text|lesson|essay|blog|topic|story|quiz|questions?|flashcards?|vocab(?:ulary)?|words?|phrases?|chapter|summary|source|based on|my writing|from it|artikel|catatan|materi|tulisan|مقال|محتوى|ملاحظات|درس)\b/i;

/** Detects when the user asks the Code Studio Agent to write/draft a companion post or article for the activity. */
export const WRITE_POST_INTENT_RE =
  /\b(?:write|draft|create|generate|compose|make|prepare)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+)?(?:companion\s+|launch\s+|blog\s+|lesson\s+|study\s+|teacher\s+|full\s+|matching\s+)?(?:post|article|blog|guide|write-?up|companion\s+guide)\b/i;

/** Detects pure conversational questions / brainstorming that shouldn't mutate code or draft. */
export const QUESTION_INTENT_RE =
  /^\s*(?:short\s+answer\s*[:,-]?\s*|quick\s+question\s*[:,-]?\s*)?(what|why|how|when|where|who|which|can you explain|explain|tell me|describe|summarize|give me ideas|brainstorm|suggest titles|list|is there|are there|does this|do i)\b/i;

/** Detects read-only review, audit, critique, or "tell me how to improve" questions that should answer directly without editing files. */
export const ADVISORY_QUESTION_RE =
  /\b(short\s+answer|tell\s+me\s+(?:how|what|why|where|if)|how\s+(?:can|could|would|should)\s+(?:you|we|i)\s+(?:improve|make|fix|upgrade|polish)|what\s+(?:can|could|would|should)\s+(?:you|we|i)\s+(?:improve|fix|add|change)|check\s+(?:the|my|this)\s+(?:game|code|app|activity|deck|worksheet|project)|review\s+(?:the|my|this)|give\s+me\s+(?:feedback|suggestions|tips|ideas)|critique|audit|no\s+code\s+changes|don'?t\s+(?:edit|change|modify|write))\b/i;

/** Detects explicit commands to apply/modify code right now (overrides advisory question detection). */
export const EXPLICIT_APPLY_VERB_RE =
  /\b(go\s+apply|apply\s+(?:them|it|all|these)|implement\s+(?:them|it|this)|update\s+(?:the|my|this)|change\s+(?:the|my|this)|add\s+(?:a|an|the)\s+\w+\s+to|fix\s+(?:it|this|the|all)|edit\s+(?:the|my|this)|rewrite|refactor|replace)\b/i;

/** Detects explicit commands to mutate, fix, add, or update even if phrased as a question. */
export const MUTATION_VERB_RE =
  /\b(add|create|build|make|change|update|edit|modify|replace|remove|delete|fix|debug|repair|patch|refactor|style|color|move|resize|rename|translate|rewrite|expand|shorten|polish|improve|insert|append|clear|reset|implement|convert|turn this into|generate|write)\b/i;

/** Detects when a Code Studio prompt specifically mentions CSS / styling / colors / layout. */
export const MENTIONS_CSS_RE =
  /\b(css|styles?\.css|color|colour|theme|dark mode|light mode|font|padding|margin|border|gradient|shadow|background|layout|responsive|css)\b/i;

/** Detects when a Code Studio prompt specifically mentions HTML / markup / DOM elements. */
export const MENTIONS_HTML_RE =
  /\b(html|index\.html|button|modal|header|footer|menu|overlay|hud|markup|label|heading|title|text|dom)\b/i;

/** Detects when a Code Studio prompt specifically mentions JS / gameplay / logic / controls. */
export const MENTIONS_JS_RE =
  /\b(js|script\.js|javascript|logic|physics|speed|score|level|enemy|enemies|collision|control|keyboard|touch|sound|audio|bug|error|fix|win|lose|restart|timer|spawn|ai|paddle|ball|player|game)\b/i;

// ---------------------------------------------------------------------------
// HTML / Markdown output hygiene
// ---------------------------------------------------------------------------

/** Strips redundant `<link href="styles.css">` tags that 404 inside Blob previews. */
export const INJECTED_STYLE_LINK_RE =
  /<link[^>]+href\s*=\s*["'](?:\.\/)?styles?\.css["'][^>]*>\s*/gi;

/** Strips redundant `<script src="script.js">` tags that 404 inside Blob previews. */
export const INJECTED_SCRIPT_SRC_RE =
  /<script[^>]+src\s*=\s*["'](?:\.\/)?(?:script|main)\.js["'][^>]*>\s*<\/script>\s*/gi;

/** Detects an embedded `<style>` block when a model emits a single-file HTML document. */
export const EMBEDDED_STYLE_TAG_RE = /<style[\s>]/i;

/** Detects an embedded `<script>` block when a model emits a single-file HTML document. */
export const EMBEDDED_SCRIPT_TAG_RE = /<script[\s>]/i;

/** Trims wrapping single or double quotes from generated titles. */
export const SURROUNDING_QUOTES_RE = /^["']|["']$/g;

/** Unwraps accidental markdown fences if a model wraps code inside `<file>` tags. */
export const ACCIDENTAL_FENCE_RE = /^```[a-zA-Z]*\n([\s\S]*?)\n```$/;

// ---------------------------------------------------------------------------
// Streaming XML & fenced-code parser patterns
// ---------------------------------------------------------------------------

/** Detects user requests to analyze, debug, or fix bugs/crashes/broken game behavior. */
export const DEBUG_INTENT_RE =
  /\b(fix|bug|bugs|error|errors|crash|crashing|broken|not working|doesn'?t work|won'?t start|won'?t run|freeze|stuck|nan|undefined|null|exception|debug|diagnose|repair|troubleshoot|glitch|black screen|blank screen)\b/i;

/** Matches opening Code Studio XML tags (`<title>`, `<analysis>`, `<plan>`, `<summary>`, `<file>`, `<edit>`, `<clear>`, and companion post tags). */
export const CODE_OPEN_XML_RE =
  /<(title|analysis|plan|summary|file|edit|clear|post_title|post_category|post_content)(?:\s+[^>]*?(?:name|file|path|target)\s*=\s*\\?["']?([^"'\s/>\\]+)\\?["']?[^>]*|\s*?)(\/?)>/i;

/** Matches opening fenced code blocks (` ```html `, ` ```css `, ` ```js `, ` ```javascript `). */
export const CODE_OPEN_FENCE_RE = /```(html5?|htm|css|js|mjs|javascript)\s*\n/i;

/** Matches closing fenced code blocks (`\n``` ` or ` ``` `). */
export const CODE_CLOSE_FENCE_RE = /(?:^|\n)```(?:\s|$)/;

/** Holds back a trailing backtick run so split ` ```html ` tokens are never flushed early. */
export const TRAILING_BACKTICK_RUN_RE = /`+[^`\n]*$/;

/** Matches opening Writing Agent XML tags (`<plan>`, `<title>`, `<category>`, `<content>`, `<edit>`, `<clear>`, `<summary>`). */
export const WRITE_OPEN_XML_RE =
  /<(plan|title|category|content|edit|clear|summary)\s*(\/?)>/i;

/** Extracts `<search>...</search>` (or `<old>` / `<find>`) inside an `<edit>` block. */
export const EDIT_SEARCH_TAG_RE = /<(?:search|old|find)(?:\s[^>]*)?>([\s\S]*?)<\/(?:search|old|find)>/i;

/** Extracts `<replace>...</replace>` (or `<new>` / `<replacement>`) inside an `<edit>` block. */
export const EDIT_REPLACE_TAG_RE =
  /<(?:replace|new|replacement)(?:\s[^>]*)?>([\s\S]*?)<\/(?:replace|new|replacement)>/i;

/** Fallback matcher for conflict-marker style SEARCH/REPLACE blocks inside `<edit>`. */
export const EDIT_CONFLICT_MARKER_RE =
  /<<<<<<<\s*SEARCH\s*\n([\s\S]*?)\n=======\s*\n([\s\S]*?)\n>>>>>>>\s*REPLACE/i;

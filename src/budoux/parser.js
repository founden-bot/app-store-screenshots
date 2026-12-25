// node_modules/budoux/module/data/html_spec.js
var htmlSpec = {
  "element_actions": {
    "block": [
      "ADDRESS",
      "ARTICLE",
      "ASIDE",
      "BLOCKQUOTE",
      "BODY",
      "CAPTION",
      "CENTER",
      "COL",
      "DD",
      "DETAILS",
      "DIALOG",
      "DIR",
      "DIV",
      "DL",
      "DT",
      "FIELDSET",
      "FIGCAPTION",
      "FIGURE",
      "FOOTER",
      "FORM",
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "HEADER",
      "HGROUP",
      "HTML",
      "LEGEND",
      "LI",
      "MAIN",
      "MARQUEE",
      "MENU",
      "NAV",
      "OL",
      "P",
      "SECTION",
      "SUMMARY",
      "TABLE",
      "TD",
      "TH",
      "TR",
      "UL"
    ],
    "block_skip": [
      "LISTING",
      "PLAINTEXT",
      "PRE",
      "XMP"
    ],
    "skip": [
      "AREA",
      "BASE",
      "BASEFONT",
      "BUTTON",
      "CANVAS",
      "DATALIST",
      "HEAD",
      "IFRAME",
      "INPUT",
      "LINK",
      "LISTING",
      "MATH",
      "META",
      "NOEMBED",
      "NOFRAMES",
      "NOSCRIPT",
      "OPTGROUP",
      "OPTION",
      "PARAM",
      "PLAINTEXT",
      "PRE",
      "RP",
      "RT",
      "SCRIPT",
      "SELECT",
      "STYLE",
      "SVG",
      "TEMPLATE",
      "TEXTAREA",
      "TITLE",
      "XMP"
    ],
    "nobreak": [
      "ABBR",
      "CODE",
      "KBD",
      "NOBR",
      "SAMP",
      "TIME",
      "VAR"
    ],
    "break": [
      "BR",
      "HR"
    ],
    "break_opportunity": [
      "WBR"
    ]
  },
  "void_elements": [
    "AREA",
    "BASE",
    "BR",
    "COL",
    "EMBED",
    "HR",
    "IMG",
    "INPUT",
    "LINK",
    "META",
    "SOURCE",
    "TRACK",
    "WBR"
  ],
  "invisible_format_chars": [
    "\u200B"
  ],
  "space_chars": [
    "	",
    "\n",
    "\v",
    "\f",
    "\r",
    " ",
    "\x85",
    "\xA0",
    "\u1680",
    "\u2000",
    "\u2001",
    "\u2002",
    "\u2003",
    "\u2004",
    "\u2005",
    "\u2006",
    "\u2007",
    "\u2008",
    "\u2009",
    "\u200A",
    "\u2028",
    "\u2029",
    "\u202F",
    "\u205F",
    "\u3000",
    "\uFEFF"
  ]
};

// node_modules/budoux/module/parser.js
/**
 * @license
 * Copyright 2021 Google LLC
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
var INVISIBLE_FORMAT_CHARS = new Set(htmlSpec.invisible_format_chars);
var COMBINING_MARK = new RegExp("^\\p{M}$", "u");
var ZWJ = "\u200D";
var EXTEND_NOT_MARK = /* @__PURE__ */ new Set([8204, 3635, 3763, 65438, 65439]);
var isRegionalIndicator = (cp) => cp >= 127462 && cp <= 127487;
var continuesCluster = (chars, offsets, i) => {
  var _a, _b;
  if (offsets[i - 1] + chars[i - 1].length !== offsets[i])
    return false;
  const ch = chars[i];
  if (ch === ZWJ || chars[i - 1] === ZWJ)
    return true;
  const cp = (_a = ch.codePointAt(0)) !== null && _a !== void 0 ? _a : 0;
  if (isRegionalIndicator(cp)) {
    let j = i - 1;
    while (j >= 0 && isRegionalIndicator((_b = chars[j].codePointAt(0)) !== null && _b !== void 0 ? _b : 0) && offsets[j] + chars[j].length === offsets[j + 1]) {
      j--;
    }
    return (i - j) % 2 === 0;
  }
  if (cp < 768)
    return ch === "\n" && chars[i - 1] === "\r";
  if (cp >= 19968 && cp <= 40959)
    return false;
  if (cp >= 127995 && cp <= 127999 || cp >= 917536 && cp <= 917631 || EXTEND_NOT_MARK.has(cp)) {
    return true;
  }
  return COMBINING_MARK.test(ch);
};
var Parser = class {
  /**
   * Constructs a BudouX parser.
   * @param model A model data.
   */
  constructor(model) {
    this.model = new Map(Object.entries(model).map(([k, v]) => [
      k,
      new Map(Object.entries(v))
    ]));
    this.totalScore = [...this.model.values()].flatMap((group) => [...group.values()]).reduce((prev, curr) => prev + curr, 0);
  }
  /**
   * Parses the input sentence and returns a list of semantic chunks.
   *
   * @param sentence An input sentence.
   * @return The retrieved chunks.
   */
  parse(sentence) {
    if (sentence === "")
      return [];
    const boundaries = this.parseBoundaries(sentence);
    const result = [];
    let start = 0;
    for (const boundary of boundaries) {
      result.push(sentence.slice(start, boundary));
      start = boundary;
    }
    result.push(sentence.slice(start));
    return result;
  }
  /**
   * Parses the input sentence and returns a list of boundaries.
   *
   * Invisible format characters (such as U+200B ZERO WIDTH SPACE) are treated
   * as transparent in the feature window so repeated segmentation stays
   * idempotent. No boundary is placed inside a grapheme cluster, such as
   * before a combining mark or a variation selector.
   *
   * @param sentence An input sentence.
   * @return The list of UTF-16 code unit offsets of the boundaries.
   */
  parseBoundaries(sentence) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o;
    const result = [];
    if (sentence === "")
      return result;
    const uw1 = this.model.get("UW1");
    const uw2 = this.model.get("UW2");
    const uw3 = this.model.get("UW3");
    const uw4 = this.model.get("UW4");
    const uw5 = this.model.get("UW5");
    const uw6 = this.model.get("UW6");
    const bw1 = this.model.get("BW1");
    const bw2 = this.model.get("BW2");
    const bw3 = this.model.get("BW3");
    const tw1 = this.model.get("TW1");
    const tw2 = this.model.get("TW2");
    const tw3 = this.model.get("TW3");
    const tw4 = this.model.get("TW4");
    const chars = [];
    const offsets = [];
    let utf16Offset = 0;
    for (const ch of sentence) {
      if (INVISIBLE_FORMAT_CHARS.has(ch)) {
        utf16Offset += ch.length;
        continue;
      }
      chars.push(ch);
      offsets.push(utf16Offset);
      utf16Offset += ch.length;
    }
    for (let i = 1; i < chars.length; i++) {
      let score = -this.totalScore;
      if (i > 2) {
        score += 2 * ((_a = uw1 === null || uw1 === void 0 ? void 0 : uw1.get(chars[i - 3])) !== null && _a !== void 0 ? _a : 0);
        score += 2 * ((_b = tw1 === null || tw1 === void 0 ? void 0 : tw1.get(chars[i - 3] + chars[i - 2] + chars[i - 1])) !== null && _b !== void 0 ? _b : 0);
      }
      if (i > 1) {
        score += 2 * ((_c = uw2 === null || uw2 === void 0 ? void 0 : uw2.get(chars[i - 2])) !== null && _c !== void 0 ? _c : 0);
        score += 2 * ((_d = bw1 === null || bw1 === void 0 ? void 0 : bw1.get(chars[i - 2] + chars[i - 1])) !== null && _d !== void 0 ? _d : 0);
        score += 2 * ((_e = tw2 === null || tw2 === void 0 ? void 0 : tw2.get(chars[i - 2] + chars[i - 1] + chars[i])) !== null && _e !== void 0 ? _e : 0);
      }
      score += 2 * ((_f = uw3 === null || uw3 === void 0 ? void 0 : uw3.get(chars[i - 1])) !== null && _f !== void 0 ? _f : 0);
      score += 2 * ((_g = uw4 === null || uw4 === void 0 ? void 0 : uw4.get(chars[i])) !== null && _g !== void 0 ? _g : 0);
      score += 2 * ((_h = bw2 === null || bw2 === void 0 ? void 0 : bw2.get(chars[i - 1] + chars[i])) !== null && _h !== void 0 ? _h : 0);
      if (i + 1 < chars.length) {
        score += 2 * ((_j = uw5 === null || uw5 === void 0 ? void 0 : uw5.get(chars[i + 1])) !== null && _j !== void 0 ? _j : 0);
        score += 2 * ((_k = bw3 === null || bw3 === void 0 ? void 0 : bw3.get(chars[i] + chars[i + 1])) !== null && _k !== void 0 ? _k : 0);
        score += 2 * ((_l = tw3 === null || tw3 === void 0 ? void 0 : tw3.get(chars[i - 1] + chars[i] + chars[i + 1])) !== null && _l !== void 0 ? _l : 0);
      }
      if (i + 2 < chars.length) {
        score += 2 * ((_m = uw6 === null || uw6 === void 0 ? void 0 : uw6.get(chars[i + 2])) !== null && _m !== void 0 ? _m : 0);
        score += 2 * ((_o = tw4 === null || tw4 === void 0 ? void 0 : tw4.get(chars[i] + chars[i + 1] + chars[i + 2])) !== null && _o !== void 0 ? _o : 0);
      }
      if (score > 0 && !continuesCluster(chars, offsets, i))
        result.push(offsets[i]);
    }
    return result;
  }
};
export {
  Parser
};
